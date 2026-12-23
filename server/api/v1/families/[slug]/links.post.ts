import { personLinkSchema } from '#shared/schemas/family'

/**
 * Links someone already recorded, in this family or another one, as a spouse, child or parent in this tree.
 * The caller needs access to everyone involved. When the person belongs to a separate family, the two
 * families share their people from then on (see joinPeople); each keeps its own tree.
 */
export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  const { personId, ...link } = await parseBody(event, personLinkSchema)
  const linkedTo = [link.spouseOfId, link.childOfId, link.fatherId, link.motherId].filter(id => !!id) as string[]

  await useDb().transaction(async (tx) => {
    const family = await findFamilyBySlug(tx, slug)
    const person = await findActivePerson(tx, personId)
    await requirePersonAccess(tx, user, family.peopleId, linkedTo)
    await requirePersonAccess(tx, user, person.familyId, [personId])
    const peopleId = person.familyId === family.peopleId
      ? family.peopleId
      : await joinPeople(tx, user.id, family.peopleId, person.familyId)
    await withAccessGuard(tx, user, peopleId, [personId, ...linkedTo], () => linkExistingPerson(tx, user, { ...person, familyId: peopleId }, link))
  })
  return { data: { id: personId } }
})
