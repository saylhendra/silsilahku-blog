import type { FamilyPayload, PersonView } from '#shared/types/family'

/**
 * Loads a family tree by its link name.
 * `persons` holds everyone the tree can refer to (also people of trees that share them, for links and pickers);
 * `people` holds only those who belong to this tree, for counts and lists.
 */
export function useFamily(slug: MaybeRefOrGetter<string>) {
  const key = computed(() => `family-${toValue(slug)}`)
  const { data, error, refresh, status } = useFetch<FamilyPayload>(() => `/api/v1/families/${toValue(slug)}`, {
    key,
    lazy: true,
    // Login state changes what the server returns.
    watch: [() => useUserSession().loggedIn.value],
  })

  // Opening any page of a tree makes it the one the home page returns to.
  if (import.meta.client) {
    watch(data, (d) => {
      if (d) rememberFamily(d.family.slug)
    }, { immediate: true })
  }

  const persons = computed<PersonView[]>(() => data.value?.persons ?? [])
  const people = computed(() => peopleOfTree(toValue(slug), data.value?.trees ?? [], persons.value, data.value?.marriages ?? []))
  const byId = computed(() => new Map(persons.value.map(p => [p.id, p])))
  const tree = computed(() => {
    const root = data.value?.family.rootPersonId
    return root ? buildDescendantTree(root, persons.value, data.value?.marriages ?? []) : null
  })

  return { data, error, refresh, status, persons, people, byId, tree }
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
