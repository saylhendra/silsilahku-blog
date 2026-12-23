import { and, asc, eq, inArray, isNotNull, or } from 'drizzle-orm'
import { countUnreached } from '#shared/utils/tree-scope'
import type { SessionUser } from './auth'
import type { Db } from './db'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type PersonRow = typeof schema.persons.$inferSelect

const conflict = (message: string) => createError({ status: 409, message })

/**
 * Makes two separate families share one set of people, so their members can be linked. Every tree keeps its
 * own link, name, root, gallery and member access; only the owner of the people changes. Nothing is copied.
 * People that no tree reaches show up in the main tree, so the family that has them stays the main one.
 * @param tx The open transaction.
 * @param userId The acting user, for the audit log.
 * @param first The family that owns the people of the tree being edited; stays the owner when possible.
 * @param second The family that owns the person being linked.
 * @returns The family that owns everyone from now on.
 */
export async function joinPeople(tx: Tx, userId: string, first: string, second: string): Promise<string> {
  const { families, marriages, persons, photos } = schema
  // Lock both in a fixed order, so two joins at the same time cannot block each other or build a chain.
  const locked = await tx.select().from(families).where(inArray(families.id, [first, second])).orderBy(asc(families.id)).for('update')
  if (locked.length !== 2 || locked.some(f => f.peopleFamilyId)) throw conflict('Data keluarga baru saja berubah. Muat ulang lalu coba lagi.')

  const hasUnreached = async (id: string) => {
    const { refs, people, links } = await loadTrees(tx, id)
    return countUnreached(refs, people, links) > 0
  }
  let [keep, join] = [first, second]
  if (await hasUnreached(join)) {
    if (await hasUnreached(keep)) {
      throw conflict(`${locked.map(f => f.name).join(' dan ')} sama-sama punya anggota yang belum terhubung ke pohon. Hubungkan dulu anggota itu di salah satu keluarga.`)
    }
    [keep, join] = [join, keep]
  }

  await tx.update(persons).set({ familyId: keep }).where(eq(persons.familyId, join))
  await tx.update(marriages).set({ familyId: keep }).where(eq(marriages.familyId, join))
  // Photos of people move with them; the gallery (no person) stays with its own tree.
  await tx.update(photos).set({ familyId: keep }).where(and(eq(photos.familyId, join), isNotNull(photos.personId)))
  await tx.update(families).set({ peopleFamilyId: keep }).where(or(eq(families.id, join), eq(families.peopleFamilyId, join)))

  const name = (id: string) => locked.find(f => f.id === id)!.name
  await writeAudit(tx, {
    userId,
    entity: 'family',
    entityId: join,
    action: 'join_people',
    before: { name: name(join), peopleFamilyId: null },
    after: { name: `${name(join)} dan ${name(keep)}`, peopleFamilyId: keep },
  })
  return keep
}

/**
 * Records someone who already exists as a child of the given father and/or mother. Only empty slots are filled:
 * a parent that is already recorded is never replaced.
 */
async function linkAsChild(tx: Tx, user: SessionUser, child: PersonRow, fatherId?: string | null, motherId?: string | null) {
  const { persons } = schema
  const slots = [['fatherId', fatherId, 'Ayah'], ['motherId', motherId, 'Ibu']] as const
  for (const [field, id, label] of slots) {
    const current = child[field]
    if (!id || !current || current === id) continue
    const [recorded] = await tx.select({ fullName: persons.fullName }).from(persons).where(eq(persons.id, current)).limit(1)
    throw conflict(`${label} dari ${child.fullName} sudah dicatat: ${recorded?.fullName ?? '-'}. Ubah dulu lewat “Ubah data” kalau keliru.`)
  }
  const next = { fatherId: fatherId ?? child.fatherId, motherId: motherId ?? child.motherId }
  if (next.fatherId === child.fatherId && next.motherId === child.motherId) throw conflict(`${child.fullName} sudah tercatat sebagai anaknya`)
  await assertValidParents(tx, { familyId: child.familyId, personId: child.id, ...next })
  const [after] = await tx.update(persons).set({ ...next, updatedBy: user.id, updatedAt: new Date() }).where(eq(persons.id, child.id)).returning()
  await writeAudit(tx, { userId: user.id, entity: 'person', entityId: child.id, action: 'update', before: auditSnapshot(child), after: auditSnapshot(after!) })
}

/** The relation to record; the same fields as when adding a new person. */
export interface PersonLink {
  spouseOfId?: string | null
  childOfId?: string | null
  fatherId?: string | null
  motherId?: string | null
}

/**
 * Records the relation between an existing person and people of the same family, with the same rules as a new person.
 * @param tx The open transaction.
 * @param user The acting user, for the audit log.
 * @param person The existing person, as stored now (after joinPeople when that ran).
 * @param link What the person becomes: spouse of, parent of (`childOfId`), or child of (`fatherId`/`motherId`).
 */
export async function linkExistingPerson(tx: Tx, user: SessionUser, person: PersonRow, link: PersonLink) {
  const familyId = person.familyId
  if (link.fatherId || link.motherId) await linkAsChild(tx, user, person, link.fatherId, link.motherId)

  if (link.childOfId) {
    const { before, after } = await linkNewParent(tx, { familyId, parent: person, childId: link.childOfId, userId: user.id })
    await writeAudit(tx, { userId: user.id, entity: 'person', entityId: after.id, action: 'update', before: auditSnapshot(before), after: auditSnapshot(after) })
  }

  if (link.spouseOfId) {
    const [husbandId, wifeId] = person.gender === 'L' ? [person.id, link.spouseOfId] : [link.spouseOfId, person.id]
    await assertValidMarriage(tx, familyId, husbandId, wifeId)
    const [m] = await tx.insert(schema.marriages).values({ familyId, husbandId, wifeId, createdBy: user.id }).onConflictDoNothing().returning()
    // Adding the other parent of a child: the two may already be recorded as a couple.
    if (!m && !link.childOfId) throw conflict('Pernikahan ini sudah tercatat')
    if (m) await writeAudit(tx, { userId: user.id, entity: 'marriage', entityId: m.id, action: 'create', after: m })
  }
}
