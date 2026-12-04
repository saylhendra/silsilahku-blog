import type { PhotoListPayload } from '#shared/types/photo'
import { galleryPhotoUrl } from '#shared/utils/photo'

/**
 * Loads a photo list (`/api/v1/persons/:id/photos` or `/api/v1/families/:slug/photos`).
 * The key follows the URL, so components that show the same list share one request and one refresh.
 * @param url The list endpoint.
 * @returns The raw response, the photo ids, their serving URLs, the limit, and `refresh`.
 */
export function usePhotoList(url: MaybeRefOrGetter<string>) {
  const { data, error, refresh, status } = useFetch<PhotoListPayload>(() => toValue(url), {
    key: computed(() => `photos-${toValue(url)}`),
    lazy: true,
  })
  const ids = computed(() => data.value?.data.map(p => p.id) ?? [])
  const urls = computed(() => ids.value.map(galleryPhotoUrl))
  const max = computed(() => data.value?.max ?? null)
  return { data, error, refresh, status, ids, urls, max }
}
