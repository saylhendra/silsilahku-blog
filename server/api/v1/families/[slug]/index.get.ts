import { and, eq, isNull } from 'drizzle-orm'
import type { FamilyPayload } from '#shared/types/family'

/**
 * The whole family in one response, so the client can draw the tree. Trees that share people get the same
 * people; the client narrows them down per tree (see peopleOfTree).
 * Names, links, photos and age in whole years are public (see toPersonView; D3, D4). Private fields are added
 * only for people in the trees the caller has access to.
 */
export default defineEventHandler(async (event): Promise<FamilyPayload> => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const db = useDb()
  const family = await findFamilyBySlug(db, slug)
  const access = await loadAccess(db, await getCurrentUser(event), family.peopleId)

  const [personRows, marriageRows, treeRows] = await Promise.all([
    db.select().from(schema.persons).where(and(eq(schema.persons.familyId, family.peopleId), isNull(schema.persons.deletedAt))),
    db.select().from(schema.marriages).where(eq(schema.marriages.familyId, family.peopleId)),
    treesOver(db, family.peopleId),
  ])
  const activeIds = new Set(personRows.map(p => p.id))

  setHeader(event, 'Cache-Control', 'private, no-store')
  return {
    family: { id: family.id, slug: family.slug, name: family.name, description: family.description, rootPersonId: family.rootPersonId },
    persons: personRows.map(r => toPersonView(r, access.canSeePerson(r.id))),
    marriages: marriageRows.filter(m => activeIds.has(m.husbandId) && activeIds.has(m.wifeId)).map(m => toMarriageView(m, access.canSeePerson(m.husbandId) && access.canSeePerson(m.wifeId))),
    trees: treeRows
      .map(t => ({ slug: t.slug, name: t.name, rootPersonId: t.rootPersonId, isMain: !t.peopleFamilyId }))
      .sort((a, b) => Number(b.isMain) - Number(a.isMain)),
    detailed: access.canSeeTree(family.id),
  }
})
