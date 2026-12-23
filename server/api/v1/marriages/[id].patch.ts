import { eq } from 'drizzle-orm'
import { marriageUpdateSchema } from '#shared/schemas/family'

export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const id = requireUuidParam(event, 'id')
  const patch = await parseBody(event, marriageUpdateSchema)
  const db = useDb()
  const [current] = await db.select().from(schema.marriages).where(eq(schema.marriages.id, id)).limit(1)
  if (!current) throw createError({ status: 404, message: 'Pernikahan tidak ditemukan' })
  await requirePersonAccess(db, user, current.familyId, [current.husbandId, current.wifeId])
  const marriedOn = patch.marriedOn === undefined ? current.marriedOn : patch.marriedOn
  const endedOn = patch.endedOn === undefined ? current.endedOn : patch.endedOn
  if (marriedOn && endedOn && endedOn < marriedOn) {
    throw createError({ status: 422, message: 'Tanggal berakhir sebelum tanggal menikah' })
  }
  const [row] = await db.update(schema.marriages).set({ ...patch, updatedAt: new Date() }).where(eq(schema.marriages.id, id)).returning()
  await writeAudit(db, { userId: user.id, entity: 'marriage', entityId: id, action: 'update', before: current, after: row })
  return { data: toMarriageView(row!, true) }
})
