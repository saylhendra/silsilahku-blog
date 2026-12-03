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
