import { createHash } from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { registerSchema } from '#shared/schemas/family'
import { createRateLimiter } from '../../../utils/pure/rate-limit'

const limiter = createRateLimiter({ limit: 10, windowMs: 60 * 60 * 1000 })

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  if (!limiter.hit(ip)) throw createError({ status: 429, message: 'Terlalu banyak percobaan' })

  const input = await parseBody(event, registerSchema)
  const tokenHash = createHash('sha256').update(input.token).digest('hex')
  const db = useDb()
  const passwordHash = await hashPassword(input.password)

  const user = await db.transaction(async (tx) => {
    // Lock the invite row so one token cannot register two accounts.
    const [invite] = await tx
      .select()
      .from(schema.invites)
      .where(and(eq(schema.invites.tokenHash, tokenHash), isNull(schema.invites.usedAt), gt(schema.invites.expiresAt, new Date())))
      .for('update')
      .limit(1)
    // A member invite whose tree was deleted leads nowhere.
    if (!invite || (invite.role === 'member' && !invite.familyId)) throw createError({ status: 400, message: 'Undangan tidak valid atau sudah kedaluwarsa' })

    const [existing] = await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, input.email)).limit(1)
    if (existing) throw createError({ status: 409, message: 'Email sudah terdaftar' })

    const [created] = await tx
      .insert(schema.users)
      .values({ email: input.email, name: input.name, passwordHash, role: invite.role })
      .returning({ id: schema.users.id, name: schema.users.name, role: schema.users.role })
    if (invite.role === 'member') await tx.insert(schema.familyMembers).values({ userId: created!.id, familyId: invite.familyId! })
    await tx.update(schema.invites).set({ usedAt: new Date(), usedBy: created!.id }).where(eq(schema.invites.id, invite.id))
    await writeAudit(tx, { userId: created!.id, entity: 'user', entityId: created!.id, action: 'register', after: { role: created!.role, inviteId: invite.id, familyId: invite.familyId } })
    return created!
  })

  await replaceUserSession(event, { user })
  return { user }
})
