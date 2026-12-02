import { eq } from 'drizzle-orm'

/** Removes a marriage record (e.g. entered by mistake). Admin only. */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = requireUuidParam(event, 'id')
  const db = useDb()
  const [row] = await db.delete(schema.marriages).where(eq(schema.marriages.id, id)).returning()
  if (!row) throw createError({ status: 404, message: 'Pernikahan tidak ditemukan' })
  await writeAudit(db, { userId: admin.id, entity: 'marriage', entityId: id, action: 'delete', before: row })
  return { ok: true }
})
