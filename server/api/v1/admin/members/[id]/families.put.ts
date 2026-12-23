import { and, eq, inArray } from 'drizzle-orm'
import { memberFamiliesSchema } from '#shared/schemas/family'

/** Replaces the list of trees a member may see in detail and edit (admin only). Takes effect at once. */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = requireUuidParam(event, 'id')
  const input = await parseBody(event, memberFamiliesSchema)
  const familyIds = [...new Set(input.familyIds)]
  const { families, familyMembers, users } = schema

  await useDb().transaction(async (tx) => {
    const [member] = await tx.select({ id: users.id, name: users.name }).from(users)
      .where(and(eq(users.id, id), eq(users.role, 'member'))).for('update')
    if (!member) throw createError({ status: 404, message: 'Anggota tidak ditemukan' })
    const found = familyIds.length ? await tx.select({ id: families.id }).from(families).where(inArray(families.id, familyIds)) : []
    if (found.length !== familyIds.length) throw createError({ status: 422, message: 'Pohon keluarga tidak ditemukan. Muat ulang halaman ini.' })

    const before = await tx.delete(familyMembers).where(eq(familyMembers.userId, id)).returning({ familyId: familyMembers.familyId })
    if (familyIds.length) await tx.insert(familyMembers).values(familyIds.map(familyId => ({ userId: id, familyId })))
    await writeAudit(tx, {
      userId: admin.id,
      entity: 'user',
      entityId: id,
      action: 'set_access',
      before: { name: member.name, familyIds: before.map(b => b.familyId) },
      after: { name: member.name, familyIds },
    })
  })
  return { ok: true }
})
