import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { basename, extname, join, resolve } from 'node:path'
import { and, count, eq, isNull } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { PHOTO_MAX_UPLOAD_BYTES } from '#shared/utils/photo'
import type { Db } from './db'
import { IMAGE_MIME, imageMetadataStatus, type ImageType, sniffImage } from './pure/image'

/** A validated upload, ready to be written to disk. */
export interface PhotoUpload {
  data: Buffer
  type: ImageType
}

/** Absolute upload directory from runtime config. */
function photoUploadDir(): string {
  return resolve(useRuntimeConfig().uploadDir)
}

/**
 * Reads and validates the multipart field `photo` (same rules as the main profile photo):
 * present, at most PHOTO_MAX_UPLOAD_BYTES, a JPG/PNG/WebP by magic bytes, and free of
 * embedded metadata (EXIF/GPS, XMP). The browser compressor strips metadata, so normal uploads pass.
 * @param event The request event.
 * @returns The file bytes and the sniffed type.
 * @throws 422 when missing, invalid or carrying metadata; 413 when too large; 415 for other formats.
 */
export async function readPhotoUpload(event: H3Event): Promise<PhotoUpload> {
  const form = await readMultipartFormData(event)
  const file = form?.find(f => f.name === 'photo')
  if (!file?.data?.length) throw createError({ status: 422, message: 'Pilih foto terlebih dahulu' })
  if (file.data.length > PHOTO_MAX_UPLOAD_BYTES) throw createError({ status: 413, message: 'Ukuran foto maksimal 2 MB' })
  const type = sniffImage(file.data)
  if (!type) throw createError({ status: 415, message: 'Format foto harus JPG, PNG, atau WebP' })
  const meta = imageMetadataStatus(file.data, type)
  if (meta === 'invalid') throw createError({ status: 422, message: 'File foto rusak atau tidak dapat dibaca' })
  if (meta === 'metadata') {
    throw createError({ status: 422, message: 'Foto masih berisi metadata (EXIF/lokasi). Unggah lewat halaman ini agar metadata dihapus otomatis.' })
  }
  return { data: file.data, type }
}

/**
 * Writes the photo under the upload directory with a server-chosen random name (no user input in the path).
 * @param upload The validated upload.
 * @returns The stored file name (`<uuid>.<type>`).
 */
export async function savePhotoFile(upload: PhotoUpload): Promise<string> {
  const dir = photoUploadDir()
  await mkdir(dir, { recursive: true })
  const name = `${randomUUID()}.${upload.type}`
  await writeFile(join(dir, name), upload.data, { mode: 0o640 })
  return name
}

/**
 * Deletes a stored photo file. Errors (already gone) are ignored.
 * @param fileName The stored name; only its basename is used.
 */
export async function removePhotoFile(fileName: string): Promise<void> {
  await unlink(join(photoUploadDir(), basename(fileName))).catch(() => {})
}

/**
 * Reads a stored photo file for serving.
 * @param fileName The stored name; only its basename is used and the extension must be a known image type.
 * @returns The bytes and MIME type, or null when the file is missing or the type unknown.
 */
export async function readPhotoFile(fileName: string): Promise<{ data: Buffer, mime: string } | null> {
  const name = basename(fileName)
  const mime = IMAGE_MIME[extname(name).slice(1) as ImageType]
  if (!mime) return null
  const data = await readFile(join(photoUploadDir(), name)).catch(() => null)
  return data ? { data, mime } : null
}

/**
 * Inserts a photo row only while the list is below its limit, and writes the audit entry.
 * Race-safe: the parent row (person or family) is locked with `select … for update` inside
 * the transaction, so two uploads at the same time cannot both pass the count.
 * @param db The database.
 * @param opts Family id; person id (null = family gallery); stored file name; acting user; limit; message when full.
 * @returns The inserted photo row.
 * @throws 404 when the person (not soft-deleted) or family is gone; 409 when the limit is reached.
 */
export async function insertPhotoWithinLimit(
  db: Db,
  opts: { familyId: string, personId: string | null, fileName: string, userId: string, max: number, fullMessage: string },
) {
  const { photos, persons, families } = schema
  return db.transaction(async (tx) => {
    const locked = opts.personId
      ? await tx.select({ id: persons.id }).from(persons)
          .where(and(eq(persons.id, opts.personId), eq(persons.familyId, opts.familyId), isNull(persons.deletedAt))).for('update')
      : await tx.select({ id: families.id }).from(families).where(eq(families.id, opts.familyId)).for('update')
    if (!locked.length) {
      throw createError({ status: 404, message: opts.personId ? 'Anggota keluarga tidak ditemukan' : 'Keluarga tidak ditemukan' })
    }
    const scope = opts.personId
      ? eq(photos.personId, opts.personId)
      : and(eq(photos.familyId, opts.familyId), isNull(photos.personId))
    const [row] = await tx.select({ n: count() }).from(photos).where(scope)
    if ((row?.n ?? 0) >= opts.max) throw createError({ status: 409, message: opts.fullMessage })

    const [photo] = await tx.insert(photos)
      .values({ familyId: opts.familyId, personId: opts.personId, fileName: opts.fileName, createdBy: opts.userId })
      .returning()
    await writeAudit(tx, {
      userId: opts.userId,
      entity: opts.personId ? 'person' : 'family',
      entityId: opts.personId ?? opts.familyId,
      action: 'gallery_add',
      after: { photoId: photo!.id },
    })
    return photo!
  })
}

/**
 * Stores an uploaded photo and records it within the limit. The file is written first and
 * removed again when the insert fails (limit reached, person gone), so no orphan row exists.
 * @param event The request event (multipart field `photo`).
 * @param opts The same options as insertPhotoWithinLimit, without the file name.
 * @returns The new photo id.
 */
export async function addPhotoFromUpload(
  event: H3Event,
  opts: { familyId: string, personId: string | null, userId: string, max: number, fullMessage: string },
): Promise<{ id: string }> {
  const upload = await readPhotoUpload(event)
  const fileName = await savePhotoFile(upload)
  try {
    const photo = await insertPhotoWithinLimit(useDb(), { ...opts, fileName })
    return { id: photo.id }
  }
  catch (err) {
    await removePhotoFile(fileName)
    throw err
  }
}
