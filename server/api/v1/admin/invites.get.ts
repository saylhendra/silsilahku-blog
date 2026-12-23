import { desc, eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const db = useDb()
  const rows = await db
    .select({
      id: schema.invites.id,
      role: schema.invites.role,
      note: schema.invites.note,
      familyName: schema.families.name,
      expiresAt: schema.invites.expiresAt,
      usedAt: schema.invites.usedAt,
      usedByName: schema.users.name,
      createdAt: schema.invites.createdAt,
    })
    .from(schema.invites)
    .leftJoin(schema.users, eq(schema.users.id, schema.invites.usedBy))
    .leftJoin(schema.families, eq(schema.families.id, schema.invites.familyId))
    .orderBy(desc(schema.invites.createdAt))
    .limit(50)
  return { data: rows }
})
