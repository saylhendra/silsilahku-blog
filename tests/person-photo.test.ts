import { describe, expect, it } from 'vitest'
import type { PrivatePerson, PublicPerson } from '../shared/types/family'
import { personPhotoUrl } from '../shared/utils/person-photo'

// Synthetic data only.
const publicPerson = (over: Partial<PublicPerson> = {}): PublicPerson => ({
  id: 'p-1', fullName: 'Ahmad Contoh', nickname: null, gender: 'L',
  fatherId: null, motherId: null, birthOrder: null, isDeceased: false,
  hasPhoto: true, photoVersion: 'abc123def456', ageYears: null,
  ...over,
})

const privatePerson = (over: Partial<PrivatePerson> = {}): PrivatePerson => ({
  ...publicPerson(),
  birthDate: null, birthPlace: null, deathDate: null, deathPlace: null, bio: null,
  updatedAt: '2026-01-02T03:04:05.000Z',
  ...over,
})

describe('personPhotoUrl', () => {
  it('returns the URL for a public (anonymous) person with a photo', () => {
    expect(personPhotoUrl(publicPerson())).toBe('/api/v1/persons/p-1/photo?v=abc123def456')
  })

  it('returns the same URL for a private person with a photo, without updatedAt', () => {
    const url = personPhotoUrl(privatePerson())
    expect(url).toBe('/api/v1/persons/p-1/photo?v=abc123def456')
    expect(url).not.toContain('2026')
  })

  it('returns null for a public person without a photo', () => {
    expect(personPhotoUrl(publicPerson({ hasPhoto: false, photoVersion: null }))).toBeNull()
  })

  it('returns null for a private person without a photo', () => {
    expect(personPhotoUrl(privatePerson({ hasPhoto: false, photoVersion: null }))).toBeNull()
  })

  it('returns null when hasPhoto is true but photoVersion is null', () => {
    expect(personPhotoUrl(publicPerson({ photoVersion: null }))).toBeNull()
  })

  it('URL-encodes photoVersion', () => {
    const url = personPhotoUrl(publicPerson({ photoVersion: 'a b&c=d/+' }))
    expect(url).toBe('/api/v1/persons/p-1/photo?v=a%20b%26c%3Dd%2F%2B')
  })
})
