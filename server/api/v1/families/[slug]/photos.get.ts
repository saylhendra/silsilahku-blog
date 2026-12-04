import { and, asc, eq, isNull } from 'drizzle-orm'
import type { PhotoListPayload } from '#shared/types/photo'
import { FAMILY_GALLERY_MAX } from '#shared/utils/photo'

/** Lists the family gallery (ids only, oldest first). Public, like person photos (D3). */
export default defineEventHandler(async (event): Promise<PhotoListPayload> => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const db = useDb()
  const family = await findFamilyBySlug(db, slug)
  const { photos } = schema
  const rows = await db.select({ id: photos.id }).from(photos)
    .where(and(eq(photos.familyId, family.id), isNull(photos.personId)))
    .orderBy(asc(photos.createdAt), asc(photos.id))
  setHeader(event, 'Cache-Control', 'private, no-store')
  return { data: rows, max: FAMILY_GALLERY_MAX }
})
