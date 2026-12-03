import { isPrivatePerson, type PersonView } from '../types/family'

/**
 * URL of a person's photo, or null when none may be shown.
 * Photos are members-only: a public (anonymous) view or a person without a photo gives null.
 * The `v` query value is the URL-encoded `updatedAt`, used as a cache-buster.
 * @param person The person as received from the API (public or private shape).
 * @returns The photo URL, or null.
 */
export function personPhotoUrl(person: PersonView): string | null {
  if (!isPrivatePerson(person) || !person.hasPhoto) return null
  return `/api/v1/persons/${person.id}/photo?v=${encodeURIComponent(person.updatedAt)}`
}
