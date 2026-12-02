import type { H3Event } from 'h3'
import type { z } from 'zod'

function toError(error: z.ZodError) {
  return createError({
    status: 422,
    message: 'Data tidak valid',
    data: { issues: error.issues.map(i => ({ path: i.path.join('.'), message: i.message })) },
  })
}

export async function parseBody<T extends z.ZodType>(event: H3Event, schema: T): Promise<z.infer<T>> {
  const body = await readBody(event).catch(() => undefined)
  const result = schema.safeParse(body ?? {})
  if (!result.success) throw toError(result.error)
  return result.data
}

export function parseQuery<T extends z.ZodType>(event: H3Event, schema: T): z.infer<T> {
  const result = schema.safeParse(getQuery(event))
  if (!result.success) throw toError(result.error)
  return result.data
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function requireUuidParam(event: H3Event, name: string): string {
  const value = getRouterParam(event, name) ?? ''
  if (!UUID_RE.test(value)) throw createError({ status: 404, message: 'Tidak ditemukan' })
  return value.toLowerCase()
}
