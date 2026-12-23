import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { eq } from 'drizzle-orm'
import { PHOTO_MAX_UPLOAD_BYTES } from '#shared/utils/photo'
import { sniffImage } from '../../../../utils/pure/image'

export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const id = requireUuidParam(event, 'id')
  const db = useDb()
  const current = await findActivePerson(db, id)

  await requirePersonAccess(db, user, current.familyId, [id])

  const form = await readMultipartFormData(event)
  const file = form?.find(f => f.name === 'photo')
  if (!file?.data?.length) throw createError({ status: 422, message: 'Pilih foto terlebih dahulu' })
  if (file.data.length > PHOTO_MAX_UPLOAD_BYTES) throw createError({ status: 413, message: 'Ukuran foto maksimal 2 MB' })
  const type = sniffImage(file.data)
  if (!type) throw createError({ status: 415, message: 'Format foto harus JPG, PNG, atau WebP' })

  // Server-chosen random name: no user input reaches the file path.
  const dir = resolve(useRuntimeConfig().uploadDir)
  await mkdir(dir, { recursive: true })
  const name = `${randomUUID()}.${type}`
  await writeFile(join(dir, name), file.data, { mode: 0o640 })

  await db.update(schema.persons).set({ photoPath: name, updatedBy: user.id, updatedAt: new Date() }).where(eq(schema.persons.id, id))
  await writeAudit(db, { userId: user.id, entity: 'person', entityId: id, action: 'photo_upload', before: { hadPhoto: !!current.photoPath } })
  if (current.photoPath) await unlink(join(dir, current.photoPath)).catch(() => {})
  return { ok: true }
})
