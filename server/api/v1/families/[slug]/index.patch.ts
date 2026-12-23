import { eq } from 'drizzle-orm'
import { familyUpdateSchema } from '#shared/schemas/family'

/**
 * Renames a tree or changes its root ancestor, e.g. when an older generation becomes known (admin only).
 * The link (slug) never changes, so links that were already shared keep working.
 */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  const input = await parseBody(event, familyUpdateSchema)
  const audit = { userId: admin.id, entity: 'family' }

  await useDb().transaction(async (tx) => {
    const family = await findFamilyBySlug(tx, slug)
    const name = input.name ?? family.name
    if (name !== family.name) {
      await writeAudit(tx, { ...audit, entityId: family.id, action: 'rename', before: { name: family.name }, after: { name } })
    }
    const rootPersonId = input.rootPersonId ?? family.rootPersonId
    if (rootPersonId && rootPersonId !== family.rootPersonId) {
      const person = await findActivePerson(tx, rootPersonId)
      if (person.familyId !== family.peopleId) throw createError({ status: 422, message: 'Leluhur utama harus dari keluarga yang sama' })
      await assertRootIsFree(tx, rootPersonId)
      await writeAudit(tx, { ...audit, entityId: family.id, action: 'set_root', before: { name, rootPersonId: family.rootPersonId }, after: { name, rootPersonId } })
    }
    await tx.update(schema.families).set({ name, rootPersonId, updatedAt: new Date() }).where(eq(schema.families.id, family.id))
  })
  return { ok: true }
})
