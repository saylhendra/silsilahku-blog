import { FAMILY_GALLERY_MAX } from '#shared/utils/photo'

/** Adds a photo to the family gallery (members only). Up to FAMILY_GALLERY_MAX photos; 409 when full. */
export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  const family = await findFamilyBySlug(useDb(), slug)
  await requireTreeAccess(useDb(), user, family.id)
  const created = await addPhotoFromUpload(event, {
    familyId: family.id,
    personId: null,
    userId: user.id,
    max: FAMILY_GALLERY_MAX,
    fullMessage: `Galeri keluarga sudah berisi ${FAMILY_GALLERY_MAX} foto. Hapus salah satu dulu.`,
  })
  setResponseStatus(event, 201)
  return { data: created }
})
