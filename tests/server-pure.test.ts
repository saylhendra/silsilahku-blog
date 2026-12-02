import { describe, expect, it } from 'vitest'
import { decodeCursor, encodeCursor } from '../server/utils/pure/cursor'
import { sniffImage } from '../server/utils/pure/image'
import { isSameOrigin } from '../server/utils/pure/origin'
import { createRateLimiter } from '../server/utils/pure/rate-limit'

describe('rate limiter', () => {
  it('blocks after the limit and resets after the window', () => {
    let t = 0
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: () => t })
    expect([rl.hit('k'), rl.hit('k'), rl.hit('k')]).toEqual([true, true, false])
    expect(rl.hit('other')).toBe(true)
    t = 1001
    expect(rl.hit('k')).toBe(true)
    rl.hit('k')
    rl.hit('k')
    rl.reset('k')
    expect(rl.hit('k')).toBe(true)
  })

  it('prunes expired keys when the map grows large', () => {
    let t = 0
    const rl = createRateLimiter({ limit: 1, windowMs: 10, now: () => t })
    for (let i = 0; i <= 10_001; i++) rl.hit(`k${i}`)
    t = 100
    expect(rl.hit('fresh')).toBe(true)
  })
})

describe('cursor', () => {
  it('round-trips and rejects garbage', () => {
    expect(decodeCursor(encodeCursor('Ahmad', 'id-1'))).toEqual({ sortValue: 'Ahmad', id: 'id-1' })
    expect(decodeCursor(undefined)).toBeNull()
    expect(decodeCursor('not-base64-json')).toBeNull()
    expect(decodeCursor(Buffer.from('[1,2]').toString('base64url'))).toBeNull()
  })
})

describe('image sniffing', () => {
  it('detects jpg, png, webp by magic bytes and rejects others', () => {
    expect(sniffImage(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0]))).toBe('jpg')
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))).toBe('png')
    expect(sniffImage(new TextEncoder().encode('RIFF1234WEBPVP8 '))).toBe('webp')
    expect(sniffImage(new TextEncoder().encode('GIF89a......'))).toBeNull()
    expect(sniffImage(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull()
  })
})

describe('same-origin check', () => {
  it('accepts same host via Origin or Referer and rejects the rest', () => {
    expect(isSameOrigin('https://silsilahku.blog', undefined, 'silsilahku.blog')).toBe(true)
    expect(isSameOrigin(undefined, 'https://silsilahku.blog/k/x', 'silsilahku.blog')).toBe(true)
    expect(isSameOrigin('https://evil.example', undefined, 'silsilahku.blog')).toBe(false)
    expect(isSameOrigin(undefined, undefined, 'silsilahku.blog')).toBe(false)
    expect(isSameOrigin('null', undefined, 'silsilahku.blog')).toBe(false)
    expect(isSameOrigin('https://silsilahku.blog', undefined, undefined)).toBe(false)
  })
})
