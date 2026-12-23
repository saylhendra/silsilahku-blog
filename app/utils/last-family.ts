const KEY = 'silsilahku:last-family'

/** Remembers the last opened family tree in this browser (only its public link name). */
export function rememberFamily(slug: string) {
  try {
    localStorage.setItem(KEY, slug)
  }
  catch { /* Storage blocked or full: the visitor chooses again next time. */ }
}

/** The last opened family tree, or null when none is remembered or storage is blocked. */
export function lastFamily(): string | null {
  try {
    return localStorage.getItem(KEY)
  }
  catch {
    return null
  }
}
