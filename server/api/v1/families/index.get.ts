import { and, count, eq, inArray, isNull } from 'drizzle-orm'
import { peopleOfTree } from '#shared/utils/tree-scope'

/** Lists the trees with their number of people. Trees that share people each count only their own part. */
export default defineEventHandler(async () => {
  const db = useDb()
  const { families, persons, marriages } = schema
  const rows = await db
    .select({ id: families.id, slug: families.slug, name: families.name, rootPersonId: families.rootPersonId, peopleFamilyId: families.peopleFamilyId, members: count(persons.id) })
    .from(families)
    .leftJoin(persons, and(eq(persons.familyId, families.id), isNull(persons.deletedAt)))
    .groupBy(families.id)
    .orderBy(families.name)

  const sharedIds = [...new Set(rows.flatMap(r => r.peopleFamilyId ?? []))]
  const [people, links] = sharedIds.length
    ? await Promise.all([
        db.select().from(persons).where(and(inArray(persons.familyId, sharedIds), isNull(persons.deletedAt))),
        db.select().from(marriages).where(inArray(marriages.familyId, sharedIds)),
      ])
    : [[], []]

  const members = (row: typeof rows[number]) => {
    const peopleId = row.peopleFamilyId ?? row.id
    if (!sharedIds.includes(peopleId)) return row.members
    const trees = rows
      .filter(r => (r.peopleFamilyId ?? r.id) === peopleId)
      .map(r => ({ slug: r.slug, name: r.name, rootPersonId: r.rootPersonId, isMain: !r.peopleFamilyId }))
    return peopleOfTree(row.slug, trees, people.filter(p => p.familyId === peopleId), links.filter(m => m.familyId === peopleId)).length
  }
  return { data: rows.map(r => ({ id: r.id, slug: r.slug, name: r.name, members: members(r) })) }
})
