import { fitWithin, PHOTO_JPEG_QUALITY, PHOTO_MAX_EDGE, PHOTO_MAX_INPUT_BYTES } from '#shared/utils/photo'

const UNSUPPORTED_MESSAGE = 'Format foto tidak didukung. Gunakan JPG, PNG, atau WebP.'
const PROCESS_FAILED_MESSAGE = 'Gagal memproses foto'

/** Photo processing error whose message is Indonesian and safe to show to the user. */
export class PhotoError extends Error {
  /** @param message Indonesian, user-facing message. */
  constructor(message: string) {
    super(message)
    this.name = 'PhotoError'
  }
}

/** A decoded image ready to draw, plus a function that frees its memory. */
interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  release: () => void
}

/**
 * Decodes a file through an `<img>` element. Used when `createImageBitmap` is missing or fails.
 * The object URL is always revoked, also when decoding fails.
 */
function decodeWithImageElement(file: File): Promise<DecodedImage> {
  const url = URL.createObjectURL(file)
  return new Promise<DecodedImage>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => {} })
    img.onerror = () => reject(new PhotoError(UNSUPPORTED_MESSAGE))
    img.src = url
  }).finally(() => URL.revokeObjectURL(url))
}

/** Decodes a file, honouring EXIF orientation. Prefers `createImageBitmap`, falls back to `<img>`. */
async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close?.() }
    }
    catch {
      // Fall through to the <img> decoder.
    }
  }
  return decodeWithImageElement(file)
}

/** Returns `err` when it is already a PhotoError, otherwise a generic Indonesian PhotoError. */
function toPhotoError(err: unknown): PhotoError {
  return err instanceof PhotoError ? err : new PhotoError(PROCESS_FAILED_MESSAGE)
}

/** Draws the decoded image on a fresh canvas and encodes it as JPEG; the canvas is always cleared. */
async function encodeJpeg(image: DecodedImage): Promise<Blob> {
  let size: { width: number, height: number }
  try {
    size = fitWithin(image.width, image.height, PHOTO_MAX_EDGE)
  }
  catch {
    throw new PhotoError(UNSUPPORTED_MESSAGE)
  }
  const canvas = document.createElement('canvas')
  try {
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new PhotoError(PROCESS_FAILED_MESSAGE)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size.width, size.height)
    ctx.drawImage(image.source, 0, 0, size.width, size.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', PHOTO_JPEG_QUALITY))
    if (!blob || blob.type !== 'image/jpeg') throw new PhotoError(PROCESS_FAILED_MESSAGE)
    return blob
  }
  finally {
    canvas.width = 0
    canvas.height = 0
  }
}

/**
 * Shrinks a photo in the browser and re-encodes it as JPEG.
 * Always re-encodes (also small files) so EXIF metadata such as GPS is dropped.
 * Transparent areas become white instead of black.
 * @throws PhotoError with an Indonesian message when the file is too large, cannot be decoded, or cannot be encoded.
 */
export async function compressPhoto(file: File): Promise<Blob> {
  if (file.size > PHOTO_MAX_INPUT_BYTES) {
    throw new PhotoError(`Ukuran foto asli maksimal ${PHOTO_MAX_INPUT_BYTES / (1024 * 1024)} MB`)
  }
  let image: DecodedImage
  try {
    image = await decodeImage(file)
  }
  catch (err) {
    throw toPhotoError(err)
  }
  try {
    return await encodeJpeg(image)
  }
  catch (err) {
    throw toPhotoError(err)
  }
  finally {
    image.release()
  }
}
