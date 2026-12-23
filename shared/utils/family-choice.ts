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
