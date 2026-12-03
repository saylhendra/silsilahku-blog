import { and, eq, isNull } from 'drizzle-orm'
import type { FamilyPayload } from '#shared/types/family'

/**
 * The whole family in one response, so the client can draw the tree.
 * Anonymous callers get names, links, photos and age in whole years (see toPersonView; D3, D4).
 */
export default defineEventHandler(async (event): Promise<FamilyPayload> => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const db = useDb()
  const family = await findFamilyBySlug(db, slug)
  const detailed = !!(await getCurrentUser(event))

  const [personRows, marriageRows] = await Promise.all([
    db.select().from(schema.persons).where(and(eq(schema.persons.familyId, family.id), isNull(schema.persons.deletedAt))),
    db.select().from(schema.marriages).where(eq(schema.marriages.familyId, family.id)),
  ])
  const activeIds = new Set(personRows.map(p => p.id))

  setHeader(event, 'Cache-Control', 'private, no-store')
  return {
    family: { id: family.id, slug: family.slug, name: family.name, description: family.description, rootPersonId: family.rootPersonId },
    persons: personRows.map(r => toPersonView(r, detailed)),
    marriages: marriageRows.filter(m => activeIds.has(m.husbandId) && activeIds.has(m.wifeId)).map(m => toMarriageView(m, detailed)),
    detailed,
  }
})
