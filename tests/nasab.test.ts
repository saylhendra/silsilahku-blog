import { describe, expect, it } from 'vitest'
import { deceasedPrefix, displayName, nasabChain, nasabName, nasabWord } from '../shared/utils/nasab'
import { persons } from './fixtures'

const byId = new Map(persons.map(x => [x.id, x]))
const get = (id: string) => byId.get(id)!

describe('nasab', () => {
  it('uses bin for sons and binti for daughters', () => {
    expect(nasabWord('L')).toBe('bin')
    expect(nasabWord('P')).toBe('binti')
  })

  it('builds the nasab name from the father', () => {
    expect(nasabName(get('a'), byId)).toBe('Ahmad Contoh bin Priyo Contoh')
    expect(nasabName(get('b'), byId)).toBe('Siti Contoh binti Priyo Contoh')
  })

  it('returns the full name when the father is unknown', () => {
    expect(nasabName(get('root'), byId)).toBe('Priyo Contoh')
    expect(nasabName({ id: 'x', fullName: 'X', gender: 'L', fatherId: 'missing' }, byId)).toBe('X')
  })

  it('follows the paternal line only, with binti on the first link', () => {
    expect(nasabChain(get('a1'), byId)).toBe('Fatimah Contoh binti Ahmad Contoh bin Priyo Contoh')
    // Mother's line is not part of the nasab.
    expect(nasabChain(get('b1'), byId)).toBe('Hasan Luar bin Joko Luar')
  })

  it('respects maxDepth and stops on loops', () => {
    expect(nasabChain(get('a1'), byId, 1)).toBe('Fatimah Contoh binti Ahmad Contoh')
    const loop = new Map([
      ['x', { id: 'x', fullName: 'X', gender: 'L' as const, fatherId: 'y' }],
      ['y', { id: 'y', fullName: 'Y', gender: 'L' as const, fatherId: 'x' }],
    ])
    expect(nasabChain(loop.get('x')!, loop)).toBe('X bin Y')
  })

  it('formats display name and deceased prefix', () => {
    expect(displayName({ fullName: 'Ahmad', nickname: 'Mamad' })).toBe('Ahmad (Mamad)')
    expect(displayName({ fullName: 'Ahmad', nickname: null })).toBe('Ahmad')
    expect(deceasedPrefix({ gender: 'L', isDeceased: true })).toBe('Alm.')
    expect(deceasedPrefix({ gender: 'P', isDeceased: true })).toBe('Almh.')
    expect(deceasedPrefix({ gender: 'P', isDeceased: false })).toBe('')
  })
})
