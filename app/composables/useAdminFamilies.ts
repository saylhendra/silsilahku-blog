/** All family trees for the admin page. The sections share one request, so a rename or delete shows everywhere. */
export function useAdminFamilies() {
  const { data, refresh } = useFetch<{ data: { id: string, slug: string, name: string, members: number }[] }>('/api/v1/families', { key: 'admin-families' })
  const families = computed(() => data.value?.data ?? [])
  return { families, refresh }
}
