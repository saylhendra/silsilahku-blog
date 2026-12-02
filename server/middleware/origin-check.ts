import { isSameOrigin } from '../utils/pure/origin'

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS'])

export default defineEventHandler((event) => {
  if (SAFE.has(event.method) || !event.path.startsWith('/api/')) return
  const host = getRequestHost(event, { xForwardedHost: true })
  if (!isSameOrigin(getHeader(event, 'origin'), getHeader(event, 'referer'), host)) {
    throw createError({ status: 403, message: 'Permintaan ditolak' })
  }
})
