import { describe, expect, it } from 'vitest'
import { buildChart, buildChartFor, toPublicPerson } from '../shared/utils/chart'
import type { PrivatePerson, PublicPerson } from '../shared/types/family'
import { buildDescendantTree } from '../shared/utils/tree'
import { publicOf } from './chart-fixtures'
import { p } from './fixtures'

describe('buildChartFor parity between visitors and members (F1, D5)', () => {
  // Siblings without birth order: name order (Amir, Zaid) differs from birth date order (Zaid, Amir).
  const base = [
    p('r', 'Raden Contoh', 'L'),
    p('rw', 'Ratna Contoh', 'P'),
    p('x1', 'Zaid Contoh', 'L', 'r', 'rw', null, '2000-01-01'),
    p('x2', 'Amir Contoh', 'L', 'r', 'rw', null, '2005-01-01'),
  ]
  const ms = [{ id: 'mm', husbandId: 'r', wifeId: 'rw' }]
  const publicViews = base.map(x => publicOf(x))
  const privateViews: PrivatePerson[] = base.map(x => ({
    ...publicOf(x),
    birthDate: x.birthDate ?? '1970-03-04',
    birthPlace: 'Kota Rahasia Contoh',
    deathDate: null,
    deathPlace: null,
    bio: 'Catatan Rahasia Contoh',
    updatedAt: '2024-06-01T00:00:00.000Z',
  }))
  const privateMarriages = ms.map(m => ({ ...m, marriedOn: '1995-05-05', status: 'MARRIED-SECRET' }))

  it('gives identical output for public and private inputs, in name order', () => {
    const fromPublic = buildChartFor('r', publicViews, ms)!
    const fromPrivate = buildChartFor('r', privateViews, privateMarriages)!
    expect(fromPrivate).toEqual(fromPublic)
    expect(fromPublic.unions[0]!.children.map(c => c.card.id)).toEqual(['x2', 'x1'])
  })

  it('shows that buildChart alone would differ (why pages use buildChartFor)', () => {
    const byId = new Map<string, PublicPerson>(privateViews.map(x => [x.id, x]))
    const raw = buildChart(buildDescendantTree<PublicPerson>('r', privateViews, ms), byId)!
    expect(raw.unions[0]!.children.map(c => c.card.id)).toEqual(['x1', 'x2'])
  })

  it('never touches private person or marriage fields', () => {
    const json = JSON.stringify(buildChartFor('r', privateViews, privateMarriages))
    for (const secret of ['marriedOn', 'status', 'MARRIED-SECRET', '1995-05-05', 'birthDate', 'Kota Rahasia Contoh', 'Catatan Rahasia Contoh', '2024-06-01']) {
      expect(json).not.toContain(secret)
    }
  })

  it('returns null for a null or unknown root', () => {
    expect(buildChartFor(null, publicViews, ms)).toBeNull()
    expect(buildChartFor('ghost', publicViews, ms)).toBeNull()
  })

  it('leaves the inputs unchanged', () => {
    const before = JSON.stringify(privateViews)
    buildChartFor('r', privateViews, privateMarriages)
    expect(JSON.stringify(privateViews)).toBe(before)
  })
})

describe('toPublicPerson', () => {
  it('copies named public fields and defaults missing ones', () => {
    const bare = { id: 'z', fullName: 'Zaki Contoh', gender: 'L' } as unknown as PublicPerson
    expect(toPublicPerson(bare)).toEqual({
      id: 'z', fullName: 'Zaki Contoh', nickname: null, gender: 'L', fatherId: null, motherId: null,
      birthOrder: null, isDeceased: false, hasPhoto: false, photoVersion: null, ageYears: null,
    })
  })

  it('does not pass private keys through', () => {
    const priv = { ...publicOf(p('q', 'Qori Contoh', 'P')), birthDate: '1990-01-01', updatedAt: 'x' } as PublicPerson
    expect(Object.keys(toPublicPerson(priv))).not.toContain('birthDate')
    expect(Object.keys(toPublicPerson(priv))).not.toContain('updatedAt')
  })

  it('treats non-true flags as false', () => {
    const odd = { ...publicOf(p('q', 'Qori Contoh', 'P')), isDeceased: 'yes', hasPhoto: 1 } as unknown as PublicPerson
    expect(toPublicPerson(odd)).toMatchObject({ isDeceased: false, hasPhoto: false })
  })
})
