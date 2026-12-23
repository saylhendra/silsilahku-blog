import type { FamilyTreeRef } from '../types/family'
import { summarizeFamily, type SummaryPerson } from './summary'
import type { TreeMarriage } from './tree'

/** Ids of everyone a tree shows: the root, descendants, their spouses and the parents of those spouses. */
function linkedIds(rootId: string | null, persons: SummaryPerson[], marriages: TreeMarriage[]): Set<string> {
  const ids = new Set(persons.map(p => p.id))
  for (const p of summarizeFamily(rootId, persons, marriages).unlinked) ids.delete(p.id)
  return ids
}

/**
 * The people that belong to one tree when several trees share the same people.
 * People that no tree reaches stay with the main tree, so nobody gets lost.
 * @param slug The tree to show.
 * @param trees All trees over these people.
 * @param persons All active people the trees share.
 * @param marriages All marriages between them.
 * @returns The people of the tree, in the given order; everyone when there is only one tree.
 */
export function peopleOfTree<P extends SummaryPerson>(
  slug: string,
  trees: FamilyTreeRef[],
  persons: P[],
  marriages: TreeMarriage[],
): P[] {
  const current = trees.find(t => t.slug === slug)
  if (!current || trees.length < 2) return persons
  const own = linkedIds(current.rootPersonId, persons, marriages)
  if (!current.isMain) return persons.filter(p => own.has(p.id))
  const others = trees.filter(t => t !== current).map(t => linkedIds(t.rootPersonId, persons, marriages))
  return persons.filter(p => own.has(p.id) || !others.some(ids => ids.has(p.id)))
}

/**
 * The other trees that also show a person, for the links between trees.
 * @param personId The person.
 * @param slug The tree being viewed; left out of the result.
 * @param trees All trees over these people.
 * @param persons All active people the trees share.
 * @param marriages All marriages between them.
 */
export function otherTreesOf(
  personId: string,
  slug: string,
  trees: FamilyTreeRef[],
  persons: SummaryPerson[],
  marriages: TreeMarriage[],
): FamilyTreeRef[] {
  return trees.filter(t => t.slug !== slug && linkedIds(t.rootPersonId, persons, marriages).has(personId))
}

/**
 * Everyone a member with access to some trees may see in detail and edit.
 * @param slugs The trees the member has access to.
 * @param trees All trees over these people.
 * @param persons All active people the trees share.
 * @param marriages All marriages between them.
 */
export function idsOfTrees(
  slugs: string[],
  trees: FamilyTreeRef[],
  persons: SummaryPerson[],
  marriages: TreeMarriage[],
): Set<string> {
  return new Set(slugs.flatMap(slug => peopleOfTree(slug, trees, persons, marriages).map(p => p.id)))
}

/**
 * Counts the people no tree reaches. They are listed only in the main tree, so when two families are joined
 * the family that has them must stay the main one.
 * @param trees All trees over these people.
 * @param persons All active people the trees share.
 * @param marriages All marriages between them.
 */
export function countUnreached(trees: FamilyTreeRef[], persons: SummaryPerson[], marriages: TreeMarriage[]): number {
  const reached = trees.map(t => linkedIds(t.rootPersonId, persons, marriages))
  return persons.filter(p => !reached.some(ids => ids.has(p.id))).length
}

/** What a member's edit did to their access: nothing wrong, a new person outside their trees, or existing people moved in or out. */
export type AccessChange = 'ok' | 'created-outside' | 'moved'

/**
 * Compares a member's access before and after an edit. Trees share people, so changing a parent or spouse
 * could pull another family into the member's tree (or push people out). Only new people may be added.
 * @param before Everyone who existed, and those the member had access to, before the edit.
 * @param after The same after the edit.
 */
export function accessChange(
  before: { all: ReadonlySet<string>, own: ReadonlySet<string> },
  after: { all: ReadonlySet<string>, own: ReadonlySet<string> },
): AccessChange {
  for (const id of after.all) if (!before.all.has(id) && !after.own.has(id)) return 'created-outside'
  for (const id of after.own) if (before.all.has(id) && !before.own.has(id)) return 'moved'
  for (const id of before.own) if (!after.own.has(id)) return 'moved'
  return 'ok'
}
