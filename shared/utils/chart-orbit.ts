import type { ChartCard, ChartNode } from './chart'

/** A point in chart space (pixels at scale 1): `y` points up, the family tree grows downward. */
export interface OrbitPoint { x: number, y: number, z: number }

/** One person placed on the 3D chart. Relations are indexes into `OrbitLayout.people`. */
export interface OrbitPerson extends OrbitPoint {
  index: number
  card: ChartCard
  isSpouse: boolean
  /** True when the person is shown in full on another branch. */
  isReference: boolean
  /** Ring number, 0 for the root couple. */
  level: number
  /** Direction seen from the centre axis, in radians; the camera yaw that puts the person in front. */
  angle: number
  parents: number[]
  spouses: number[]
  children: number[]
}

/** A connector: couple (person to spouse) or child (couple midpoint to child). */
export interface OrbitLink {
  kind: 'couple' | 'child'
  from: OrbitPoint
  to: OrbitPoint
  /** People joined by the line; the child is last for a child link. */
  people: number[]
}

/** One generation ring. */
export interface OrbitRing { level: number, generation: number, radius: number, y: number }

/** The complete 3D layout. */
export interface OrbitLayout { people: OrbitPerson[], links: OrbitLink[], rings: OrbitRing[] }

/** Direction of keyboard navigation on the chart. */
export type OrbitDirection = 'up' | 'down' | 'left' | 'right'

const TAU = Math.PI * 2
/** Room for one person along a ring. */
const SPACING = 124
/** Smallest distance between two neighbouring rings. */
const RING_STEP = 160
/** Height difference between two generations. */
const LEVEL_HEIGHT = 230

/**
 * Slot positions of a person (first value) and the spouses, centred around 0. Spouses alternate
 * right and left, so the first two both sit next to the person.
 * @param spouseCount Number of spouse cards.
 * @returns One offset per card, in slots.
 */
function slotOffsets(spouseCount: number): number[] {
  const raw = [0]
  for (let i = 0; i < spouseCount; i++) raw.push(i % 2 === 0 ? i / 2 + 1 : -(i + 1) / 2)
  const centre = (Math.min(...raw) + Math.max(...raw)) / 2
  return raw.map(o => o - centre)
}

/** Children of all unions of a node, in chart order. */
const childNodes = (node: ChartNode) => node.unions.flatMap(u => u.children)
/** Number of cards (person plus recorded spouses) of a node. */
const slotCount = (node: ChartNode) => 1 + node.unions.filter(u => u.spouse).length

/**
 * Places the chart as a cone: the root couple on top, every generation on a wider ring below.
 * Each branch gets a slice of the circle as wide as its most crowded generation needs; when the
 * slices together need more than a full circle, all rings grow by the same factor.
 * @param root The public-only chart root, or null.
 * @returns People, connector lines and rings (all empty for null).
 */
