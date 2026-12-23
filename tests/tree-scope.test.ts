import { describe, expect, it } from 'vitest'
import type { FamilyTreeRef } from '../shared/types/family'
import { accessChange, countUnreached, idsOfTrees, otherTreesOf, peopleOfTree } from '../shared/utils/tree-scope'
import { marriages, p, persons } from './fixtures'

// b-h (Joko) married into the main tree; his own family starts at his grandfather `g`.
const all = [
  ...persons.filter(x => x.id !== 'b-h'),
  p('b-h', 'Joko Luar', 'L', 'f', 'f-w'),
  p('f', 'Karto Luar', 'L', 'g'),
  p('f-w', 'Tini Luar', 'P'),
  p('g', 'Wiryo Luar', 'L'),
  p('u', 'Slamet Luar', 'L', 'g'),
  p('x', 'Tanpa Hubungan', 'L'),
]
const links = [...marriages, { id: 'm5', husbandId: 'f', wifeId: 'f-w' }]
const main: FamilyTreeRef = { slug: 'utama', name: 'Utama', rootPersonId: 'root', isMain: true }
const father: FamilyTreeRef = { slug: 'ayah', name: 'Ayah', rootPersonId: 'g', isMain: false }
const ids = (slug: string, trees: FamilyTreeRef[]) => peopleOfTree(slug, trees, all, links).map(x => x.id).sort()

describe('peopleOfTree', () => {
  it('returns everyone for a single or unknown tree', () => {
    expect(peopleOfTree('utama', [main], all, links)).toBe(all)
    expect(peopleOfTree('lain', [main, father], all, links)).toBe(all)
  })

  it('shows only the descendants, spouses and parents-in-law of the other root', () => {
    // b is Joko's wife, root and w1 are her parents, b1 is their child.
    expect(ids('ayah', [main, father])).toEqual(['b', 'b-h', 'b1', 'f', 'f-w', 'g', 'root', 'u', 'w1'])
  })

  it('leaves the other family out of the main tree but keeps people no tree reaches', () => {
    const shown = ids('utama', [main, father])
    expect(shown).toContain('x')
    expect(shown).toContain('f') // parent of a spouse, one level out
    expect(shown).not.toContain('g')
    expect(shown).not.toContain('u')
    expect(shown).toHaveLength(all.length - 2)
  })

  it('is empty for a shared tree without a root', () => {
    expect(ids('ayah', [main, { ...father, rootPersonId: null }])).toEqual([])
  })
})

describe('otherTreesOf', () => {
  it('lists the other trees that show a person', () => {
    const of = (id: string, slug: string) => otherTreesOf(id, slug, [main, father], all, links).map(t => t.slug)
    expect(of('b-h', 'utama')).toEqual(['ayah'])
    expect(of('b-h', 'ayah')).toEqual(['utama'])
    expect(of('a1', 'utama')).toEqual([])
    expect(of('u', 'ayah')).toEqual([])
  })
})

describe('idsOfTrees', () => {
  it('joins the people of the given trees and is empty without any', () => {
    const own = (slugs: string[]) => idsOfTrees(slugs, [main, father], all, links)
    expect(own([]).size).toBe(0)
    expect([...own(['ayah'])].sort()).toEqual(ids('ayah', [main, father]))
    expect(own(['ayah', 'utama']).size).toBe(all.length)
  })
})

describe('accessChange', () => {
  const set = (...x: string[]) => new Set(x)
  const before = { all: set('a', 'b', 'c'), own: set('a', 'b') }

  it('allows edits that keep access the same and new people inside it', () => {
    expect(accessChange(before, before)).toBe('ok')
    expect(accessChange(before, { all: set('a', 'b', 'c', 'n'), own: set('a', 'b', 'n') })).toBe('ok')
  })

  it('reports a new person outside, and existing people moved in or out', () => {
    expect(accessChange(before, { all: set('a', 'b', 'c', 'n'), own: set('a', 'b') })).toBe('created-outside')
    expect(accessChange(before, { all: before.all, own: set('a', 'b', 'c') })).toBe('moved')
    expect(accessChange(before, { all: before.all, own: set('a') })).toBe('moved')
  })

  it('catches pulling in a whole family by giving its root a new father', () => {
    const relinked = all.map(x => (x.id === 'root' ? { ...x, fatherId: 'g' } : x))
    const everyone = set(...all.map(x => x.id))
    const own = (people: typeof all) => idsOfTrees(['ayah'], [main, father], people, links)
    expect(accessChange({ all: everyone, own: own(all) }, { all: everyone, own: own(relinked) })).toBe('moved')
  })
})

describe('countUnreached', () => {
  it('counts people that no tree reaches', () => {
    expect(countUnreached([main, father], all, links)).toBe(1) // x
    expect(countUnreached([main], all, links)).toBe(3) // x, g and u
    expect(countUnreached([main, father], all.filter(p => p.id !== 'x'), links)).toBe(0)
  })
})
