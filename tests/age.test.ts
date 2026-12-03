import { describe, expect, it } from 'vitest'
import { ageLabel, ageYears } from '../shared/utils/age'
import type { PrivatePerson, PublicPerson } from '../shared/types/family'
import { p } from './fixtures'

// Synthetic data only.
const person: PrivatePerson = {
  ...p('a', 'Anggota Contoh', 'P'), birthDate: '1970-12-02', birthPlace: null,
  deathDate: null, deathPlace: null, bio: null, hasPhoto: false, photoVersion: null, ageYears: null, updatedAt: '',
}
const publicPerson = (over: Partial<PublicPerson> = {}): PublicPerson => ({
  id: 'b', fullName: 'Anggota Contoh', nickname: null, gender: 'L',
  fatherId: null, motherId: null, birthOrder: null, isDeceased: false,
  hasPhoto: false, photoVersion: null, ageYears: null,
  ...over,
})
// 2026-12-02 00:00 in Jakarta (UTC+7).
const now = new Date('2026-12-01T17:00:00Z')

describe('ageYears (computed by the server)', () => {
  it('increments on the birthday in Jakarta, not in UTC', () => {
    expect(ageYears('1970-12-02', null, false, new Date(now.getTime() - 1))).toBe(55)
    expect(ageYears('1970-12-02', null, false, now)).toBe(56)
  })

  it('uses the date of death for the deceased and needs it', () => {
    expect(ageYears('1970-12-02', '2020-11-01', true, now)).toBe(49)
    expect(ageYears('1970-12-02', '2020-12-02', true, now)).toBe(50)
    expect(ageYears('1970-12-02', null, true, now)).toBeNull()
  })

  it('ignores a death date for a living person', () => {
    expect(ageYears('1970-12-02', '2020-11-01', false, now)).toBe(56)
  })

  it('returns 0 for infants', () => {
    expect(ageYears('2026-04-01', null, false, now)).toBe(0)
  })

  it('returns null for missing, future, or out-of-order dates', () => {
    expect(ageYears(null, null, false, now)).toBeNull()
    expect(ageYears('2030-04-01', null, false, now)).toBeNull()
    expect(ageYears('1970-12-02', '2030-01-01', true, now)).toBeNull()
    expect(ageYears('1970-12-02', '1960-01-01', true, now)).toBeNull()
  })

  it('defaults to the current time', () => {
    expect(ageYears('1900-01-01', null, false)).toBeGreaterThan(120)
  })
})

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

  it('handles infants and missing dates', () => {
    expect(ageLabel({ ...person, birthDate: '2026-04-01' }, now)).toBe('Usia kurang dari 1 tahun')
    expect(ageLabel({ ...person, birthDate: null }, now)).toBeNull()
    expect(ageLabel({ ...person, birthDate: '2030-04-01' }, now)).toBeNull()
  })

  it('prefers the server value when present', () => {
    expect(ageLabel({ ...person, ageYears: 7 }, now)).toBe('Usia 7 tahun')
  })
})

describe('age shown to anonymous visitors', () => {
  it('shows the label from ageYears for a living person', () => {
    expect(ageLabel(publicPerson({ ageYears: 34 }), now)).toBe('Usia 34 tahun')
  })

  it('shows the label for a deceased person', () => {
    expect(ageLabel(publicPerson({ ageYears: 49, isDeceased: true }), now)).toBe('Wafat pada usia 49 tahun')
  })

  it('shows "kurang dari 1 tahun" for 0', () => {
    expect(ageLabel(publicPerson({ ageYears: 0 }), now)).toBe('Usia kurang dari 1 tahun')
    expect(ageLabel(publicPerson({ ageYears: 0, isDeceased: true }), now)).toBe('Wafat pada usia kurang dari 1 tahun')
  })

  it('shows nothing when the age is unknown', () => {
    expect(ageLabel(publicPerson({ ageYears: null }), now)).toBeNull()
  })
})
