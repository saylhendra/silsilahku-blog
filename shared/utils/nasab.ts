import type { Gender } from '../types/family'

export interface NasabPerson {
  id: string
  fullName: string
  gender: Gender
  fatherId: string | null
}

/** "bin" for a son, "binti" for a daughter. */
export function nasabWord(gender: Gender): 'bin' | 'binti' {
  return gender === 'P' ? 'binti' : 'bin'
}

/**
 * Islamic nasab name: "<name> bin/binti <father's name>".
 * Without a recorded father, it returns the full name only.
 */
export function nasabName(person: NasabPerson, byId: ReadonlyMap<string, NasabPerson>): string {
  const father = person.fatherId ? byId.get(person.fatherId) : undefined
  if (!father) return person.fullName
  return `${person.fullName} ${nasabWord(person.gender)} ${father.fullName}`
}

/**
 * Full paternal chain: "Fatimah binti Ahmad bin Hasan bin Priyo".
 * The first link uses the person's gender; every later link is "bin",
 * because each ancestor in the chain is a father.
 * Stops at maxDepth links and at any loop in bad data.
 */
export function nasabChain(
  person: NasabPerson,
  byId: ReadonlyMap<string, NasabPerson>,
  maxDepth = 12,
): string {
  const parts = [person.fullName]
  const seen = new Set<string>([person.id])
  let current = person
  for (let depth = 0; depth < maxDepth; depth++) {
    const father = current.fatherId ? byId.get(current.fatherId) : undefined
    if (!father || seen.has(father.id)) break
    parts.push(depth === 0 ? nasabWord(person.gender) : 'bin', father.fullName)
    seen.add(father.id)
    current = father
  }
  return parts.join(' ')
}

/** Short label used in lists: "Pak Ahmad" style nickname in brackets when present. */
export function displayName(p: { fullName: string, nickname: string | null }): string {
  return p.nickname ? `${p.fullName} (${p.nickname})` : p.fullName
}

/** "Alm." for a deceased man, "Almh." for a deceased woman. */
export function deceasedPrefix(p: { gender: Gender, isDeceased: boolean }): string {
  if (!p.isDeceased) return ''
  return p.gender === 'P' ? 'Almh.' : 'Alm.'
}
