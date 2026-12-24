/** One photo of a batch that could not be uploaded. */
export interface PhotoFailure {
  /** The file name on the user's device; shown only to that user, never sent to the server. */
  name: string
  /** Indonesian, user-facing reason. */
  message: string
}

/** Outcome of uploading several photos one after another. */
export interface PhotoBatchResult {
  /** Photos the user picked. */
  picked: number
  /** Photos stored on the server. */
  uploaded: number
  /** Photos that were tried and failed. */
  failures: PhotoFailure[]
  /** Photos not tried because the list had no room for them. */
  overLimit: number
}

/** Max failures listed by name in the message; the rest are counted. */
export const PHOTO_BATCH_MAX_LISTED = 5

/**
 * Whether an upload error concerns only that file (too large, wrong format, invalid), so the next file can still
 * be tried. Anything else (logged out, list full, server or network down) would fail for every remaining file.
 * @param status The HTTP status, or undefined when there was no response.
 * @returns True for 413, 415 and 422.
 */
export function isPhotoFileError(status: number | undefined): boolean {
  return status === 413 || status === 415 || status === 422
}

/**
 * Builds the Indonesian error text for a batch, one fact per line.
 * @param result The batch outcome.
 * @returns An empty string when every picked photo was uploaded; only the reason when a single photo was picked.
 */
export function photoBatchMessage(result: PhotoBatchResult): string {
  const { picked, uploaded, failures, overLimit } = result
  if (uploaded >= picked) return ''
  if (picked === 1 && failures.length) return failures[0]!.message
  const lines = [`${uploaded} dari ${picked} foto berhasil diunggah.`]
  for (const failure of failures.slice(0, PHOTO_BATCH_MAX_LISTED)) lines.push(`${failure.name}: ${failure.message}`)
  const unlisted = failures.length - PHOTO_BATCH_MAX_LISTED
  if (unlisted > 0) lines.push(`${unlisted} foto lain juga gagal.`)
  if (overLimit > 0) lines.push(`${overLimit} foto tidak diunggah karena melebihi batas.`)
  const notTried = picked - uploaded - failures.length - overLimit
  if (notTried > 0) lines.push(`${notTried} foto belum diunggah. Silakan pilih lagi.`)
  return lines.join('\n')
}
