import { describe, expect, it } from 'vitest'
import type { PrivatePerson, PublicPerson } from '../shared/types/family'
import { personPhotoUrl } from '../shared/utils/person-photo'

// Synthetic data only.
const publicPerson: PublicPerson = {
  id: 'p-1', fullName: 'Ahmad Contoh', nickname: null, gender: 'L',
  fatherId: null, motherId: null, birthOrder: null, isDeceased: false,
}

const privatePerson = (over: Partial<PrivatePerson> = {}): PrivatePerson => ({
  ...publicPerson,
  birthDate: null, birthPlace: null, deathDate: null, deathPlace: null, bio: null,
  hasPhoto: true, updatedAt: '2026-01-02T03:04:05.000Z',
  ...over,
})

describe('personPhotoUrl', () => {
  it('returns null for a public (anonymous) person', () => {
    expect(personPhotoUrl(publicPerson)).toBeNull()
  })

  it('returns null for a private person without a photo', () => {
    expect(personPhotoUrl(privatePerson({ hasPhoto: false }))).toBeNull()
  })

  it('returns the exact URL for a private person with a photo', () => {
    expect(personPhotoUrl(privatePerson())).toBe('/api/v1/persons/p-1/photo?v=2026-01-02T03%3A04%3A05.000Z')
  })

  it('URL-encodes updatedAt', () => {
    const url = personPhotoUrl(privatePerson({ updatedAt: 'a b&c=d/+' }))
    expect(url).toBe('/api/v1/persons/p-1/photo?v=a%20b%26c%3Dd%2F%2B')
  })
})
