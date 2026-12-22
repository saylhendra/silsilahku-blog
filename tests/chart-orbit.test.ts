import { describe, expect, it } from 'vitest'
import type { ChartNode } from '../shared/utils/chart'
import { buildChart } from '../shared/utils/chart'
import { layoutOrbit, orbitNeighbor, orbitRelated, orbitTour, type OrbitLayout } from '../shared/utils/chart-orbit'
import { publicById, publicTree } from './chart-fixtures'

/** Layout of the base fixture family. */
const family = () => layoutOrbit(buildChart(publicTree(), publicById))
/** Index of a person id in a layout. */
const at = (layout: OrbitLayout, id: string) => layout.people.findIndex(p => p.card.id === id)
/** Person ids for a list of indexes, sorted. */
const ids = (layout: OrbitLayout, indexes: Iterable<number>) => [...indexes].map(i => layout.people[i]!.card.id).sort()

/** A synthetic chart node; every person gets one spouse. */
function synthetic(id: string, generation: number, children: ChartNode[]): ChartNode {
  /** A dummy card. */
  const card = (cardId: string) => ({
    id: cardId, fullName: `Contoh ${cardId}`, nickname: null, gender: 'L' as const, deceasedMarker: '' as const,
    nasab: null, ageText: null, generation, birthOrder: null, hasPhoto: false, photoVersion: null,
  })
  return { card: card(id), isReference: false, descendantCount: 0, unions: [{ spouse: card(`${id}-s`), children }] }
}

/** Smallest distance between two people on the same ring. */
function closest(layout: OrbitLayout): number {
  let min = Infinity
  for (const a of layout.people) {
    for (const b of layout.people) {
      if (a.index < b.index && a.level === b.level) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z))
    }
  }
  return min
}

describe('layoutOrbit', () => {
  it('is empty without a root', () => {
    expect(layoutOrbit(null)).toEqual({ people: [], links: [], rings: [] })
  })

  it('puts a lone root on the centre axis', () => {
    const node = { ...synthetic('x', 1, []), unions: [] }
    expect(layoutOrbit(node).people[0]).toMatchObject({ x: 0, z: 0, level: 0 })
  })

  it('places every generation on a wider and lower ring', () => {
    const { rings, people } = family()
    expect(rings.map(r => r.generation)).toEqual([1, 2, 3])
    expect(rings[1]!.radius).toBeGreaterThan(rings[0]!.radius)
    expect(rings[2]!.radius).toBeGreaterThan(rings[1]!.radius)
    expect(rings[2]!.y).toBeLessThan(rings[1]!.y)
    for (const p of people) expect(Math.hypot(p.x, p.z)).toBeCloseTo(rings[p.level]!.radius)
  })

  it('links children to both parents, or to the known parent only', () => {
    const layout = family()
    expect(ids(layout, layout.people[at(layout, 'a')]!.parents)).toEqual(['root', 'w1'])
    expect(ids(layout, layout.people[at(layout, 'd')]!.parents)).toEqual(['root'])
    expect(ids(layout, layout.people[at(layout, 'w2')]!.children)).toEqual(['c'])
  })

  it('keeps people apart in crowded and lopsided families', () => {
    const leaves = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => synthetic(`${prefix}${i}`, 3, []))
    const crowded = synthetic('r', 1, [synthetic('a', 2, leaves('a', 30)), synthetic('b', 2, []), synthetic('c', 2, leaves('c', 3))])
    expect(closest(layoutOrbit(crowded))).toBeGreaterThan(100)
    expect(closest(family())).toBeGreaterThan(100)
  })
})

describe('orbitTour', () => {
  it('visits everyone once, starting at the root', () => {
    const layout = family()
    const visited = orbitTour(layout.people).map(i => layout.people[i]!.card.id)
    expect(visited[0]).toBe('root')
    expect(new Set(visited).size).toBe(visited.length)
    expect(new Set(visited)).toEqual(new Set(layout.people.map(p => p.card.id)))
  })

  it('uses the full entry of someone who also appears as a spouse or reference', () => {
    const cousin = synthetic('b', 2, [])
    const other = synthetic('a', 2, [])
    other.unions[0]!.spouse = { ...cousin.card }
    const reference: ChartNode = { ...synthetic('a', 2, []), isReference: true, unions: [] }
    const layout = layoutOrbit(synthetic('r', 1, [other, cousin, reference]))
    const tour = orbitTour(layout.people).map(i => layout.people[i]!)
    expect(tour.filter(p => p.card.id === 'b')).toMatchObject([{ isSpouse: false }])
    expect(tour.filter(p => p.card.id === 'a')).toMatchObject([{ isReference: false }])
  })
})

describe('orbitRelated', () => {
  it('holds close relatives and the line up to the root', () => {
    const layout = family()
    expect(ids(layout, orbitRelated(layout.people, at(layout, 'a1')))).toEqual(['a', 'a-w', 'a1', 'root', 'w1'])
  })

  it('follows the partner upward for someone who married in', () => {
    const layout = family()
    expect(ids(layout, orbitRelated(layout.people, at(layout, 'a-w')))).toEqual(['a', 'a-w', 'a1', 'a2', 'root', 'w1'])
  })

  it('is empty for an unknown index', () => {
    expect(orbitRelated(family().people, 999).size).toBe(0)
  })
})

describe('orbitNeighbor', () => {
  const layout = family()
  /** Id reached from a person with one arrow key. */
  const go = (id: string, direction: Parameters<typeof orbitNeighbor>[2]) =>
    layout.people[orbitNeighbor(layout.people, at(layout, id), direction)]!.card.id

  it('goes up to a parent and down to the first child', () => {
    expect(go('a1', 'up')).toBe('a')
    expect(go('a-w', 'up')).toBe('root')
    expect(go('root', 'down')).toBe('a')
  })

  it('stays when there is no parent or child', () => {
    expect(go('root', 'up')).toBe('root')
    expect(go('a1', 'down')).toBe('a1')
    expect(orbitNeighbor(layout.people, 999, 'up')).toBe(999)
  })

  it('goes around the whole ring and back', () => {
    const size = layout.people.filter(p => p.level === 1).length
    let id = 'a'
    const seen = new Set<string>()
    for (let i = 0; i < size; i++) {
      id = go(id, 'right')
      seen.add(id)
    }
    expect(id).toBe('a')
    expect(seen.size).toBe(size)
    expect(go(go('a', 'right'), 'left')).toBe('a')
  })
})
