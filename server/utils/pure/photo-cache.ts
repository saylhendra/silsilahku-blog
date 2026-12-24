/** How long a browser may keep a photo whose URL always means the same image: 30 days, in seconds. */
export const PHOTO_CACHE_SECONDS = 30 * 24 * 60 * 60
/** How long a browser may keep a photo whose URL can later show another image: 1 hour, in seconds. */
export const PHOTO_CACHE_SHORT_SECONDS = 60 * 60

/**
 * Builds the `Cache-Control` value of a photo response. Always `private` (D3): only the visitor's own browser
 * keeps the photo, never a proxy or CDN, so a deleted photo is not served to other people.
 * @param fixedUrl True when the URL can never show another image (gallery photo id, or a matching `v` version).
 * @returns The header value; `immutable` also skips the check with the server on a page reload.
 */
export function photoCacheControl(fixedUrl: boolean): string {
  return fixedUrl ? `private, max-age=${PHOTO_CACHE_SECONDS}, immutable` : `private, max-age=${PHOTO_CACHE_SHORT_SECONDS}`
}
