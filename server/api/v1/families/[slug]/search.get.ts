import { and, asc, eq, gt, ilike, isNull, or, sql } from 'drizzle-orm'
import { searchQuerySchema } from '#shared/schemas/family'
import { decodeCursor, encodeCursor } from '../../../../utils/pure/cursor'

/** Name search with cursor pagination (sorted by full name, then id). */
export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const { q, limit, cursor } = parseQuery(event, searchQuerySchema)
  const db = useDb()
  const family = await findFamilyBySlug(db, slug)
  const access = await loadAccess(db, await getCurrentUser(event), family.peopleId)
  const after = decodeCursor(cursor)
  const pattern = `%${q.replace(/[\\%_]/g, m => `\\${m}`)}%`
  const p = schema.persons

  const rows = await db
    .select()
    .from(p)
    .where(and(
      eq(p.familyId, family.peopleId),
      isNull(p.deletedAt),
      q ? or(ilike(p.fullName, pattern), ilike(p.nickname, pattern)) : undefined,
      after ? or(gt(p.fullName, after.sortValue), and(eq(p.fullName, after.sortValue), gt(p.id, sql`${after.id}::uuid`))) : undefined,
    ))
    .orderBy(asc(p.fullName), asc(p.id))
    .limit(limit + 1)

  const page = rows.slice(0, limit)
  const last = page.at(-1)
  return {
    data: page.map(r => toPersonView(r, access.canSeePerson(r.id))),
    nextCursor: rows.length > limit && last ? encodeCursor(last.fullName, last.id) : null,
  }
})
