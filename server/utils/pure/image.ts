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
