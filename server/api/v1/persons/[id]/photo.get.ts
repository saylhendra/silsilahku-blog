import { readFile } from 'node:fs/promises'
import { basename, extname, join, resolve } from 'node:path'
import { IMAGE_MIME, type ImageType } from '../../../../utils/pure/image'
import { photoCacheControl } from '../../../../utils/pure/photo-cache'
import { photoVersion } from '../../../../utils/pure/photo-version'

/**
 * Serves a person's photo. Photos are public (D3): no login needed.
 * The id is validated as a UUID and only the stored file name (basename, known image type) is read.
 * Not indexed by search engines; `private` caching so a deleted photo is not kept by shared caches.
 * Kept for a long time only when `?v=` is the current photo version; any other URL can show a new photo later.
 */
export default defineEventHandler(async (event) => {
  const id = requireUuidParam(event, 'id')
  const person = await findActivePerson(useDb(), id)
  if (!person.photoPath) throw createError({ status: 404, message: 'Foto tidak ada' })

  const name = basename(person.photoPath)
  const ext = extname(name).slice(1) as ImageType
  const data = await readFile(join(resolve(useRuntimeConfig().uploadDir), name)).catch(() => null)
  if (!data || !IMAGE_MIME[ext]) throw createError({ status: 404, message: 'Foto tidak ada' })

  setHeader(event, 'Content-Type', IMAGE_MIME[ext])
  setHeader(event, 'Cache-Control', photoCacheControl(getQuery(event).v === photoVersion(person.photoPath)))
  setHeader(event, 'X-Robots-Tag', 'noindex, noimageindex')
  return data
})
