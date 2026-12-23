import { and, asc, eq, isNull, or } from 'drizzle-orm'
import { accessChange, idsOfTrees } from '#shared/utils/tree-scope'
import type { SessionUser } from './auth'
import type { Db } from './db'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** What a user may see in detail and edit among the people of one family. */
export interface Access {
  /** Everyone in the family. Empty for admins and visitors, who need no per-person check. */
  all: ReadonlySet<string>
  /** The people the user has access to. Empty for admins (they have access to everyone) and visitors. */
  own: ReadonlySet<string>
  /** The trees the user was given access to. */
  treeIds: ReadonlySet<string>
  canSeeTree: (treeId: string) => boolean
  canSeePerson: (personId: string) => boolean
}

const forbidden = () => createError({ status: 403, message: 'Anda belum punya akses ke pohon keluarga ini. Minta akses ke admin.' })

/** All trees over the people of one family, the main tree included, by name. */
export function treesOver(db: Db | Tx, peopleId: string) {
  const { families } = schema
  return db.select().from(families)
    .where(or(eq(families.id, peopleId), eq(families.peopleFamilyId, peopleId)))
    .orderBy(asc(families.name))
}

/** Everything needed to work out who belongs to which tree among the people of one family. */
export async function loadTrees(db: Db | Tx, peopleId: string) {
  const { marriages, persons } = schema
  const rows = await treesOver(db, peopleId)
  const people = await db.select().from(persons).where(and(eq(persons.familyId, peopleId), isNull(persons.deletedAt)))
  const links = await db.select().from(marriages).where(eq(marriages.familyId, peopleId))
  const refs = rows.map(t => ({ slug: t.slug, name: t.name, rootPersonId: t.rootPersonId, isMain: !t.peopleFamilyId }))
  return { rows, refs, people, links }
}

/**
 * Loads what a user may see in detail and edit: everything for an admin, nothing for a visitor,
 * and for a member the people shown in the trees they were given access to.
 * @param db The database or the open transaction.
 * @param user The logged-in user, or null for a visitor.
 * @param peopleId The family that owns the people (`peopleId` of findFamilyBySlug, `familyId` of a person).
 */
export async function loadAccess(db: Db | Tx, user: SessionUser | null, peopleId: string): Promise<Access> {
  const isAdmin = user?.role === 'admin'
  const none: Access = { all: new Set(), own: new Set(), treeIds: new Set(), canSeeTree: () => isAdmin, canSeePerson: () => isAdmin }
  if (!user || isAdmin) return none

  const { familyMembers } = schema
  const granted = await db.select({ familyId: familyMembers.familyId }).from(familyMembers).where(eq(familyMembers.userId, user.id))
  if (!granted.length) return none

  const { rows, refs, people, links } = await loadTrees(db, peopleId)
  const mine = rows.filter(t => granted.some(g => g.familyId === t.id))
  if (!mine.length) return none
  const own = idsOfTrees(mine.map(t => t.slug), refs, people, links)
  const treeIds = new Set(mine.map(t => t.id))
  return { all: new Set(people.map(p => p.id)), own, treeIds, canSeeTree: id => treeIds.has(id), canSeePerson: id => own.has(id) }
}

/** Refuses (403) unless the user may edit every one of these people of the same family. */
export async function requirePersonAccess(db: Db | Tx, user: SessionUser, peopleId: string, personIds: string[]) {
  const access = await loadAccess(db, user, peopleId)
  if (!personIds.every(access.canSeePerson)) throw forbidden()
}

/** Refuses (403) unless the user may edit this tree itself, e.g. its gallery. */
export async function requireTreeAccess(db: Db | Tx, user: SessionUser, treeId: string) {
  if (user.role === 'admin') return
  const { familyMembers } = schema
  const [row] = await db.select({ id: familyMembers.familyId }).from(familyMembers)
    .where(and(eq(familyMembers.userId, user.id), eq(familyMembers.familyId, treeId))).limit(1)
  if (!row) throw forbidden()
}

/**
 * Runs an edit of people or their links with the member's access checked before and after it.
 * Everyone the edit refers to must be accessible, and the edit may not move existing people into or out
 * of the member's access. A refused edit throws, so the transaction rolls back. Admins are not limited.
 * @param tx The open transaction. The family row is locked, so two edits cannot get around the check together.
 * @param user The acting user.
 * @param peopleId The family that owns the people.
 * @param refersTo Ids the edit changes or links to; empty values are skipped, unknown ids are left to the edit's own checks.
 * @param edit The edit itself.
 * @returns The result of the edit.
 */
export async function withAccessGuard<T>(
  tx: Tx,
  user: SessionUser,
  peopleId: string,
  refersTo: (string | null | undefined)[],
  edit: () => Promise<T>,
): Promise<T> {
  if (user.role === 'admin') return edit()
  await tx.select({ id: schema.families.id }).from(schema.families).where(eq(schema.families.id, peopleId)).for('update')
  const before = await loadAccess(tx, user, peopleId)
  if (!before.treeIds.size || refersTo.some(id => id && before.all.has(id) && !before.own.has(id))) throw forbidden()
  const result = await edit()
  const change = accessChange(before, await loadAccess(tx, user, peopleId))
  if (change === 'created-outside') {
    throw createError({ status: 422, message: 'Anggota baru ini berada di luar pohon keluarga Anda. Hubungkan ke ayah, ibu, atau pasangan di pohon Anda, atau minta bantuan admin.' })
  }
  if (change === 'moved') {
    throw createError({ status: 403, message: 'Perubahan ini menyambungkan atau melepas orang di luar pohon keluarga Anda. Minta bantuan admin.' })
  }
  return result
}
