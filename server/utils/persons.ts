import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FamilyRoot, MarriageView, PersonView, PrivateMarriage, PrivatePerson, PublicMarriage, PublicPerson } from '#shared/types/family'
import type { Db } from './db'
import { ageYears } from '#shared/utils/age'
import { photoVersion } from './pure/photo-version'

type PersonRow = typeof schema.persons.$inferSelect
type MarriageRow = typeof schema.marriages.$inferSelect
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/**
 * Server-side privacy rule: anonymous callers get names, links, photos and age in whole years (D3, D4).
 * Exact dates, places, notes and the edit time are added only for logged-in members.
 * @param row The person row from the database.
 * @param detailed True when the caller is a logged-in member.
 * @returns The public or private person view.
 */
export function toPersonView(row: PersonRow, detailed: boolean): PersonView {
  const pub: PublicPerson = {
    id: row.id,
    fullName: row.fullName,
    nickname: row.nickname,
    gender: row.gender,
    fatherId: row.fatherId,
    motherId: row.motherId,
    birthOrder: row.birthOrder,
    isDeceased: row.isDeceased,
    hasPhoto: !!row.photoPath,
    photoVersion: photoVersion(row.photoPath),
    ageYears: ageYears(row.birthDate, row.deathDate, row.isDeceased),
  }
  if (!detailed) return pub
  const full: PrivatePerson = {
    ...pub,
    birthDate: row.birthDate,
    birthPlace: row.birthPlace,
    deathDate: row.deathDate,
    deathPlace: row.deathPlace,
    bio: row.bio,
    updatedAt: row.updatedAt.toISOString(),
  }
  return full
}

/**
 * The ancestor of a tree for the public family list: name and photo only, no age, dates or links.
 * @param row The person row from the database.
 */
export function toFamilyRoot(row: PersonRow): FamilyRoot {
  const { id, fullName, nickname, gender, isDeceased, hasPhoto, photoVersion } = toPersonView(row, false)
  return { id, fullName, nickname, gender, isDeceased, hasPhoto, photoVersion }
}

export function toMarriageView(row: MarriageRow, detailed: boolean): MarriageView {
  const pub: PublicMarriage = { id: row.id, husbandId: row.husbandId, wifeId: row.wifeId }
  if (!detailed) return pub
  const full: PrivateMarriage = { ...pub, status: row.status, marriedOn: row.marriedOn, endedOn: row.endedOn }
  return full
}

/** Audit snapshot without the internal photo path. */
export function auditSnapshot(row: PersonRow) {
  const { photoPath, createdAt, updatedAt, ...rest } = row
  return { ...rest, hasPhoto: !!photoPath }
}

/**
 * Finds a tree by its link name.
 * @returns The family row plus `peopleId`: the family that owns its people (itself, or the one it shares).
 * Use `peopleId` for persons and marriages, `id` for the tree itself and its gallery.
 */
export async function findFamilyBySlug(db: Db | Tx, slug: string) {
  const [family] = await db.select().from(schema.families).where(eq(schema.families.slug, slug)).limit(1)
  if (!family) throw createError({ status: 404, message: 'Keluarga tidak ditemukan' })
  return { ...family, peopleId: family.peopleFamilyId ?? family.id }
}

/** Refuses a root that is already the root of a tree (one tree per root). */
export async function assertRootIsFree(db: Db | Tx, personId: string) {
  const [taken] = await db.select({ name: schema.families.name }).from(schema.families).where(eq(schema.families.rootPersonId, personId)).limit(1)
  if (taken) throw createError({ status: 409, message: `Orang ini sudah menjadi leluhur utama ${taken.name}` })
}

export async function findActivePerson(db: Db | Tx, id: string) {
  const [row] = await db
    .select()
    .from(schema.persons)
    .where(and(eq(schema.persons.id, id), isNull(schema.persons.deletedAt)))
    .limit(1)
  if (!row) throw createError({ status: 404, message: 'Anggota keluarga tidak ditemukan' })
  return row
}

function badRequest(message: string, path: string) {
  return createError({ status: 422, message, data: { issues: [{ path, message }] } })
}

/**
 * Checks father/mother links for a person (new or existing):
 * same family, correct gender, and no loop (a parent may not be a descendant).
 */
