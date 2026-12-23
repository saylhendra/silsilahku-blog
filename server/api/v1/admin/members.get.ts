import { asc, eq } from 'drizzle-orm'

/** Lists the member accounts with the trees they have access to (admin only). Admins have access to every tree. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const db = useDb()
  const { familyMembers, users } = schema
  const [members, access] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.role, 'member')).orderBy(asc(users.name), asc(users.id)),
    db.select().from(familyMembers),
  ])
  setHeader(event, 'Cache-Control', 'private, no-store')
  return { data: members.map(m => ({ ...m, familyIds: access.filter(a => a.userId === m.id).map(a => a.familyId) })) }
})
