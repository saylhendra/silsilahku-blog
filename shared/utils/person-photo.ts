import type { PublicPerson } from '../types/family'

/** The fields a photo URL needs; satisfied by PersonView and by a chart card. */
export type PhotoSubject = Pick<PublicPerson, 'id' | 'hasPhoto' | 'photoVersion'>

/**
 * URL of a person's photo, or null when the person has no photo.
 * Photos are public (D3), so this works for both the public and the private view.
 * The `v` query value is the URL-encoded `photoVersion` (a hash of the stored file name),
 * used as a cache-buster; it never contains the edit time or the file name.
 * @param person The person as received from the API (public or private shape) or a chart card.
 * @returns The photo URL, or null.
 */
export function personPhotoUrl(person: PhotoSubject): string | null {
  if (!person.hasPhoto || !person.photoVersion) return null
  return `/api/v1/persons/${person.id}/photo?v=${encodeURIComponent(person.photoVersion)}`
}
