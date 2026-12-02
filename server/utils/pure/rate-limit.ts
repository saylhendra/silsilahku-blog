/**
 * Fixed-window in-memory rate limiter. Good enough for one Node process on
 * one VPS. Use a shared store (e.g. Redis) when you run more than one process.
 */
export function createRateLimiter(opts: { limit: number, windowMs: number, now?: () => number }) {
  const hits = new Map<string, { count: number, resetAt: number }>()
  const now = opts.now ?? Date.now

  return {
    /** Returns true when the call is allowed. */
    hit(key: string): boolean {
      const t = now()
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (v.resetAt <= t) hits.delete(k)
      }
      const entry = hits.get(key)
      if (!entry || entry.resetAt <= t) {
        hits.set(key, { count: 1, resetAt: t + opts.windowMs })
        return true
      }
      entry.count++
      return entry.count <= opts.limit
    },
    reset(key: string) {
      hits.delete(key)
    },
  }
}
