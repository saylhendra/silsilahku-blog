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

/** The ancestor at the top of a tree, as shown in the family list. Public fields only. */
export type FamilyRoot = Pick<PublicPerson, 'id' | 'fullName' | 'nickname' | 'gender' | 'isDeceased' | 'hasPhoto' | 'photoVersion'>

/** One entry of the family list (`GET /api/v1/families`). */
export interface FamilySummary {
  id: string
  slug: string
  name: string
  /** Number of people in this tree. */
  members: number
  /** Null when the tree has no root person yet. */
  root: FamilyRoot | null
}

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

/** One tree over a set of people. Several trees can share the same people, each from its own root. */
export interface FamilyTreeRef {
  slug: string
  name: string
  rootPersonId: string | null
  /** True for the tree that owns the people; false for a tree that shows them from another root. */
  isMain: boolean
}

/** A search hit when choosing someone already recorded: enough to tell people with the same name apart. */
export interface PersonMatch {
  person: PublicPerson
  fatherName: string | null
  /** Names of the trees that show this person. */
  trees: string[]
}

export interface FamilyPayload {
  family: { id: string, slug: string, name: string, description: string | null, rootPersonId: string | null }
  persons: PersonView[]
  marriages: MarriageView[]
  /** All trees over these people, this one included; the main tree first. */
  trees: FamilyTreeRef[]
  /** True when the caller may see and edit this tree. Private fields are decided per person (isPrivatePerson). */
  detailed: boolean
}

/** True when the caller received the private fields of a person, which also means they may edit that person. */
export function isPrivatePerson(p: PersonView): p is PrivatePerson {
  return 'updatedAt' in p
}
