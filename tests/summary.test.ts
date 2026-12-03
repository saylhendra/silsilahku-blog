import { describe, expect, it } from 'vitest'
import { canAddParentTo, generationLabel, spouseLabel, summarizeFamily } from '../shared/utils/summary'
import { marriages, p, persons } from './fixtures'

describe('summarizeFamily', () => {
  it('counts blood members and in-laws per generation from the data', () => {
    const s = summarizeFamily('root', persons, marriages)
    expect(s.total).toBe(12)
    expect(s.composition).toEqual([
      { generation: 1, blood: { total: 1, male: 1, female: 0 }, spouses: 2 },
      { generation: 2, blood: { total: 4, male: 2, female: 2 }, spouses: 2 },
      { generation: 3, blood: { total: 3, male: 2, female: 1 }, spouses: 0 },
    ])
    expect(s.unlinked).toEqual([])
  })

  it('counts the deceased by gender', () => {
    const data = persons.map(x => (['a', 'w1', 'b'].includes(x.id) ? { ...x, isDeceased: true } : x))
    expect(summarizeFamily('root', data, marriages).deceased).toEqual({ total: 3, male: 1, female: 2 })
  })

  it('reports people outside the tree as unlinked', () => {
    const data = [...persons, p('z', 'Zaki Lepas', 'L'), p('y', 'Ayu Lepas', 'P')]
    expect(summarizeFamily('root', data, marriages).unlinked.map(x => x.id)).toEqual(['y', 'z'])
  })

  it('counts a descendant who marries a descendant once, as blood', () => {
    const data = [...persons, p('c-w', 'Lina Contoh', 'P', 'a', 'a-w')]
    const s = summarizeFamily('root', data, [...marriages, { id: 'm5', husbandId: 'c', wifeId: 'c-w' }])
    expect(s.composition[1]!.spouses).toBe(2)
    expect(s.composition[2]!.blood.total).toBe(4)
    expect(s.unlinked).toEqual([])
  })

  it('lists the parents of a spouse who married in, not as unlinked', () => {
    // a-w (Rina Luar) married into the family; her parents are outside the tree.
    const data = [
      ...persons.map(x => (x.id === 'a-w' ? { ...x, fatherId: 'aw-f', motherId: 'aw-m' } : x)),
      p('aw-f', 'Bambang Luar', 'L'),
      p('aw-m', 'Yanti Luar', 'P'),
      p('aw-f2', 'Tuti Luar', 'P'), // second wife of aw-f: two levels out, stays unlinked
    ]
    const s = summarizeFamily('root', data, [...marriages, { id: 'm6', husbandId: 'aw-f', wifeId: 'aw-m' }, { id: 'm7', husbandId: 'aw-f', wifeId: 'aw-f2' }])
    expect(s.spouseParents.map(x => [x.person.id, x.of.map(o => o.id)])).toEqual([['aw-f', ['a-w']], ['aw-m', ['a-w']]])
    expect(s.unlinked.map(x => x.id)).toEqual(['aw-f2'])
    expect(s.composition[1]!.spouses).toBe(2)
  })

  it('does not list a spouse parent who is already a spouse in the tree', () => {
    // a-w (Rina Luar) is recorded as the daughter of w2, who is herself a spouse of the root.
    const data = persons.map(x => (x.id === 'a-w' ? { ...x, motherId: 'w2' } : x))
    const s = summarizeFamily('root', data, marriages)
    expect(s.spouseParents).toEqual([])
    expect(s.unlinked).toEqual([])
  })

  it('without a root, everyone is unlinked', () => {
    const s = summarizeFamily(null, persons, marriages)
    expect(s.composition).toEqual([])
    expect(s.unlinked).toHaveLength(12)
  })
})

describe('labels', () => {
  it('names generations and their spouses', () => {
    expect(generationLabel(2)).toBe('Anak')
    expect(generationLabel(4)).toBe('Buyut')
    expect(generationLabel(12)).toBe('Generasi ke-12')
    expect(spouseLabel(2)).toBe('Menantu (pasangan anak)')
    expect(spouseLabel(3)).toBe('Pasangan cucu')
  })
})

describe('canAddParentTo', () => {
  const byId = new Map(persons.map(x => [x.id, x]))
  const withInLaw = new Map([...byId, ['aw-f', p('aw-f', 'Bambang Luar', 'L')]])

  it('allows descendants and spouses of tree members', () => {
    expect(canAddParentTo('a', 'root', byId, marriages)).toBe(true)
    expect(canAddParentTo('a-w', 'root', byId, marriages)).toBe(true)
    expect(canAddParentTo('w1', 'root', byId, marriages)).toBe(true)
  })

  it('stops at the root, parents of spouses, unknown persons and a missing root', () => {
    expect(canAddParentTo('root', 'root', byId, marriages)).toBe(false)
    expect(canAddParentTo('aw-f', 'root', withInLaw, marriages)).toBe(false)
    expect(canAddParentTo('nope', 'root', byId, marriages)).toBe(false)
    expect(canAddParentTo('a', null, byId, marriages)).toBe(false)
  })
})
