import { readFile } from 'node:fs/promises'
import { basename, extname, join, resolve } from 'node:path'
import { IMAGE_MIME, type ImageType } from '../../../../utils/pure/image'

/** Photos are private details: logged-in members only. */
export default defineEventHandler(async (event) => {
  await requireMember(event)
  const id = requireUuidParam(event, 'id')
  const person = await findActivePerson(useDb(), id)
  if (!person.photoPath) throw createError({ status: 404, message: 'Foto tidak ada' })

  const name = basename(person.photoPath)
  const ext = extname(name).slice(1) as ImageType
  const data = await readFile(join(resolve(useRuntimeConfig().uploadDir), name)).catch(() => null)
  if (!data || !IMAGE_MIME[ext]) throw createError({ status: 404, message: 'Foto tidak ada' })

  setHeader(event, 'Content-Type', IMAGE_MIME[ext])
  setHeader(event, 'Cache-Control', 'private, max-age=3600')
  return data
})
