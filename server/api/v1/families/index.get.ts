import { and, count, eq, isNull } from 'drizzle-orm'

export default defineEventHandler(async () => {
  const db = useDb()
  const rows = await db
    .select({ id: schema.families.id, slug: schema.families.slug, name: schema.families.name, members: count(schema.persons.id) })
    .from(schema.families)
    .leftJoin(schema.persons, and(eq(schema.persons.familyId, schema.families.id), isNull(schema.persons.deletedAt)))
    .groupBy(schema.families.id)
    .orderBy(schema.families.name)
  return { data: rows }
})
