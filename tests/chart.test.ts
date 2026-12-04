import { describe, expect, it } from 'vitest'
import { buildChart, chartStats } from '../shared/utils/chart'
import type { PrivatePerson, PublicPerson } from '../shared/types/family'
import { buildDescendantTree, type TreeNode } from '../shared/utils/tree'
import { extras, find, flatten, publicById, publicOf, publicPersons, publicTree } from './chart-fixtures'
import { marriages, p, persons } from './fixtures'

describe('buildChart structure (AC1)', () => {
  it('returns null for a null tree', () => {
    expect(buildChart(null, publicById)).toBeNull()
  })

  it('keeps root, unions per wife, child order and the unknown-mother union', () => {
    const chart = buildChart(publicTree(), publicById)!
    expect(chart.card.id).toBe('root')
    expect(chart.card.generation).toBe(1)
    expect(chart.isReference).toBe(false)
    expect(chart.descendantCount).toBe(7)
    expect(chart.unions.map(u => [u.spouse?.id ?? null, u.children.map(c => c.card.id)])).toEqual([
      ['w1', ['a', 'b']],
      ['w2', ['c']],
      [null, ['d']],
    ])
    // public views carry no birth dates, so siblings without birth order sort by name
    expect(find(chart, 'a').unions[0]!.children.map(c => c.card.id)).toEqual(['a1', 'a2'])
  })

  it('gives a spouse the generation of the person they are married to', () => {
    const chart = buildChart(publicTree(), publicById)!
    expect(chart.unions[0]!.spouse!.generation).toBe(1)
    expect(find(chart, 'a').unions[0]!.spouse).toMatchObject({ id: 'a-w', generation: 2 })
    expect(find(chart, 'b').unions[0]!.spouse).toMatchObject({ id: 'b-h', generation: 2 })
  })

  it('copies photo, nickname and gender fields', () => {
    const chart = buildChart(publicTree(), publicById)!
    expect(chart.card).toMatchObject({ nickname: 'Mbah Contoh', hasPhoto: true, photoVersion: 'v-root', gender: 'L' })
    expect(find(chart, 'b').card).toMatchObject({ nickname: null, hasPhoto: false, photoVersion: null })
  })

  it('keeps a spouse without children and drops an empty union', () => {
    const tree = publicTree()!
    const childless: TreeNode<PublicPerson> = {
      person: publicById.get('c')!,
      generation: 2,
      isReference: false,
      descendantCount: 0,
      unions: [
        { spouse: publicById.get('a-w')!, marriageId: null, children: [] },
        { spouse: null, marriageId: null, children: [] },
      ],
    }
    const chart = buildChart({ ...tree, unions: [{ spouse: null, marriageId: null, children: [childless] }] }, publicById)!
    const node = chart.unions[0]!.children[0]!
    expect(node.unions).toHaveLength(1)
    expect(node.unions[0]).toMatchObject({ spouse: { id: 'a-w', generation: 2 }, children: [] })
  })

  it('tolerates input missing optional public fields', () => {
    const bare = { id: 'z', fullName: 'Zaki Contoh', gender: 'L', fatherId: null, motherId: null } as unknown as PublicPerson
    const chart = buildChart({ person: bare, generation: 1, isReference: false, unions: [], descendantCount: 0 }, new Map())!
    expect(chart.card).toEqual({
      id: 'z', fullName: 'Zaki Contoh', nickname: null, gender: 'L', deceasedMarker: '', nasab: null,
      ageText: null, generation: 1, birthOrder: null, hasPhoto: false, photoVersion: null,
    })
  })
})

describe('nasab (AC2)', () => {
  const chart = buildChart(publicTree(), publicById)!

  it('uses bin for a son and binti for a daughter, one link only', () => {
    expect(find(chart, 'a').card.nasab).toBe('bin Priyo Contoh')
    expect(find(chart, 'b').card.nasab).toBe('binti Priyo Contoh')
    expect(find(chart, 'a1').card.nasab).toBe('binti Ahmad Contoh')
  })

  it('is null without a recorded father', () => {
    expect(chart.card.nasab).toBeNull()
    expect(chart.unions[0]!.spouse!.nasab).toBeNull()
  })

  it('is null when the father id is not in the map', () => {
    const orphan = publicOf(p('o', 'Orang Contoh', 'L', 'ghost'))
    const tree: TreeNode<PublicPerson> = { person: orphan, generation: 1, isReference: false, unions: [], descendantCount: 0 }
    expect(buildChart(tree, new Map([[orphan.id, orphan]]))!.card.nasab).toBeNull()
  })
})

describe('deceased marker and age text (AC3)', () => {
  const chart = buildChart(publicTree(), publicById)!

  it('marks Alm., Almh. and nothing for the living', () => {
    expect(chart.card.deceasedMarker).toBe('Alm.')
    expect(chart.unions[0]!.spouse!.deceasedMarker).toBe('Almh.')
    expect(find(chart, 'a').card.deceasedMarker).toBe('')
  })

  it('builds all four age texts and null from ageYears', () => {
    expect(find(chart, 'a').card.ageText).toBe('Usia 40 tahun')
    expect(find(chart, 'b').card.ageText).toBe('Usia kurang dari 1 tahun')
    expect(chart.card.ageText).toBe('Wafat pada usia 70 tahun')
    expect(chart.unions[0]!.spouse!.ageText).toBe('Wafat pada usia kurang dari 1 tahun')
    expect(find(chart, 'd').card.ageText).toBeNull()
  })
})

