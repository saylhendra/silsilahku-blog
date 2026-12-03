import { personCreateSchema } from '#shared/schemas/family'

export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  const input = await parseBody(event, personCreateSchema)
  const db = useDb()
  const family = await findFamilyBySlug(db, slug)

  const created = await db.transaction(async (tx) => {
    await assertValidParents(tx, { familyId: family.id, personId: null, fatherId: input.fatherId, motherId: input.motherId })
    const { spouseOfId, childOfId, ...fields } = input
    const [row] = await tx
      .insert(schema.persons)
      .values({ ...fields, familyId: family.id, createdBy: user.id, updatedBy: user.id })
      .returning()
    await writeAudit(tx, { userId: user.id, entity: 'person', entityId: row!.id, action: 'create', after: auditSnapshot(row!) })

    if (childOfId) {
      const { before, after } = await linkNewParent(tx, { familyId: family.id, parent: row!, childId: childOfId, userId: user.id })
      await writeAudit(tx, { userId: user.id, entity: 'person', entityId: after.id, action: 'update', before: auditSnapshot(before), after: auditSnapshot(after) })
    }

    if (spouseOfId) {
      const husbandId = row!.gender === 'L' ? row!.id : spouseOfId
      const wifeId = row!.gender === 'L' ? spouseOfId : row!.id
      await assertValidMarriage(tx, family.id, husbandId, wifeId)
      const [m] = await tx.insert(schema.marriages).values({ familyId: family.id, husbandId, wifeId, createdBy: user.id }).returning()
      await writeAudit(tx, { userId: user.id, entity: 'marriage', entityId: m!.id, action: 'create', after: m })
    }
    return row!
  })

  setResponseStatus(event, 201)
  return { data: toPersonView(created, true) }
})
