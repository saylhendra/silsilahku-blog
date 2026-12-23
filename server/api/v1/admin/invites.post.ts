import { createHash, randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { inviteCreateSchema } from '#shared/schemas/family'

/** Creates a single-use invite; a member invite gives access to one tree. The raw token is returned once and never stored. */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const input = await parseBody(event, inviteCreateSchema)
  const token = randomBytes(24).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const db = useDb()
  const familyId = input.role === 'member' ? input.familyId! : null
  if (familyId) {
    const [family] = await db.select({ id: schema.families.id }).from(schema.families).where(eq(schema.families.id, familyId)).limit(1)
    if (!family) throw createError({ status: 422, message: 'Pohon keluarga tidak ditemukan' })
  }
  const [row] = await db
    .insert(schema.invites)
    .values({ tokenHash, role: input.role, familyId, note: input.note ?? null, createdBy: admin.id, expiresAt: new Date(Date.now() + input.expiresInDays * 86_400_000) })
    .returning({ id: schema.invites.id, expiresAt: schema.invites.expiresAt, role: schema.invites.role })
  await writeAudit(db, { userId: admin.id, entity: 'invite', entityId: row!.id, action: 'create', after: { role: row!.role, familyId, note: input.note ?? null } })
  setResponseStatus(event, 201)
  return { data: { ...row!, path: `/daftar?token=${token}` } }
})
