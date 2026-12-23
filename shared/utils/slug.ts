/** Longest link name of a family tree (families.slug). */
const SLUG_MAX = 60

/**
 * Turns a tree name into the last part of its link: "Keluarga Bani Contoh" becomes `keluarga-bani-contoh`.
 * @param name The tree name as typed.
 * @returns Only a-z, 0-9 and single dashes; empty when the name has no usable character.
 */
export function familySlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’`]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, SLUG_MAX)
    .replace(/-$/, '')
}
