/** One stored gallery photo, as listed by the API. Only the id; the file name stays on the server. */
export interface PhotoItem {
  id: string
}

/** Response of `GET /api/v1/persons/:id/photos` and `GET /api/v1/families/:slug/photos`. */
export interface PhotoListPayload {
  data: PhotoItem[]
  /** Max number of photos this list may hold. */
  max: number
}

/** One photo in the lightbox / gallery grid: its URL and Indonesian alt text. */
export interface LightboxItem {
  url: string
  alt: string
}
