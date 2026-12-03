import { describe, expect, it } from 'vitest'
import { photoVersion } from '../server/utils/pure/photo-version'

// Synthetic file names only.
const NAME = '0f1e2d3c-sample.jpg'

describe('photoVersion', () => {
  it('returns null for null or empty', () => {
    expect(photoVersion(null)).toBeNull()
    expect(photoVersion('')).toBeNull()
  })

  it('is deterministic', () => {
    expect(photoVersion(NAME)).toBe(photoVersion(NAME))
  })

  it('is 12 lowercase hex chars', () => {
    expect(photoVersion(NAME)).toMatch(/^[0-9a-f]{12}$/)
  })

  it('differs for different file names', () => {
    expect(photoVersion(NAME)).not.toBe(photoVersion('9a8b7c6d-sample.png'))
  })

  it('does not reveal the file name', () => {
    const v = photoVersion(NAME)!
    expect(v).not.toContain('sample')
    expect(v).not.toContain('.jpg')
    expect(NAME).not.toContain(v)
  })
})
