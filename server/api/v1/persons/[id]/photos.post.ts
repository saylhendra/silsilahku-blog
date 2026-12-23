import { PERSON_EXTRA_PHOTO_MAX, PERSON_PHOTO_MAX_TOTAL } from '#shared/utils/photo'

/**
 * Adds an extra photo to a person (members only). Up to PERSON_EXTRA_PHOTO_MAX extras;
 * the main profile photo counts as 1 of PERSON_PHOTO_MAX_TOTAL. 409 when full.
 */
export default defineEventHandler(async (event) => {
  const user = await requireMember(event)
  const id = requireUuidParam(event, 'id')
  const person = await findActivePerson(useDb(), id)
  await requirePersonAccess(useDb(), user, person.familyId, [id])
  const created = await addPhotoFromUpload(event, {
    familyId: person.familyId,
    personId: person.id,
    userId: user.id,
    max: PERSON_EXTRA_PHOTO_MAX,
    fullMessage: `Foto tambahan sudah ${PERSON_EXTRA_PHOTO_MAX} (maksimal ${PERSON_PHOTO_MAX_TOTAL} foto termasuk foto profil). Hapus salah satu dulu.`,
  })
  setResponseStatus(event, 201)
  return { data: created }
})
