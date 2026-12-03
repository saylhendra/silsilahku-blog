import type { Gender } from '../types/family'
import { buildDescendantTree, type TreeMarriage, type TreeNode, type TreePerson } from './tree'

export interface SummaryPerson extends TreePerson {
  isDeceased: boolean
}

export interface GenderCount {
  total: number
  male: number
  female: number
}

export interface CompositionRow {
  /** Generation relative to the root (root = 1). */
  generation: number
  /** Descendants (or the root) in this generation. */
  blood: GenderCount
  /** Spouses of the people in this generation who are not descendants themselves. */
  spouses: number
}

export interface FamilySummary<P extends SummaryPerson = SummaryPerson> {
  total: number
  deceased: GenderCount
  composition: CompositionRow[]
  /** Active persons that are neither in the tree nor a spouse of someone in it, sorted by name. */
  unlinked: P[]
}

const emptyCount = (): GenderCount => ({ total: 0, male: 0, female: 0 })

function add(count: GenderCount, gender: Gender) {
  count.total++
  if (gender === 'L') count.male++
  else count.female++
}

/**
 * Counts the family from its data: members per generation under the root,
 * the spouses who married in, and the deceased by gender.
 */
export function summarizeFamily<P extends SummaryPerson>(
  rootId: string | null,
  persons: P[],
  marriages: TreeMarriage[],
): FamilySummary<P> {
  const deceased = emptyCount()
  for (const p of persons) if (p.isDeceased) add(deceased, p.gender)

  const tree = rootId ? buildDescendantTree(rootId, persons, marriages) : null
  const generationOf = new Map<string, number>()
  const spouseGeneration = new Map<string, number>()

  const walk = (node: TreeNode<P>) => {
    if (node.isReference) return
    generationOf.set(node.person.id, node.generation)
    for (const u of node.unions) {
      if (u.spouse && !spouseGeneration.has(u.spouse.id)) spouseGeneration.set(u.spouse.id, node.generation)
      u.children.forEach(walk)
    }
  }
  if (tree) walk(tree)

  const rows = new Map<number, CompositionRow>()
  const row = (generation: number) => {
    let r = rows.get(generation)
    if (!r) {
      r = { generation, blood: emptyCount(), spouses: 0 }
      rows.set(generation, r)
    }
    return r
  }
  const byId = new Map(persons.map(p => [p.id, p]))
  for (const [id, generation] of generationOf) add(row(generation).blood, byId.get(id)!.gender)
  for (const [id, generation] of spouseGeneration) {
    // A spouse who is also a descendant (e.g. cousin marriage) is counted once, as blood.
    if (!generationOf.has(id)) row(generation).spouses++
  }

  const unlinked = persons
    .filter(p => !generationOf.has(p.id) && !spouseGeneration.has(p.id))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'))
  return {
    total: persons.length,
    deceased,
    composition: [...rows.values()].sort((a, b) => a.generation - b.generation),
    unlinked,
  }
}

const BLOOD_LABELS = ['Leluhur utama', 'Anak', 'Cucu', 'Buyut', 'Canggah', 'Wareng', 'Udeg-udeg', 'Gantung siwur']

/** Indonesian label for a generation: 1 = root, 2 = anak, 3 = cucu, ... */
export function generationLabel(generation: number): string {
  return BLOOD_LABELS[generation - 1] ?? `Generasi ke-${generation}`
}

/** Label for the spouses who married into a generation. */
export function spouseLabel(generation: number): string {
  if (generation === 1) return 'Pasangan leluhur utama'
  if (generation === 2) return 'Menantu (pasangan anak)'
  return `Pasangan ${generationLabel(generation).toLowerCase()}`
}
