import { asc, eq } from 'drizzle-orm'
import type { PhotoListPayload } from '#shared/types/photo'
import { PERSON_EXTRA_PHOTO_MAX } from '#shared/utils/photo'

/**
 * Lists a person's extra photos (ids only, oldest first). Photos are public (D3): no login needed.
 * The main profile photo is not in this list; it counts as 1 of PERSON_PHOTO_MAX_TOTAL.
 */
export default defineEventHandler(async (event): Promise<PhotoListPayload> => {
  const id = requireUuidParam(event, 'id')
  const db = useDb()
  await findActivePerson(db, id)
  const { photos } = schema
  const rows = await db.select({ id: photos.id }).from(photos).where(eq(photos.personId, id)).orderBy(asc(photos.createdAt), asc(photos.id))
  setHeader(event, 'Cache-Control', 'private, no-store')
  return { data: rows, max: PERSON_EXTRA_PHOTO_MAX }
})
