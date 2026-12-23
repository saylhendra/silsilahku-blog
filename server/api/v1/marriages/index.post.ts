import { marriageCreateSchema } from '#shared/schemas/family'

export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const input = await parseBody(event, marriageCreateSchema)
  const db = useDb()
  const husband = await findActivePerson(db, input.husbandId)

  const created = await db.transaction(tx => withAccessGuard(tx, user, husband.familyId, [input.husbandId, input.wifeId], async () => {
    await assertValidMarriage(tx, husband.familyId, input.husbandId, input.wifeId)
    const [row] = await tx
      .insert(schema.marriages)
      .values({ ...input, familyId: husband.familyId, createdBy: user.id })
      .onConflictDoNothing()
      .returning()
    if (!row) throw createError({ status: 409, message: 'Pernikahan ini sudah tercatat' })
    await writeAudit(tx, { userId: user.id, entity: 'marriage', entityId: row.id, action: 'create', after: row })
    return row
  }))
  setResponseStatus(event, 201)
  return { data: toMarriageView(created, true) }
})
