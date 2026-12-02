import type { FamilyPayload, PersonView } from '#shared/types/family'

export function useFamily(slug: MaybeRefOrGetter<string>) {
  const key = computed(() => `family-${toValue(slug)}`)
  const { data, error, refresh, status } = useFetch<FamilyPayload>(() => `/api/v1/families/${toValue(slug)}`, {
    key,
    lazy: true,
    // Login state changes what the server returns.
    watch: [() => useUserSession().loggedIn.value],
  })

  const persons = computed<PersonView[]>(() => data.value?.persons ?? [])
  const byId = computed(() => new Map(persons.value.map(p => [p.id, p])))
  const tree = computed(() => {
    const root = data.value?.family.rootPersonId
    return root ? buildDescendantTree(root, persons.value, data.value?.marriages ?? []) : null
  })

  return { data, error, refresh, status, persons, byId, tree }
}

/** Extracts a readable message from a $fetch error. */
export function apiErrorMessage(err: unknown, fallback = 'Terjadi kesalahan'): string {
  const e = err as { data?: { message?: string, statusMessage?: string } }
  return e?.data?.message || e?.data?.statusMessage || fallback
}

export function apiFieldErrors(err: unknown): Record<string, string> {
  const e = err as { data?: { data?: { issues?: { path: string, message: string }[] } } }
  const out: Record<string, string> = {}
  for (const i of e?.data?.data?.issues ?? []) out[i.path] ??= i.message
  return out
}
