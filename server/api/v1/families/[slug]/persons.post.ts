import { personCreateSchema } from '#shared/schemas/family'

/** Adds a person, optionally as a child, spouse or parent of someone. Members can only add to their own trees. */
export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  const input = await parseBody(event, personCreateSchema)
  const db = useDb()
  const family = await findFamilyBySlug(db, slug)

  const refersTo = [input.fatherId, input.motherId, input.spouseOfId, input.childOfId]
  const created = await db.transaction(tx => withAccessGuard(tx, user, family.peopleId, refersTo, async () => {
    await assertValidParents(tx, { familyId: family.peopleId, personId: null, fatherId: input.fatherId, motherId: input.motherId })
    const { spouseOfId, childOfId, ...fields } = input
    const [row] = await tx
      .insert(schema.persons)
      .values({ ...fields, familyId: family.peopleId, createdBy: user.id, updatedBy: user.id })
      .returning()
    await writeAudit(tx, { userId: user.id, entity: 'person', entityId: row!.id, action: 'create', after: auditSnapshot(row!) })

    if (childOfId) {
      const { before, after } = await linkNewParent(tx, { familyId: family.peopleId, parent: row!, childId: childOfId, userId: user.id })
      await writeAudit(tx, { userId: user.id, entity: 'person', entityId: after.id, action: 'update', before: auditSnapshot(before), after: auditSnapshot(after) })
    }

    if (spouseOfId) {
      const husbandId = row!.gender === 'L' ? row!.id : spouseOfId
      const wifeId = row!.gender === 'L' ? spouseOfId : row!.id
      await assertValidMarriage(tx, family.peopleId, husbandId, wifeId)
      const [m] = await tx.insert(schema.marriages).values({ familyId: family.peopleId, husbandId, wifeId, createdBy: user.id }).returning()
      await writeAudit(tx, { userId: user.id, entity: 'marriage', entityId: m!.id, action: 'create', after: m })
    }
    return row!
  }))

  setResponseStatus(event, 201)
  return { data: toPersonView(created, true) }
})
