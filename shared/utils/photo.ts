/** Longest edge in px after compression. */
export const PHOTO_MAX_EDGE = 1024
/** JPEG quality used for canvas re-encoding (0..1). */
export const PHOTO_JPEG_QUALITY = 0.8
/** Max upload size accepted by the server (single source: imported by server/api/v1/persons/[id]/photo.post.ts). */
export const PHOTO_MAX_UPLOAD_BYTES = 2 * 1024 * 1024
/** Max size of the original file we are willing to decode in the browser. */
export const PHOTO_MAX_INPUT_BYTES = 20 * 1024 * 1024

/**
 * Scale width/height so the longest edge is <= maxEdge, keeping aspect ratio.
 * Never upscales. Returns integers >= 1 (Math.round, then clamp to at least 1).
 * @param width Source width in px: a finite number > 0.
 * @param height Source height in px: a finite number > 0.
 * @param maxEdge Longest allowed edge in px: an integer >= 1. `undefined` uses PHOTO_MAX_EDGE.
 * @returns The scaled `{ width, height }`, both integers >= 1.
 * @throws {RangeError} If width or height is not a finite number > 0, or maxEdge is not an integer >= 1.
 */
export function fitWithin(width: number, height: number, maxEdge: number = PHOTO_MAX_EDGE): { width: number, height: number } {
  for (const value of [width, height]) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      throw new RangeError('width and height must be finite numbers greater than 0')
    }
  }
  if (!Number.isInteger(maxEdge) || maxEdge < 1) {
    throw new RangeError('maxEdge must be an integer greater than or equal to 1')
  }
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** Max photos per person, the main profile photo included. */
export const PERSON_PHOTO_MAX_TOTAL = 5
/** Max extra photos per person: the main profile photo counts as 1 of PERSON_PHOTO_MAX_TOTAL. */
export const PERSON_EXTRA_PHOTO_MAX = PERSON_PHOTO_MAX_TOTAL - 1
/** Max photos in a family gallery. */
export const FAMILY_GALLERY_MAX = 50

/**
 * How many more photos fit under a limit. Never negative.
 * @param count Photos already stored: an integer >= 0.
 * @param max The limit: an integer >= 0.
 * @returns `max - count`, or 0 when the limit is reached or exceeded.
 * @throws {RangeError} If count or max is not an integer >= 0.
 */
export function photoSlotsLeft(count: number, max: number): number {
  for (const value of [count, max]) {
    if (!Number.isInteger(value) || value < 0) throw new RangeError('count and max must be integers >= 0')
  }
  return Math.max(0, max - count)
}

/**
 * URL of a gallery photo (a person's extra photo or a family gallery photo). Photos are public (D3).
 * @param id The photo id (UUID) as returned by the photo list endpoints.
 * @returns The path of the serving endpoint.
 */
export function galleryPhotoUrl(id: string): string {
  return `/api/v1/photos/${encodeURIComponent(id)}`
}

/**
 * Positions of the photos next to the one on screen, so they can be loaded before the visitor slides to them.
 * @param index The photo on screen (0-based).
 * @param length The number of photos in the list.
 * @returns The next position, then the previous one; positions outside the list are left out.
 */
export function neighbourIndexes(index: number, length: number): number[] {
  return [index + 1, index - 1].filter(i => i >= 0 && i < length)
}
