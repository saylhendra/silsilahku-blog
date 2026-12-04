export type ImageType = 'jpg' | 'png' | 'webp'

/** Detects the image type from magic bytes. Never trust the client's MIME type. */
export function sniffImage(buf: Uint8Array): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'jpg'
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47
    && buf[4] === 0x0D && buf[5] === 0x0A && buf[6] === 0x1A && buf[7] === 0x0A) return 'png'
  if (buf.length >= 12 && String.fromCharCode(...buf.slice(0, 4)) === 'RIFF'
    && String.fromCharCode(...buf.slice(8, 12)) === 'WEBP') return 'webp'
  return null
}

export const IMAGE_MIME: Record<ImageType, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

/** Result of a metadata scan: `clean` (no metadata found), `metadata` (EXIF/XMP present) or `invalid` (structure could not be read). */
export type MetadataStatus = 'clean' | 'metadata' | 'invalid'

/** Reads a big-endian unsigned 16-bit value. */
const u16be = (b: Uint8Array, i: number) => (b[i]! << 8) | b[i + 1]!
/** Reads a big-endian unsigned 32-bit value. */
const u32be = (b: Uint8Array, i: number) => ((b[i]! << 24) >>> 0) + (b[i + 1]! << 16) + (b[i + 2]! << 8) + b[i + 3]!
/** Reads a little-endian unsigned 32-bit value. */
const u32le = (b: Uint8Array, i: number) => ((b[i + 3]! << 24) >>> 0) + (b[i + 2]! << 16) + (b[i + 1]! << 8) + b[i]!
/** Reads `len` bytes at `i` as Latin-1 text (for chunk/marker names). */
const ascii = (b: Uint8Array, i: number, len: number) => String.fromCharCode(...b.subarray(i, i + len))

/**
 * Walks the JPEG markers up to the start of the image data (SOS) and reports any APP1 segment.
 * APP1 carries EXIF (camera, GPS) and XMP; the browser compressor never writes it.
 * @param buf The whole file. Must start with the JPEG SOI marker.
 * @returns `metadata` when an APP1 segment exists, `invalid` for a broken marker chain, else `clean`.
 */
export function jpegMetadataStatus(buf: Uint8Array): MetadataStatus {
  if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return 'invalid'
  let i = 2
  while (i < buf.length) {
    if (buf[i] !== 0xFF) return 'invalid'
    while (buf[i] === 0xFF) i++ // fill bytes
    if (i >= buf.length) return 'invalid'
    const marker = buf[i]!
    i++
    if (marker === 0xDA || marker === 0xD9) return 'clean' // start of scan / end of image
    if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) continue // standalone markers
    if (i + 2 > buf.length) return 'invalid'
    const len = u16be(buf, i)
    if (len < 2 || i + len > buf.length) return 'invalid'
    if (marker === 0xE1) return 'metadata'
    i += len
  }
  return 'invalid'
}

/**
 * Walks the PNG chunks and reports an `eXIf` chunk.
 * @param buf The whole file, starting with the PNG signature.
 * @returns `metadata` when an eXIf chunk exists, `invalid` for a broken chunk chain, else `clean`.
 */
export function pngMetadataStatus(buf: Uint8Array): MetadataStatus {
  let i = 8
  while (i + 8 <= buf.length) {
    const len = u32be(buf, i)
    const type = ascii(buf, i + 4, 4)
    if (i + 12 + len > buf.length) return 'invalid'
    if (type === 'eXIf') return 'metadata'
    if (type === 'IEND') return 'clean'
    i += 12 + len
  }
  return 'invalid'
}

/**
 * Walks the WebP (RIFF) chunks and reports an `EXIF` or `XMP ` chunk.
 * @param buf The whole file, starting with `RIFF....WEBP`.
 * @returns `metadata` when such a chunk exists, `invalid` for a broken chunk chain, else `clean`.
 */
export function webpMetadataStatus(buf: Uint8Array): MetadataStatus {
  let i = 12
  if (buf.length < 20) return 'invalid'
  while (i + 8 <= buf.length) {
    const type = ascii(buf, i, 4)
    const len = u32le(buf, i + 4)
    if (i + 8 + len > buf.length) return 'invalid'
    if (type === 'EXIF' || type === 'XMP ') return 'metadata'
    i += 8 + len + (len % 2)
  }
  return i === buf.length ? 'clean' : 'invalid'
}

/**
 * Checks an uploaded image for embedded metadata (EXIF/GPS, XMP), by type.
 * @param buf The whole file.
 * @param type The type found by sniffImage.
 * @returns The metadata status for that file.
 */
export function imageMetadataStatus(buf: Uint8Array, type: ImageType): MetadataStatus {
  if (type === 'jpg') return jpegMetadataStatus(buf)
  if (type === 'png') return pngMetadataStatus(buf)
  return webpMetadataStatus(buf)
}
