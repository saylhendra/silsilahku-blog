/** Opaque cursor for keyset pagination: base64url of JSON [sortValue, id]. */
export function encodeCursor(sortValue: string, id: string): string {
  return Buffer.from(JSON.stringify([sortValue, id])).toString('base64url')
}

export function decodeCursor(cursor: string | undefined): { sortValue: string, id: string } | null {
  if (!cursor) return null
  try {
    const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'))
    if (Array.isArray(parsed) && parsed.length === 2 && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
      return { sortValue: parsed[0], id: parsed[1] }
    }
  }
  catch {
    // fall through
  }
  return null
}
