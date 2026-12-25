import type { FamilySummary } from '../types/family'

/**
 * Decides which family tree the home page opens without asking.
 * @param slugs The trees that exist now.
 * @param saved The tree this browser opened last, or null.
 * @param choosing True when the visitor asked for the list ("Ganti keluarga").
 * @returns The tree to open, or null to show the list.
 */
export function familyToOpen(slugs: string[], saved: string | null, choosing: boolean): string | null {
  if (choosing) return null
  if (slugs.length === 1) return slugs[0]!
  return saved !== null && slugs.includes(saved) ? saved : null
}

/** From this many families on, the family list shows a search box. */
export const FAMILY_SEARCH_MIN = 6

/**
 * Finds families by their name or by the full name or nickname of their ancestor.
 * @param families The families in list order.
 * @param query What the visitor typed. Every word must match, in any order; upper and lower case are equal.
 * @returns The matching families in the same order; all of them for an empty query.
 */
export function searchFamilies<T extends Pick<FamilySummary, 'name' | 'root'>>(families: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return families.filter((f) => {
    const text = [f.name, f.root?.fullName, f.root?.nickname].join(' ').toLowerCase()
    return words.every(w => text.includes(w))
  })
}
