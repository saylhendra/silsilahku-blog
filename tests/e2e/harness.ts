import { execFileSync } from 'node:child_process'

// Runs against the local dev server and the dummy seed only. Never point it at production.
export const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000'
export const SLUG = 'keluarga-contoh'
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error('E2E runs against localhost only')

type CallInit = RequestInit & { json?: unknown, auth?: boolean, origin?: string | null }

/** A browser-like client: sends the Origin header and keeps its own session cookie. */
export function createClient() {
  let cookie = ''
  return async function call(path: string, init: CallInit = {}) {
    const headers = new Headers(init.headers)
    if (init.origin !== null) headers.set('Origin', init.origin ?? BASE)
    if (init.auth !== false && cookie) headers.set('Cookie', cookie)
    let body = init.body
    if (init.json !== undefined) {
      headers.set('Content-Type', 'application/json')
      body = JSON.stringify(init.json)
    }
    const res = await fetch(`${BASE}${path}`, { ...init, headers, body, redirect: 'manual' })
    const setCookie = res.headers.get('set-cookie')
    if (init.auth !== false && setCookie?.startsWith('nuxt-auth-session=')) cookie = setCookie.split(';')[0]!
    const text = await res.text()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test harness parses arbitrary JSON responses
    let data: any = text
    try {
      data = JSON.parse(text)
    }
    catch { /* html */ }
    return { status: res.status, data, headers: res.headers }
  }
}

/** Creates an invite with the operator script and returns its token. */
export function createInvite(role: 'admin' | 'member', family?: string): string {
  const out = execFileSync('node', ['scripts/create-invite.mjs', '--role', role, '--note', 'e2e', ...(family ? ['--family', family] : [])], { encoding: 'utf8' })
  return out.trim().split('\n').at(-1)!.replace(/.*token=/, '')
}