export async function assertValidParents(
  db: Db | Tx,
  opts: { familyId: string, personId: string | null, fatherId: string | null | undefined, motherId: string | null | undefined },
) {
  for (const [field, id, gender, label] of [
    ['fatherId', opts.fatherId, 'L', 'Ayah'],
    ['motherId', opts.motherId, 'P', 'Ibu'],
  ] as const) {
    if (!id) continue
    if (id === opts.personId) throw badRequest(`${label} tidak boleh dirinya sendiri`, field)
    const [parent] = await db
      .select({ familyId: schema.persons.familyId, gender: schema.persons.gender, deletedAt: schema.persons.deletedAt })
      .from(schema.persons)
      .where(eq(schema.persons.id, id))
      .limit(1)
    if (!parent || parent.deletedAt) throw badRequest(`${label} tidak ditemukan`, field)
    if (parent.familyId !== opts.familyId) throw badRequest(`${label} harus dari keluarga yang sama`, field)
    if (parent.gender !== gender) throw badRequest(`${label} harus ${gender === 'L' ? 'laki-laki' : 'perempuan'}`, field)
  }

  if (opts.personId && (opts.fatherId || opts.motherId)) {
    const parentIds = [opts.fatherId, opts.motherId].filter((x): x is string => !!x)
    const result = await db.execute<{ id: string }>(sql`
      with recursive descendants(id, depth) as (
        select id, 1 from persons where (father_id = ${opts.personId} or mother_id = ${opts.personId})
        union
        select p.id, d.depth + 1 from persons p join descendants d on (p.father_id = d.id or p.mother_id = d.id)
        where d.depth < 60
      )
      select id from descendants where id in (${sql.join(parentIds.map(id => sql`${id}::uuid`), sql`, `)}) limit 1
    `)
    if (result.rows.length) throw badRequest('Orang tua tidak boleh keturunan dari anggota ini', 'fatherId')
  }
}

/**
 * Records a new person as the father or mother of an existing child ("+ Tambah ayah/ibu").
 * The slot follows the parent's gender. The update runs only while the slot is still empty,
 * so two members cannot fill the same slot at the same time.
 * @param tx The open transaction. The parent row is already inserted in it.
 * @param opts The family id, the new parent row, the child id and the acting user id.
 * @returns The child row before and after the update, for the audit log.
 */
export async function linkNewParent(
  tx: Tx,
  opts: { familyId: string, parent: PersonRow, childId: string, userId: string },
) {
  const child = await findActivePerson(tx, opts.childId)
  if (child.familyId !== opts.familyId) throw badRequest('Anak harus dari keluarga yang sama', 'childOfId')
  const isFather = opts.parent.gender === 'L'
  const taken = createError({ status: 409, message: `${isFather ? 'Ayah' : 'Ibu'} untuk anggota ini sudah dicatat` })
  if (isFather ? child.fatherId : child.motherId) throw taken
  await assertValidParents(tx, {
    familyId: opts.familyId,
    personId: child.id,
    fatherId: isFather ? opts.parent.id : child.fatherId,
    motherId: isFather ? child.motherId : opts.parent.id,
  })
  const slot = isFather ? { fatherId: opts.parent.id } : { motherId: opts.parent.id }
  const [after] = await tx
    .update(schema.persons)
    .set({ ...slot, updatedBy: opts.userId, updatedAt: new Date() })
    .where(and(eq(schema.persons.id, child.id), isNull(isFather ? schema.persons.fatherId : schema.persons.motherId)))
    .returning()
  if (!after) throw taken
  return { before: child, after }
}

/** Checks a marriage: both persons exist in the family, husband is male, wife is female. */
export async function assertValidMarriage(db: Db | Tx, familyId: string, husbandId: string, wifeId: string) {
  const rows = await db
    .select({ id: schema.persons.id, gender: schema.persons.gender, familyId: schema.persons.familyId })
    .from(schema.persons)
    .where(and(sql`${schema.persons.id} in (${husbandId}::uuid, ${wifeId}::uuid)`, isNull(schema.persons.deletedAt)))
  const husband = rows.find(r => r.id === husbandId)
  const wife = rows.find(r => r.id === wifeId)
  if (!husband || !wife) throw badRequest('Pasangan tidak ditemukan', 'wifeId')
  if (husband.familyId !== familyId || wife.familyId !== familyId) throw badRequest('Pasangan harus dari keluarga yang sama', 'wifeId')
  if (husband.gender !== 'L') throw badRequest('Suami harus laki-laki', 'husbandId')
  if (wife.gender !== 'P') throw badRequest('Istri harus perempuan', 'wifeId')
}
