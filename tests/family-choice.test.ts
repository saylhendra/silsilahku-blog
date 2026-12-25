import { describe, expect, it } from 'vitest'
import { familyToOpen, searchFamilies } from '../shared/utils/family-choice'

describe('familyToOpen', () => {
  it('opens the only tree, or the one opened last', () => {
    expect(familyToOpen(['a'], null, false)).toBe('a')
    expect(familyToOpen(['a', 'b'], 'b', false)).toBe('b')
  })

  it('shows the list without a choice, for a deleted tree, or when asked', () => {
    expect(familyToOpen(['a', 'b'], null, false)).toBeNull()
    expect(familyToOpen(['a', 'b'], 'gone', false)).toBeNull()
    expect(familyToOpen([], 'a', false)).toBeNull()
    expect(familyToOpen(['a', 'b'], 'b', true)).toBeNull()
    expect(familyToOpen(['a'], 'a', true)).toBeNull()
  })
})

describe('searchFamilies', () => {
  const root = { id: '1', gender: 'L' as const, isDeceased: true, hasPhoto: false, photoVersion: null }
  const families = [
    { name: 'Keluarga Fiktif', root: { ...root, fullName: 'Karto Contoh', nickname: 'Mbah Karto' } },
    { name: 'Bani Rekaan', root: { ...root, fullName: 'Wiryo Contoh', nickname: null } },
    { name: 'Tanpa Leluhur', root: null },
  ]
  const names = (query: string) => searchFamilies(families, query).map(f => f.name)

  it('returns every family for an empty query', () => {
    expect(names('')).toHaveLength(3)
    expect(names('   ')).toHaveLength(3)
  })

  it('matches the family name, the ancestor and the nickname, ignoring case', () => {
    expect(names('REKAAN')).toEqual(['Bani Rekaan'])
    expect(names('contoh')).toEqual(['Keluarga Fiktif', 'Bani Rekaan'])
    expect(names('mbah')).toEqual(['Keluarga Fiktif'])
  })

  it('needs every word, in any order', () => {
    expect(names('contoh bani')).toEqual(['Bani Rekaan'])
    expect(names('contoh hilang')).toEqual([])
  })

  it('does not find a family without an ancestor by the word "null" or "undefined"', () => {
    expect(names('null')).toEqual([])
    expect(names('undefined')).toEqual([])
  })
})
