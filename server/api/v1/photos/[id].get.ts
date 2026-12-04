import { eq } from 'drizzle-orm'

/**
 * Serves a gallery photo (person extra or family gallery). Public (D3), same headers as the
 * main profile photo: not indexed, `private` caching. Photos of a soft-deleted person are hidden.
 * Only the stored file name (basename, known image type) is read.
 */
export default defineEventHandler(async (event) => {
  const id = requireUuidParam(event, 'id')
  const { photos, persons } = schema
  const [row] = await useDb()
    .select({ fileName: photos.fileName, personId: photos.personId, personDeletedAt: persons.deletedAt })
    .from(photos)
    .leftJoin(persons, eq(photos.personId, persons.id))
    .where(eq(photos.id, id))
    .limit(1)
  const notFound = createError({ status: 404, message: 'Foto tidak ada' })
  if (!row || (row.personId && row.personDeletedAt)) throw notFound
  const file = await readPhotoFile(row.fileName)
  if (!file) throw notFound

  setHeader(event, 'Content-Type', file.mime)
  setHeader(event, 'Cache-Control', 'private, max-age=3600')
  setHeader(event, 'X-Robots-Tag', 'noindex, noimageindex')
  return file.data
})
