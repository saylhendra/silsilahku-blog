import { eq } from 'drizzle-orm'
import { personRecordSchema, personUpdateSchema } from '#shared/schemas/family'

export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const id = requireUuidParam(event, 'id')
  const patch = await parseBody(event, personUpdateSchema)
  const db = useDb()

  const updated = await db.transaction(async (tx) => {
    const current = await findActivePerson(tx, id)
    // Validate the record as it will be stored, not only the changed fields.
    const merged = personRecordSchema.safeParse({ ...current, ...patch })
    if (!merged.success) {
      throw createError({ status: 422, message: 'Data tidak valid', data: { issues: merged.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })) } })
    }
    if (patch.gender && patch.gender !== current.gender) {
      const [child] = await tx.select({ id: schema.persons.id }).from(schema.persons)
        .where(eq(current.gender === 'L' ? schema.persons.fatherId : schema.persons.motherId, id)).limit(1)
      const [marriage] = await tx.select({ id: schema.marriages.id }).from(schema.marriages)
        .where(eq(current.gender === 'L' ? schema.marriages.husbandId : schema.marriages.wifeId, id)).limit(1)
      if (child || marriage) throw createError({ status: 422, message: 'Jenis kelamin tidak bisa diubah: sudah tercatat sebagai orang tua atau pasangan' })
    }
    await assertValidParents(tx, { familyId: current.familyId, personId: id, fatherId: merged.data.fatherId, motherId: merged.data.motherId })

    const newParents = [patch.fatherId, patch.motherId].filter(p => p !== current.fatherId && p !== current.motherId)
    const row = await withAccessGuard(tx, user, current.familyId, [id, ...newParents], async () => (await tx
      .update(schema.persons)
      .set({ ...patch, updatedBy: user.id, updatedAt: new Date() })
      .where(eq(schema.persons.id, id))
      .returning())[0])
    await writeAudit(tx, { userId: user.id, entity: 'person', entityId: id, action: 'update', before: auditSnapshot(current), after: auditSnapshot(row!) })
    return row!
  })

  return { data: toPersonView(updated, true) }
})
