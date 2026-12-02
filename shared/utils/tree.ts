import type { Gender } from '../types/family'

export interface TreePerson {
  id: string
  fullName: string
  gender: Gender
  fatherId: string | null
  motherId: string | null
  birthOrder: number | null
  birthDate?: string | null
}

export interface TreeMarriage {
  id: string
  husbandId: string
  wifeId: string
}

export interface TreeNode<P extends TreePerson = TreePerson> {
  person: P
  generation: number
  /** True when this person is already shown elsewhere in the tree (e.g. cousin marriage). */
  isReference: boolean
  /** One group per other parent. `spouse` is null for children whose other parent is unknown. */
  unions: TreeUnion<P>[]
  descendantCount: number
}

export interface TreeUnion<P extends TreePerson = TreePerson> {
  spouse: P | null
  marriageId: string | null
  children: TreeNode<P>[]
}

/** Sort siblings: birth order, then birth date, then name. Unknown values go last. */
export function compareSiblings(a: TreePerson, b: TreePerson): number {
  const ao = a.birthOrder ?? Number.MAX_SAFE_INTEGER
  const bo = b.birthOrder ?? Number.MAX_SAFE_INTEGER
  if (ao !== bo) return ao - bo
  const ad = a.birthDate ?? '9999-12-31'
  const bd = b.birthDate ?? '9999-12-31'
  if (ad !== bd) return ad < bd ? -1 : 1
  return a.fullName.localeCompare(b.fullName, 'id')
}

export interface FamilyIndex<P extends TreePerson> {
  byId: Map<string, P>
  childrenOf: Map<string, P[]>
  spousesOf: Map<string, { spouse: P, marriageId: string }[]>
}

export function indexFamily<P extends TreePerson>(persons: P[], marriages: TreeMarriage[]): FamilyIndex<P> {
  const byId = new Map(persons.map(p => [p.id, p]))
  const childrenOf = new Map<string, P[]>()
  for (const p of persons) {
    for (const parentId of [p.fatherId, p.motherId]) {
      if (!parentId || !byId.has(parentId)) continue
      const list = childrenOf.get(parentId) ?? []
      list.push(p)
      childrenOf.set(parentId, list)
    }
  }
  for (const list of childrenOf.values()) list.sort(compareSiblings)

  const spousesOf = new Map<string, { spouse: P, marriageId: string }[]>()
  for (const m of marriages) {
    const husband = byId.get(m.husbandId)
    const wife = byId.get(m.wifeId)
    if (!husband || !wife) continue
    spousesOf.set(husband.id, [...(spousesOf.get(husband.id) ?? []), { spouse: wife, marriageId: m.id }])
    spousesOf.set(wife.id, [...(spousesOf.get(wife.id) ?? []), { spouse: husband, marriageId: m.id }])
  }
  return { byId, childrenOf, spousesOf }
}

/**
 * Builds the descendant tree under rootId. Children are grouped under the
 * union (spouse) they come from. Each person is expanded once; a later
 * occurrence becomes a reference node without children, which also
 * protects against loops in bad data.
 */
export function buildDescendantTree<P extends TreePerson>(
  rootId: string,
  persons: P[],
  marriages: TreeMarriage[],
  maxGenerations = 30,
): TreeNode<P> | null {
  const idx = indexFamily(persons, marriages)
  const root = idx.byId.get(rootId)
  if (!root) return null
  const expanded = new Set<string>()

  const build = (person: P, generation: number): TreeNode<P> => {
    if (expanded.has(person.id) || generation > maxGenerations) {
      return { person, generation, isReference: true, unions: [], descendantCount: 0 }
    }
    expanded.add(person.id)

    const unions: TreeUnion<P>[] = (idx.spousesOf.get(person.id) ?? []).map(s => ({
      spouse: s.spouse,
      marriageId: s.marriageId,
      children: [],
    }))
    const unknownUnion: TreeUnion<P> = { spouse: null, marriageId: null, children: [] }

    for (const child of idx.childrenOf.get(person.id) ?? []) {
      const otherParentId = person.gender === 'L' ? child.motherId : child.fatherId
      // A child may list this person in the "wrong" slot; fall back to the other slot.
      const otherId = otherParentId === person.id
        ? (child.fatherId === person.id ? child.motherId : child.fatherId)
        : otherParentId
      const childNode = build(child, generation + 1)
      if (!otherId || !idx.byId.has(otherId)) {
        unknownUnion.children.push(childNode)
        continue
      }
      let union = unions.find(u => u.spouse?.id === otherId)
      if (!union) {
        // Parent is recorded but the marriage is not: still group the children.
        union = { spouse: idx.byId.get(otherId) ?? null, marriageId: null, children: [] }
        unions.push(union)
      }
      union.children.push(childNode)
    }
    if (unknownUnion.children.length) unions.push(unknownUnion)

    const descendantCount = unions.reduce(
      (sum, u) => sum + u.children.reduce((s, c) => s + 1 + c.descendantCount, 0),
      0,
    )
    return { person, generation, isReference: false, unions, descendantCount }
  }

  return build(root, 1)
}

/** Ancestors (father and mother lines) breadth-first, nearest first. */
export function ancestorIds(personId: string, byId: ReadonlyMap<string, TreePerson>, maxDepth = 30): string[] {
  const out: string[] = []
  const seen = new Set<string>([personId])
  let frontier = [personId]
  for (let d = 0; d < maxDepth && frontier.length; d++) {
    const next: string[] = []
    for (const id of frontier) {
      const p = byId.get(id)
      for (const parentId of [p?.fatherId, p?.motherId]) {
        if (parentId && !seen.has(parentId) && byId.has(parentId)) {
          seen.add(parentId)
          out.push(parentId)
          next.push(parentId)
        }
      }
    }
    frontier = next
  }
  return out
}

/** Generation number of a person relative to the root (root = 1), following either parent. */
export function generationOf(personId: string, rootId: string, byId: ReadonlyMap<string, TreePerson>): number | null {
  if (personId === rootId) return 1
  let frontier = [personId]
  const seen = new Set(frontier)
  for (let depth = 1; depth <= 30 && frontier.length; depth++) {
    const next: string[] = []
    for (const id of frontier) {
      const p = byId.get(id)
      for (const parentId of [p?.fatherId, p?.motherId]) {
        if (!parentId || seen.has(parentId)) continue
        if (parentId === rootId) return depth + 1
        seen.add(parentId)
        next.push(parentId)
      }
    }
    frontier = next
  }
  return null
}

/** Siblings share at least one parent. Full siblings share both. */
export function siblingsOf<P extends TreePerson>(person: P, persons: P[]): { full: P[], half: P[] } {
  const full: P[] = []
  const half: P[] = []
  for (const p of persons) {
    if (p.id === person.id) continue
    const sameFather = !!person.fatherId && p.fatherId === person.fatherId
    const sameMother = !!person.motherId && p.motherId === person.motherId
    if (sameFather && sameMother) full.push(p)
    else if (sameFather || sameMother) half.push(p)
  }
  return { full: full.sort(compareSiblings), half: half.sort(compareSiblings) }
}