export function layoutOrbit(root: ChartNode | null): OrbitLayout {
  const people: OrbitPerson[] = []
  const links: OrbitLink[] = []
  const rings: OrbitRing[] = []
  if (!root) return { people, links, rings }

  const demands = new Map<ChartNode, number>()
  /** Angle (radians, before scaling) that a node and its descendants need. */
  const measure = (node: ChartNode, level: number): number => {
    const below = childNodes(node).reduce((sum, c) => sum + measure(c, level + 1), 0)
    const own = level === 0 ? 0 : slotCount(node) * SPACING / (level * RING_STEP)
    demands.set(node, Math.max(own, below))
    return Math.max(own, below)
  }
  const grow = Math.max(1, measure(root, 0) / TAU)

  /** Adds one card to the layout and returns it. */
  const add = (card: ChartCard, level: number, angle: number, radius: number, extra: Pick<OrbitPerson, 'isSpouse' | 'isReference'>) => {
    const person: OrbitPerson = {
      index: people.length, card, level, angle, ...extra, parents: [], spouses: [], children: [],
      x: radius * Math.sin(angle), y: -level * LEVEL_HEIGHT, z: radius * Math.cos(angle),
    }
    people.push(person)
    return person
  }

  /** Places a node with its spouses in the slice [start, start + width], then its children. */
  const place = (node: ChartNode, level: number, start: number, width: number): OrbitPerson => {
    const slots = slotCount(node)
    const radius = level > 0
      ? level * RING_STEP * grow
      : slots === 1 ? 0 : SPACING / (2 * Math.sin(Math.PI / slots))
    rings[level] ??= { level, generation: node.card.generation, radius, y: -level * LEVEL_HEIGHT }
    const offsets = slotOffsets(slots - 1)
    /** Angle of the n-th card: neighbours on a ring, evenly around the centre for the root. */
    const angleOf = (n: number) => level > 0
      ? start + width / 2 + offsets[n]! * SPACING / radius
      : (n - (slots - 1) / 2) * TAU / slots
    const self = add(node.card, level, angleOf(0), radius, { isSpouse: false, isReference: node.isReference })

    const needed = childNodes(node).reduce((sum, c) => sum + demands.get(c)!, 0)
    let cursor = start
    let slot = 1
    for (const union of node.unions) {
      const spouse = union.spouse
        ? add(union.spouse, level, angleOf(slot++), radius, { isSpouse: true, isReference: false })
        : null
      if (spouse) {
        self.spouses.push(spouse.index)
        spouse.spouses.push(self.index)
        links.push({ kind: 'couple', from: self, to: spouse, people: [self.index, spouse.index] })
      }
      const parents = spouse ? [self, spouse] : [self]
      const from = spouse
        ? { x: (self.x + spouse.x) / 2, y: self.y, z: (self.z + spouse.z) / 2 }
        : { x: self.x, y: self.y, z: self.z }
      for (const childNode of union.children) {
        const share = width * demands.get(childNode)! / needed
        const child = place(childNode, level + 1, cursor, share)
        cursor += share
        child.parents = parents.map(p => p.index)
        for (const p of parents) p.children.push(child.index)
        links.push({ kind: 'child', from, to: child, people: [...child.parents, child.index] })
      }
    }
    return self
  }
  place(root, 0, 0, TAU)
  return { people, links, rings }
}

/**
 * People to visit one by one with "Berikutnya": every person once, in chart order (a person,
 * the spouses, then the children). Someone shown on two branches is visited at the full entry.
 * @param people The people of a layout.
 * @returns Indexes into `people`.
 */
export function orbitTour(people: readonly OrbitPerson[]): number[] {
  const seen = new Set<string>()
  // Full entries claim the id first; reference entries never do.
  const full = new Set(people.filter(p => !p.isReference && !p.isSpouse).map(p => p.card.id))
  return people.filter((p) => {
    if (p.isReference || (p.isSpouse && full.has(p.card.id)) || seen.has(p.card.id)) return false
    seen.add(p.card.id)
    return true
  }).map(p => p.index)
}

/**
 * People to highlight for a selection: the person, parents, spouses, children, and the line of
 * ancestors up to the root.
 * @param people The people of a layout.
 * @param index The selected person.
 * @returns Set of indexes (empty for an unknown index).
 */
export function orbitRelated(people: readonly OrbitPerson[], index: number): Set<number> {
  const person = people[index]
  if (!person) return new Set()
  const out = new Set([index, ...person.spouses, ...person.children])
  // Someone who married in has no parents here, so the line continues through the partner.
  let line = person.isSpouse ? people[person.spouses[0]!]!.parents : person.parents
  while (line.length) {
    line.forEach(i => out.add(i))
    line = people[line[0]!]!.parents
  }
  return out
}

/**
 * Next person for an arrow key: up = parent (partner's parent for a spouse), down = first child,
 * left/right = neighbour on the same ring, going around the circle.
 * @param people The people of a layout.
 * @param index The current person.
 * @param direction The arrow direction.
 * @returns Index of the next person; the same index when there is none.
 */
export function orbitNeighbor(people: readonly OrbitPerson[], index: number, direction: OrbitDirection): number {
  const person = people[index]
  if (!person) return index
  if (direction === 'down') return person.children[0] ?? index
  if (direction === 'up') {
    return (person.isSpouse ? people[person.spouses[0]!]! : person).parents[0] ?? index
  }
  const ring = people.filter(p => p.level === person.level).sort((a, b) => a.angle - b.angle)
  const at = ring.indexOf(person) + (direction === 'right' ? 1 : -1)
  return ring[(at + ring.length) % ring.length]!.index
}