describe('ageYears validation (F2)', () => {
  /** Chart age text of a lone person whose `ageYears` is set to a raw (maybe bad) value. */
  const ageTextFor = (value: unknown) => {
    const person = publicOf(p('v', 'Vina Contoh', 'P'), { ageYears: value as number | null })
    const tree: TreeNode<PublicPerson> = { person, generation: 1, isReference: false, unions: [], descendantCount: 0 }
    return buildChart(tree, new Map([[person.id, person]]))!.card.ageText
  }

  it('drops NaN, negative, fractional and string ages', () => {
    for (const bad of [Number.NaN, -3, 40.7, '40']) expect(ageTextFor(bad)).toBeNull()
  })

  it('keeps zero and positive integers', () => {
    expect(ageTextFor(0)).toBe('Usia kurang dari 1 tahun')
    expect(ageTextFor(40)).toBe('Usia 40 tahun')
  })
})

describe('birthOrder on the card (F3)', () => {
  /** Birth order shown on the card for a lone person with a raw (maybe bad) `birthOrder`. */
  const orderFor = (value: unknown) => {
    const person = publicOf(p('v', 'Vina Contoh', 'P'), { birthOrder: value as number | null })
    const tree: TreeNode<PublicPerson> = { person, generation: 1, isReference: false, unions: [], descendantCount: 0 }
    return buildChart(tree, new Map([[person.id, person]]))!.card.birthOrder
  }

  it('copies birth order from the public view', () => {
    const chart = buildChart(publicTree(), publicById)!
    expect(find(chart, 'a').card.birthOrder).toBe(1)
    expect(find(chart, 'b').card.birthOrder).toBe(2)
    expect(find(chart, 'd').card.birthOrder).toBeNull()
  })

  it('keeps only a positive integer', () => {
    expect(orderFor(3)).toBe(3)
    for (const bad of [0, -1, 1.5, Number.NaN, '2', null, undefined]) expect(orderFor(bad)).toBeNull()
  })
})

describe('privacy (AC4)', () => {
  const privateKeys = ['birthDate', 'birthPlace', 'deathDate', 'deathPlace', 'bio', 'updatedAt']
  const privateValues = ['1970-03-04', 'Kota Rahasia Contoh', '2020-02-02', 'Makam Rahasia Contoh', 'Catatan Rahasia Contoh', '2024-06-01T00:00:00.000Z']
  const privatePersons: PrivatePerson[] = persons.map(x => ({
    ...publicOf(x, extras[x.id]),
    birthDate: privateValues[0]!,
    birthPlace: privateValues[1]!,
    deathDate: privateValues[2]!,
    deathPlace: privateValues[3]!,
    bio: privateValues[4]!,
    updatedAt: privateValues[5]!,
  }))

  it('never carries members-only keys or values, even from private views', () => {
    const byId = new Map<string, PublicPerson>(privatePersons.map(x => [x.id, x]))
    const tree = buildDescendantTree<PublicPerson>('root', privatePersons, marriages)
    const json = JSON.stringify(buildChart(tree, byId))
    expect(json).toContain('Priyo Contoh')
    for (const key of privateKeys) expect(json).not.toContain(key)
    for (const value of privateValues) expect(json).not.toContain(value)
  })

  it('does not fall back to dates when ageYears is null', () => {
    const priv: PrivatePerson = {
      ...publicOf(p('q', 'Qori Contoh', 'P')), ageYears: null,
      birthDate: '1990-01-01', birthPlace: null, deathDate: null, deathPlace: null, bio: null, updatedAt: '2024-06-01T00:00:00.000Z',
    }
    const tree: TreeNode<PublicPerson> = { person: priv, generation: 1, isReference: false, unions: [], descendantCount: 0 }
    expect(buildChart(tree, new Map([[priv.id, priv]]))!.card.ageText).toBeNull()
  })
})

describe('reference nodes and chartStats (AC5)', () => {
  /** Chart with a cousin marriage, so person `k` appears twice (once as a reference). */
  const cousinChart = () => {
    const cousinWife = publicOf(p('b2', 'Aisyah Luar', 'P', 'b-h', 'b'))
    const child = publicOf(p('k', 'Cucu Sepupu', 'L', 'a2', 'b2'))
    const all = [...publicPersons, cousinWife, child]
    const ms = [...marriages, { id: 'm5', husbandId: 'a2', wifeId: 'b2' }]
    const tree = buildDescendantTree<PublicPerson>('root', all, ms)
    return buildChart(tree, new Map(all.map(x => [x.id, x])))!
  }

  it('keeps a repeated person as a reference without unions', () => {
    const ks = flatten(cousinChart()).filter(n => n.card.id === 'k')
    expect(ks).toHaveLength(2)
    const ref = ks.find(n => n.isReference)!
    expect(ref.unions).toEqual([])
    expect(ks.filter(n => !n.isReference)).toHaveLength(1)
  })

  it('counts a reference once and spouses with their own ids', () => {
    // root, w1, w2, a, b, c, d, a-w, a1, a2, b-h, b1, b2 (spouse of a2 and child of b), k
    expect(chartStats(cousinChart())).toEqual({ people: 14, generations: 4 })
  })

  it('counts people and generations for the base fixtures', () => {
    // root, w1, w2, a, b, c, d, a-w, a1, a2, b-h, b1
    expect(chartStats(buildChart(publicTree(), publicById))).toEqual({ people: 12, generations: 3 })
  })

  it('returns zeros for a null chart', () => {
    expect(chartStats(null)).toEqual({ people: 0, generations: 0 })
  })
})
