export type Gender = 'L' | 'P'
export type MarriageStatus = 'married' | 'divorced' | 'widowed'

/** Fields that anyone can see, also without login (names, links, photo availability, age in years; D3, D4). */
export interface PublicPerson {
  id: string
  fullName: string
  nickname: string | null
  gender: Gender
  fatherId: string | null
  motherId: string | null
  birthOrder: number | null
  isDeceased: boolean
  /** True when the person has a photo. Photos are public (D3). */
  hasPhoto: boolean
  /** Opaque photo cache-buster (hash of the stored file name); null when there is no photo. */
  photoVersion: string | null
  /** Age in whole years, computed by the server (Jakarta date; at death for the deceased). Null when unknown. Public (D4); the dates stay private. */
  ageYears: number | null
}

/** Extra fields for logged-in family members only (dates, places, notes, edit time). */
export interface PrivatePerson extends PublicPerson {
  birthDate: string | null
  birthPlace: string | null
  deathDate: string | null
  deathPlace: string | null
  bio: string | null
  updatedAt: string
}

export type PersonView = PublicPerson | PrivatePerson

export interface PublicMarriage {
  id: string
  husbandId: string
  wifeId: string
}

export interface PrivateMarriage extends PublicMarriage {
  status: MarriageStatus
  marriedOn: string | null
  endedOn: string | null
}

export type MarriageView = PublicMarriage | PrivateMarriage

export interface FamilyPayload {
  family: { id: string, slug: string, name: string, description: string | null, rootPersonId: string | null }
  persons: PersonView[]
  marriages: MarriageView[]
  /** True when the caller is logged in and receives private fields. */
  detailed: boolean
}

export function isPrivatePerson(p: PersonView): p is PrivatePerson {
  return 'updatedAt' in p
}
