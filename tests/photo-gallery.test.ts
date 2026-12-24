import { describe, expect, it } from 'vitest'
import {
  FAMILY_GALLERY_MAX,
  galleryPhotoUrl,
  PERSON_EXTRA_PHOTO_MAX,
  PERSON_PHOTO_MAX_TOTAL,
  photoSlotsLeft,
} from '../shared/utils/photo'

describe('gallery limits', () => {
  it('allows 5 photos per person (main photo included) and 50 in the family gallery', () => {
    expect(PERSON_PHOTO_MAX_TOTAL).toBe(5)
    expect(PERSON_EXTRA_PHOTO_MAX).toBe(4)
    expect(FAMILY_GALLERY_MAX).toBe(50)
  })
})

describe('photoSlotsLeft', () => {
  it('returns the remaining slots', () => {
    expect(photoSlotsLeft(0, 4)).toBe(4)
    expect(photoSlotsLeft(3, 4)).toBe(1)
  })

  it('never goes below zero', () => {
    expect(photoSlotsLeft(4, 4)).toBe(0)
    expect(photoSlotsLeft(9, 5)).toBe(0)
    expect(photoSlotsLeft(0, 0)).toBe(0)
  })

  it('rejects negative or non-integer input', () => {
    expect(() => photoSlotsLeft(-1, 4)).toThrow(RangeError)
    expect(() => photoSlotsLeft(1.5, 4)).toThrow(RangeError)
    expect(() => photoSlotsLeft(1, Number.NaN)).toThrow(RangeError)
    expect(() => photoSlotsLeft(1, -4)).toThrow(RangeError)
  })
})

describe('galleryPhotoUrl', () => {
  it('builds the serving path from the id', () => {
    expect(galleryPhotoUrl('3f2a1b4c-0000-4000-8000-000000000001')).toBe('/api/v1/photos/3f2a1b4c-0000-4000-8000-000000000001')
  })

  it('encodes unsafe characters', () => {
    expect(galleryPhotoUrl('../x?y')).toBe('/api/v1/photos/..%2Fx%3Fy')
  })
})
