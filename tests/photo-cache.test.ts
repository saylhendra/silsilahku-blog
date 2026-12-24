import { describe, expect, it } from 'vitest'
import { photoCacheControl } from '../server/utils/pure/photo-cache'
import { neighbourIndexes } from '../shared/utils/photo'

describe('photoCacheControl', () => {
  it('keeps a photo with a fixed URL for 30 days without rechecking', () => {
    expect(photoCacheControl(true)).toBe('private, max-age=2592000, immutable')
  })

  it('keeps a photo whose URL can change content for 1 hour only', () => {
    expect(photoCacheControl(false)).toBe('private, max-age=3600')
  })
})

describe('neighbourIndexes', () => {
  it('returns the next photo first, then the previous one', () => {
    expect(neighbourIndexes(2, 5)).toEqual([3, 1])
  })

  it('stops at both ends', () => {
    expect(neighbourIndexes(0, 5)).toEqual([1])
    expect(neighbourIndexes(4, 5)).toEqual([3])
  })

  it('is empty for a single photo or an empty list', () => {
    expect(neighbourIndexes(0, 1)).toEqual([])
    expect(neighbourIndexes(0, 0)).toEqual([])
  })
})
