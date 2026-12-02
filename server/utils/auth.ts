import { and, eq } from 'drizzle-orm'
import type { H3Event } from 'h3'

export interface SessionUser {
  id: string
  name: string
  role: 'admin' | 'member'
}

/**
 * Returns the logged-in user, re-checked against the database so that a
 * deactivated account or a changed role takes effect at once.
 */
export async function getCurrentUser(event: H3Event): Promise<SessionUser | null> {
  // Anonymous visitors: do not touch the session, so no cookie is created for them.
  if (!getCookie(event, 'nuxt-auth-session')) return null
  const session = await getUserSession(event)
  const id = session.user?.id
  if (!id) return null
  const db = useDb()
  const [row] = await db
    .select({ id: schema.users.id, name: schema.users.name, role: schema.users.role })
    .from(schema.users)
    .where(and(eq(schema.users.id, id), eq(schema.users.isActive, true)))
    .limit(1)
  return row ?? null
}

export async function requireMember(event: H3Event): Promise<SessionUser> {
  const user = await getCurrentUser(event)
  if (!user) throw createError({ status: 401, message: 'Silakan masuk terlebih dahulu' })
  return user
}

export async function requireAdmin(event: H3Event): Promise<SessionUser> {
  const user = await requireMember(event)
  if (user.role !== 'admin') throw createError({ status: 403, message: 'Hanya admin' })
  return user
}
