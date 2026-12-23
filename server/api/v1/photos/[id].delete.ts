import { and, eq, isNull } from 'drizzle-orm'

/**
 * Deletes a gallery photo (members only): the row and audit entry in one transaction, then the file.
 * The photo's scope is checked: a person photo needs an active person in the same family.
 */
export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const id = requireUuidParam(event, 'id')
  const db = useDb()
  const { photos } = schema
  const notFound = () => createError({ status: 404, message: 'Foto tidak ditemukan' })

  const [photo] = await db.select().from(photos).where(eq(photos.id, id)).limit(1)
  if (!photo) throw notFound()
  if (photo.personId) {
    const person = await findActivePerson(db, photo.personId)
    if (person.familyId !== photo.familyId) throw notFound()
    await requirePersonAccess(db, user, person.familyId, [person.id])
  }
  else await requireTreeAccess(db, user, photo.familyId)

  const deleted = await db.transaction(async (tx) => {
    const [row] = await tx.delete(photos)
      .where(and(
        eq(photos.id, id),
        eq(photos.familyId, photo.familyId),
        photo.personId ? eq(photos.personId, photo.personId) : isNull(photos.personId),
      ))
      .returning()
    if (!row) throw notFound()
    await writeAudit(tx, {
      userId: user.id,
      entity: row.personId ? 'person' : 'family',
      entityId: row.personId ?? row.familyId,
      action: 'gallery_delete',
      before: { photoId: row.id },
    })
    return row
  })
  await removePhotoFile(deleted.fileName)
  return { ok: true }
})
