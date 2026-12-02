import { describe, expect, it } from 'vitest'
import { ancestorIds, buildDescendantTree, compareSiblings, generationOf, siblingsOf } from '../shared/utils/tree'
import { marriages, p, persons } from './fixtures'

const byId = new Map(persons.map(x => [x.id, x]))

describe('buildDescendantTree', () => {
  it('returns null for an unknown root', () => {
    expect(buildDescendantTree('nope', persons, marriages)).toBeNull()
  })

  it('groups children per wife, including polygamous marriages, and an unknown-parent group', () => {
    const tree = buildDescendantTree('root', persons, marriages)!
    expect(tree.generation).toBe(1)
    const groups = tree.unions.map(u => [u.spouse?.id ?? null, u.children.map(c => c.person.id)])
    expect(groups).toEqual([
      ['w1', ['a', 'b']],
      ['w2', ['c']],
      [null, ['d']],
    ])
    // a, b, c, d + a1, a2 + b1
    expect(tree.descendantCount).toBe(7)
  })

  it('includes grandchildren through daughters and sorts by birth date when order is missing', () => {
    const tree = buildDescendantTree('root', persons, marriages)!
    const a = tree.unions[0]!.children[0]!
    expect(a.generation).toBe(2)
    expect(a.unions[0]!.children.map(c => c.person.id)).toEqual(['a2', 'a1'])
    const b = tree.unions[0]!.children[1]!
    expect(b.unions[0]!.spouse?.id).toBe('b-h')
    expect(b.unions[0]!.children[0]!.person.id).toBe('b1')
  })

  it('groups children by a recorded parent even without a marriage record', () => {
    const extra = [...persons, p('x', 'Anak Tanpa Nikah Tercatat', 'L', 'c', 'a-w')]
    const tree = buildDescendantTree('c', extra, marriages)!
    expect(tree.unions).toHaveLength(1)
    expect(tree.unions[0]!.spouse?.id).toBe('a-w')
    expect(tree.unions[0]!.marriageId).toBeNull()
  })

  it('shows a cousin-marriage child once and marks the second place as a reference', () => {
    // a2 (son of a) marries b1? use a girl: add cousin wife
    const cousinWife = p('b2', 'Aisyah Luar', 'P', 'b-h', 'b')
    const child = p('k', 'Cucu Sepupu', 'L', 'a2', 'b2')
    const extra = [...persons, cousinWife, child]
    const ms = [...marriages, { id: 'm5', husbandId: 'a2', wifeId: 'b2' }]
    const tree = buildDescendantTree('root', extra, ms)!
    const flat: { id: string, ref: boolean }[] = []
    const walk = (n: typeof tree) => {
      flat.push({ id: n.person.id, ref: n.isReference })
      n.unions.forEach(u => u.children.forEach(walk))
    }
    walk(tree)
    const kNodes = flat.filter(f => f.id === 'k')
    expect(kNodes).toHaveLength(2)
    expect(kNodes.filter(f => f.ref)).toHaveLength(1)
  })

  it('does not loop on cyclic data', () => {
    const cyc = [p('x', 'X', 'L', 'y'), p('y', 'Y', 'L', 'x')]
    const tree = buildDescendantTree('x', cyc, [])!
    expect(tree.unions[0]!.children[0]!.unions[0]!.children[0]!.isReference).toBe(true)
  })

  it('handles a child that records the parent in the other slot', () => {
    const odd = [p('m', 'Ibu', 'P'), p('f', 'Ayah', 'L'), p('c1', 'Anak', 'L', 'm', 'f')]
    const tree = buildDescendantTree('m', odd, [])!
    expect(tree.unions[0]!.spouse?.id).toBe('f')
  })

  it('stops at maxGenerations', () => {
    const tree = buildDescendantTree('root', persons, marriages, 1)!
    expect(tree.unions[0]!.children[0]!.isReference).toBe(true)
  })
})

describe('helpers', () => {
  it('sorts siblings by order, then date, then name', () => {
    const list = [p('1', 'B', 'L', null, null, null, null), p('2', 'A', 'L'), p('3', 'C', 'L', null, null, 1), p('4', 'D', 'L', null, null, null, '2000-01-01')]
    expect(list.sort(compareSiblings).map(x => x.id)).toEqual(['3', '4', '2', '1'])
  })

  it('lists ancestors nearest first', () => {
    expect(ancestorIds('a1', byId)).toEqual(['a', 'a-w', 'root', 'w1'])
    expect(ancestorIds('root', byId)).toEqual([])
  })

  it('computes generation relative to root through either parent', () => {
    expect(generationOf('root', 'root', byId)).toBe(1)
    expect(generationOf('a', 'root', byId)).toBe(2)
    expect(generationOf('b1', 'root', byId)).toBe(3)
    expect(generationOf('a-w', 'root', byId)).toBeNull()
  })

  it('splits full and half siblings', () => {
    const s = siblingsOf(byId.get('a')!, persons)
    expect(s.full.map(x => x.id)).toEqual(['b'])
    expect(s.half.map(x => x.id).sort()).toEqual(['c', 'd'])
  })
})
