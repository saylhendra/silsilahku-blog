import { eq } from 'drizzle-orm'
import { loginSchema } from '#shared/schemas/family'
import { createRateLimiter } from '../../../utils/pure/rate-limit'

const limiter = createRateLimiter({ limit: 8, windowMs: 15 * 60 * 1000 })
// Used when the email is unknown, so the response time does not reveal which emails exist.
let dummyHash: string | undefined

export default defineEventHandler(async (event) => {
  const { email, password } = await parseBody(event, loginSchema)
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  if (!limiter.hit(`${ip}|${email}`)) {
    throw createError({ status: 429, message: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.' })
  }

  const db = useDb()
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1)
  dummyHash ??= await hashPassword('silsilahku-dummy-password')
  const ok = await verifyPassword(user?.passwordHash ?? dummyHash, password)
  if (!user || !ok || !user.isActive) {
    throw createError({ status: 401, message: 'Email atau kata sandi salah' })
  }

  limiter.reset(`${ip}|${email}`)
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id))
  await replaceUserSession(event, { user: { id: user.id, name: user.name, role: user.role } })
  return { user: { id: user.id, name: user.name, role: user.role } }
})
