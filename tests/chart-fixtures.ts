import { expect } from 'vitest'
import type { ChartNode } from '../shared/utils/chart'
import type { PublicPerson } from '../shared/types/family'
import { buildDescendantTree } from '../shared/utils/tree'
import { marriages, persons, type p } from './fixtures'

// Shared helpers for chart.test.ts and chart-for.test.ts. Dummy names only.
// Extra public fields are added locally; fixtures.ts stays untouched.
/** Builds a public person view from a fixture person, with optional extra public fields. */
export const publicOf = (x: ReturnType<typeof p>, extra: Partial<PublicPerson> = {}): PublicPerson => ({
  id: x.id,
  fullName: x.fullName,
  nickname: null,
  gender: x.gender,
  fatherId: x.fatherId,
  motherId: x.motherId,
  birthOrder: x.birthOrder,
  isDeceased: false,
  hasPhoto: false,
  photoVersion: null,
  ageYears: null,
  ...extra,
})

/** Extra public fields per fixture person id (deceased flags, ages, photos, nickname). */
export const extras: Record<string, Partial<PublicPerson>> = {
  root: { isDeceased: true, ageYears: 70, hasPhoto: true, photoVersion: 'v-root', nickname: 'Mbah Contoh' },
  w1: { isDeceased: true, ageYears: 0 },
  a: { ageYears: 40, hasPhoto: true, photoVersion: 'v-a' },
  b: { ageYears: 0 },
  c: { isDeceased: true, ageYears: 12 },
}

/** Public views of all base fixture persons, with the extras applied. */
export const publicPersons = persons.map(x => publicOf(x, extras[x.id]))
/** The public views indexed by person id. */
export const publicById = new Map(publicPersons.map(x => [x.id, x]))
/** Builds the descendant tree of the base fixtures (root `root`) from the public views. */
export const publicTree = () => buildDescendantTree<PublicPerson>('root', publicPersons, marriages)

/** Flatten all nodes of a chart (depth-first). */
export const flatten = (n: ChartNode): ChartNode[] => [n, ...n.unions.flatMap(u => u.children.flatMap(flatten))]
/** Finds a node by person id; fails as an assertion (not a TypeError) when it is missing. */
export const find = (root: ChartNode, id: string): ChartNode => {
  const node = flatten(root).find(n => n.card.id === id)
  expect(node, `node ${id} should exist on the chart`).toBeDefined()
  return node as ChartNode
}
