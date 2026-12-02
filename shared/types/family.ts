export type Gender = 'L' | 'P'
export type MarriageStatus = 'married' | 'divorced' | 'widowed'

/** Fields that anyone can see, also without login. */
export interface PublicPerson {
  id: string
  fullName: string
  nickname: string | null
  gender: Gender
  fatherId: string | null
  motherId: string | null
  birthOrder: number | null
  isDeceased: boolean
}

/** Extra fields for logged-in family members only. */
export interface PrivatePerson extends PublicPerson {
  birthDate: string | null
  birthPlace: string | null
  deathDate: string | null
  deathPlace: string | null
  bio: string | null
  hasPhoto: boolean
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
