import { eq } from 'drizzle-orm'
import { photoCacheControl } from '../../../utils/pure/photo-cache'

/**
 * Serves a gallery photo (person extra or family gallery). Public (D3), same headers as the
 * main profile photo: not indexed, `private` caching. An id always means the same image, so the
 * visitor's browser may keep it for a long time. Photos of a soft-deleted person are hidden.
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
  setHeader(event, 'Cache-Control', photoCacheControl(true))
  setHeader(event, 'X-Robots-Tag', 'noindex, noimageindex')
  return file.data
})
