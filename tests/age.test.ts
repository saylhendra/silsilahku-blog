import { describe, expect, it } from 'vitest'
import { ageLabel } from '../shared/utils/age'
import { p } from './fixtures'

const person = {
  ...p('a', 'Anggota Contoh', 'P'), birthDate: '1970-12-02', birthPlace: null,
  deathDate: null, deathPlace: null, bio: null, hasPhoto: false, updatedAt: '',
}
const now = new Date('2026-12-01T17:00:00Z')

describe('age shown to family members', () => {
  it('increments on the birthday in Jakarta', () => {
    expect(ageLabel(person, new Date(now.getTime() - 1))).toBe('Usia 55 tahun')
    expect(ageLabel(person, now)).toBe('Usia 56 tahun')
  })

  it('uses the date of death and requires both dates', () => {
    const deceased = { ...person, isDeceased: true }
    expect(ageLabel({ ...deceased, deathDate: '2020-11-01' }, now)).toBe('Wafat pada usia 49 tahun')
    expect(ageLabel(deceased, now)).toBeNull()
  })

  it('handles infants, missing dates, and public profiles', () => {
    expect(ageLabel({ ...person, birthDate: '2026-04-01' }, now)).toBe('Usia kurang dari 1 tahun')
    expect(ageLabel({ ...person, birthDate: null }, now)).toBeNull()
    expect(ageLabel({ ...person, birthDate: '2030-04-01' }, now)).toBeNull()
    expect(ageLabel(p('b', 'Anggota Contoh', 'L'), now)).toBeNull()
  })
})
