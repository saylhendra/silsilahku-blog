import type { Gender, PublicPerson } from '../types/family'
import { ageLabel } from './age'
import { deceasedPrefix, nasabWord } from './nasab'
import { buildDescendantTree, type TreeMarriage, type TreeNode } from './tree'

/** One person card on the genealogy chart. Carries public fields only (D3, D4). */
export interface ChartCard {
  id: string
  fullName: string
  nickname: string | null
  gender: Gender
  /** "Alm." (deceased man), "Almh." (deceased woman) or '' (alive). */
  deceasedMarker: '' | 'Alm.' | 'Almh.'
  /** "bin <father>" or "binti <father>" (one link only); null when the father is unknown. */
  nasab: string | null
  /** Indonesian age text built from `ageYears` only; null when unknown. */
  ageText: string | null
  generation: number
  /** Position among siblings ("Anak ke-N"); only a positive integer is kept, else null. */
  birthOrder: number | null
  hasPhoto: boolean
  photoVersion: string | null
}

/** A spouse (or unknown other parent) together with the children from that union. */
export interface ChartUnion {
  spouse: ChartCard | null
  children: ChartNode[]
}

/** A person on the chart with the unions below them. */
export interface ChartNode {
  card: ChartCard
  /**
   * True when the node has no unions of its own: the person is already shown elsewhere on the
   * chart, or the node was cut off by the tree's generation cap (30).
   */
  isReference: boolean
  descendantCount: number
  unions: ChartUnion[]
}

/**
 * Public-only projection of a person. Copies named fields only (no spread), so members-only
 * keys (dates, places, bio, updatedAt) cannot pass through, and sibling sorting can never use
 * private dates. Optional fields default to null/false; `ageYears` is kept only when it is a
 * non-negative integer.
 * @param p A public or private person view.
 * @returns A new object with the public fields only.
 */
export function toPublicPerson(p: PublicPerson): PublicPerson {
  return {
    id: p.id,
    fullName: p.fullName,
    nickname: p.nickname ?? null,
    gender: p.gender,
    fatherId: p.fatherId ?? null,
    motherId: p.motherId ?? null,
    birthOrder: p.birthOrder ?? null,
    isDeceased: p.isDeceased === true,
    hasPhoto: p.hasPhoto === true,
    photoVersion: p.photoVersion ?? null,
    ageYears: Number.isInteger(p.ageYears) && (p.ageYears as number) >= 0 ? p.ageYears : null,
  }
}

/**
 * Builds one chart card from the public projection of a person.
 * @param person A public or private person view.
 * @param generation Generation number to show on the card.
 * @param byId All persons by id, used to find the father for the nasab line.
 * @returns The public-only card.
 */
function toCard(person: PublicPerson, generation: number, byId: ReadonlyMap<string, PublicPerson>): ChartCard {
  const father = person.fatherId ? byId.get(person.fatherId) : undefined
  // Without private keys, ageLabel can only use `ageYears`, never dates.
  const projection = toPublicPerson(person)
  const order = projection.birthOrder
  return {
    id: projection.id,
    fullName: projection.fullName,
    nickname: projection.nickname,
    gender: projection.gender,
    deceasedMarker: deceasedPrefix(projection) as ChartCard['deceasedMarker'],
    nasab: father ? `${nasabWord(projection.gender)} ${father.fullName}` : null,
    ageText: ageLabel(projection),
    generation,
    birthOrder: Number.isInteger(order) && (order as number) > 0 ? order : null,
    hasPhoto: projection.hasPhoto,
    photoVersion: projection.photoVersion,
  }
}

/**
 * Maps the descendant tree to a public-only chart model. Union and child order follow the
 * tree. Reference nodes keep no unions. Unions with neither spouse nor children are dropped;
 * a union with a spouse but no children is kept so the spouse still shows. This is the
 * lower-level API: it trusts the tree it is given. Pages should use `buildChartFor`, which
 * guarantees identical public-only output for visitors and members.
 * @param tree Root of the descendant tree, or null.
 * @param byId All persons by id (used for nasab lookups).
 * @returns The chart root, or null when there is no tree.
 */
export function buildChart(tree: TreeNode<PublicPerson> | null, byId: ReadonlyMap<string, PublicPerson>): ChartNode | null {
  return tree ? mapNode(tree, byId) : null
}

/**
 * Builds the public-only chart for a root person. Every person is projected with
 * `toPublicPerson` before sorting and tree building, so the output is identical whether the
 * input came from public or private views (D5). Marriages are reduced to id and spouse ids.
 * @param rootId Id of the root person, or null.
 * @param persons All persons (public or private views).
 * @param marriages All marriages (private fields are never read).
 * @returns The chart root, or null when `rootId` is null or unknown.
 */
export function buildChartFor(
  rootId: string | null,
  persons: readonly PublicPerson[],
  marriages: readonly TreeMarriage[],
): ChartNode | null {
  if (rootId === null) return null
  const projected = persons.map(toPublicPerson)
  const byId = new Map(projected.map(x => [x.id, x]))
  const ms = marriages.map(m => ({ id: m.id, husbandId: m.husbandId, wifeId: m.wifeId }))
  return buildChart(buildDescendantTree<PublicPerson>(rootId, projected, ms), byId)
}

/**
 * Recursive worker for `buildChart`.
 * @param node A tree node.
 * @param byId All persons by id.
 * @returns The mapped chart node.
 */
function mapNode(node: TreeNode<PublicPerson>, byId: ReadonlyMap<string, PublicPerson>): ChartNode {
  const card = toCard(node.person, node.generation, byId)
  if (node.isReference) {
    return { card, isReference: true, descendantCount: node.descendantCount, unions: [] }
  }
  const unions: ChartUnion[] = []
  for (const u of node.unions) {
    const children = u.children.map(child => mapNode(child, byId))
    if (!u.spouse && !children.length) continue
    unions.push({ spouse: u.spouse ? toCard(u.spouse, node.generation, byId) : null, children })
  }
  return { card, isReference: false, descendantCount: node.descendantCount, unions }
}

/**
 * Counts the people and generations on a chart.
 * @param root The chart root, or null.
 * @returns `people`: unique person ids (persons and spouses, references once); `generations`: highest generation (0 for null).
 */
export function chartStats(root: ChartNode | null): { people: number, generations: number } {
  const ids = new Set<string>()
  let generations = 0
  /** Adds a node, its spouses and its descendants to the id set and the generation maximum. */
  const walk = (node: ChartNode) => {
    ids.add(node.card.id)
    generations = Math.max(generations, node.card.generation)
    for (const u of node.unions) {
      if (u.spouse) ids.add(u.spouse.id)
      u.children.forEach(walk)
    }
  }
  if (root) walk(root)
  return { people: ids.size, generations }
}
