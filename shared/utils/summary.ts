import type { Gender } from '../types/family'
import { buildDescendantTree, generationOf as generationFromRoot, type TreeMarriage, type TreeNode, type TreePerson } from './tree'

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

/** A parent of a spouse who married in (besan or mertua): outside the tree, one level only. */
export interface SpouseParent<P extends SummaryPerson = SummaryPerson> {
  person: P
  /** The spouses in the family whose father or mother this person is, sorted by name. */
  of: P[]
}

export interface FamilySummary<P extends SummaryPerson = SummaryPerson> {
  total: number
  deceased: GenderCount
  composition: CompositionRow[]
  /** Parents of the spouses who married in, sorted by name. */
  spouseParents: SpouseParent<P>[]
  /** Active persons that are not in the tree, not a spouse and not a spouse's parent, sorted by name. */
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

  const spouseParents = parentsOfSpouses(byId, generationOf, spouseGeneration)
  const unlinked = persons
    .filter(p => !generationOf.has(p.id) && !spouseGeneration.has(p.id) && !spouseParents.some(x => x.person.id === p.id))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'))
  return {
    total: persons.length,
    deceased,
    composition: [...rows.values()].sort((a, b) => a.generation - b.generation),
    spouseParents,
    unlinked,
  }
}

/** Collects the recorded parents of non-descendant spouses who are not in the tree themselves. */
function parentsOfSpouses<P extends SummaryPerson>(
  byId: ReadonlyMap<string, P>,
  generationOf: ReadonlyMap<string, number>,
  spouseGeneration: ReadonlyMap<string, number>,
): SpouseParent<P>[] {
  const out = new Map<string, SpouseParent<P>>()
  for (const spouseId of spouseGeneration.keys()) {
    if (generationOf.has(spouseId)) continue
    const spouse = byId.get(spouseId)!
    for (const parentId of [spouse.fatherId, spouse.motherId]) {
      const parent = parentId ? byId.get(parentId) : undefined
      if (!parent || generationOf.has(parent.id) || spouseGeneration.has(parent.id)) continue
      const entry = out.get(parent.id) ?? { person: parent, of: [] }
      entry.of.push(spouse)
      out.set(parent.id, entry)
    }
  }
  const byName = (a: P, b: P) => a.fullName.localeCompare(b.fullName, 'id')
  return [...out.values()]
    .map(e => ({ ...e, of: e.of.sort(byName) }))
    .sort((a, b) => byName(a.person, b.person))
}

/**
 * True when members may add a missing father or mother from the person page:
 * a descendant (not the root) or a spouse of the root or of a descendant.
 * Parents of spouses get no shortcut, so the archive grows one level outside the tree only.
 * @param personId The person whose parent slot is empty.
 * @param rootId The family root, or null when none is set.
 * @param byId All active persons by id.
 * @param marriages All marriages of the family.
 */
export function canAddParentTo(
  personId: string,
  rootId: string | null,
  byId: ReadonlyMap<string, TreePerson>,
  marriages: TreeMarriage[],
): boolean {
  if (!rootId || personId === rootId || !byId.has(personId)) return false
  const inTree = (id: string) => byId.has(id) && generationFromRoot(id, rootId, byId) !== null
  if (inTree(personId)) return true
  return marriages.some((m) => {
    const other = m.husbandId === personId ? m.wifeId : m.wifeId === personId ? m.husbandId : null
    return other !== null && inTree(other)
  })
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
