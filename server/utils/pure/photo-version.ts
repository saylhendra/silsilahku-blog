import { createHash } from 'node:crypto'

/**
 * Opaque cache-buster for a person's photo URL.
 * A new upload gets a new random file name, so the value changes with the photo.
 * Only a short hash is returned, so the stored file name is not revealed.
 * @param photoPath The stored photo file name, or null when there is no photo.
 * @returns The first 12 lowercase hex chars of SHA-256 of the file name, or null.
 */
export function photoVersion(photoPath: string | null): string | null {
  if (!photoPath) return null
  return createHash('sha256').update(photoPath).digest('hex').slice(0, 12)
}
