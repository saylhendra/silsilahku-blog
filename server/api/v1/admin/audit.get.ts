import { and, desc, eq, lt, or, sql } from 'drizzle-orm'
import { auditQuerySchema } from '#shared/schemas/family'
import { decodeCursor, encodeCursor } from '../../../utils/pure/cursor'

/** Change history, newest first, with cursor pagination. Admin only. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const { limit, cursor } = parseQuery(event, auditQuerySchema)
  const after = decodeCursor(cursor)
  const a = schema.auditLog
  const db = useDb()
  const rows = await db
    .select({ id: a.id, entity: a.entity, entityId: a.entityId, action: a.action, before: a.before, after: a.after, createdAt: a.createdAt, userName: schema.users.name })
    .from(a)
    .leftJoin(schema.users, eq(schema.users.id, a.userId))
    .where(after
      ? or(lt(a.createdAt, new Date(after.sortValue)), and(eq(a.createdAt, new Date(after.sortValue)), lt(a.id, sql`${after.id}::uuid`)))
      : undefined)
    .orderBy(desc(a.createdAt), desc(a.id))
    .limit(limit + 1)
  const page = rows.slice(0, limit)
  const last = page.at(-1)
  return {
    data: page,
    nextCursor: rows.length > limit && last ? encodeCursor(last.createdAt.toISOString(), last.id) : null,
  }
})
