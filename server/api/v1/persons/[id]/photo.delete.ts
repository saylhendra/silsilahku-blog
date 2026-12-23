import { unlink } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const id = requireUuidParam(event, 'id')
  const db = useDb()
  const person = await findActivePerson(db, id)
  await requirePersonAccess(db, user, person.familyId, [id])
  if (!person.photoPath) return { ok: true }
  await db.update(schema.persons).set({ photoPath: null, updatedBy: user.id, updatedAt: new Date() }).where(eq(schema.persons.id, id))
  await writeAudit(db, { userId: user.id, entity: 'person', entityId: id, action: 'photo_delete' })
  await unlink(join(resolve(useRuntimeConfig().uploadDir), basename(person.photoPath))).catch(() => {})
  return { ok: true }
})
