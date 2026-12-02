/**
 * CSRF defence in depth (the session cookie is already SameSite=Lax):
 * a state-changing request must come from the same origin as the host.
 */
export function isSameOrigin(originHeader: string | undefined, refererHeader: string | undefined, host: string | undefined): boolean {
  if (!host) return false
  const source = originHeader || refererHeader
  if (!source) return false
  try {
    return new URL(source).host === host
  }
  catch {
    return false
  }
}
