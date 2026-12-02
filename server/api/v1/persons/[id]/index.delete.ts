import { eq, or } from 'drizzle-orm'

/** Soft delete, admin only. Children keep their record; their parent link is cleared. */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = requireUuidParam(event, 'id')
  const db = useDb()

  await db.transaction(async (tx) => {
    const current = await findActivePerson(tx, id)
    const [family] = await tx.select({ rootPersonId: schema.families.rootPersonId }).from(schema.families).where(eq(schema.families.id, current.familyId))
    if (family?.rootPersonId === id) throw createError({ status: 422, message: 'Leluhur utama tidak bisa dihapus' })
    // Record the links we clear, so an admin can restore them from the audit log.
    const children = await tx.select({ id: schema.persons.id, fatherId: schema.persons.fatherId, motherId: schema.persons.motherId })
      .from(schema.persons).where(or(eq(schema.persons.fatherId, id), eq(schema.persons.motherId, id)))
    const removedMarriages = await tx.select().from(schema.marriages)
      .where(or(eq(schema.marriages.husbandId, id), eq(schema.marriages.wifeId, id)))
    await tx.update(schema.persons).set({ fatherId: null }).where(eq(schema.persons.fatherId, id))
    await tx.update(schema.persons).set({ motherId: null }).where(eq(schema.persons.motherId, id))
    await tx.delete(schema.marriages).where(eq(schema.marriages.husbandId, id))
    await tx.delete(schema.marriages).where(eq(schema.marriages.wifeId, id))
    await tx.update(schema.persons).set({ deletedAt: new Date(), updatedBy: admin.id }).where(eq(schema.persons.id, id))
    await writeAudit(tx, { userId: admin.id, entity: 'person', entityId: id, action: 'delete', before: { person: auditSnapshot(current), children, marriages: removedMarriages } })
  })
  return { ok: true }
})
