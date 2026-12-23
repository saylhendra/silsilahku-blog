<template>
  <main class="container page">
    <h1>Silsilah Keluarga</h1>
    <p class="muted">
      Pilih keluarga besar untuk melihat pohon silsilah.
    </p>
    <p
      v-if="error"
      class="alert"
    >
      Data keluarga belum bisa dimuat.
    </p>
    <LoadingSkeleton
      v-else-if="!data || opening"
      message="Memuat daftar keluarga…"
    />
    <ul
      v-else-if="data?.data.length"
      class="list card"
    >
      <li
        v-for="f in data.data"
        :key="f.id"
      >
        <NuxtLink
          :to="`/k/${f.slug}`"
          class="list-link"
        >
          <span class="grow">
            <strong>{{ f.name }}</strong><br>
            <span class="small muted">{{ f.members }} anggota</span>
          </span>
          <span aria-hidden="true">›</span>
        </NuxtLink>
      </li>
    </ul>
    <p
      v-else
      class="muted"
    >
      Belum ada keluarga yang tercatat.
    </p>
  </main>
</template>

<script setup lang="ts">
const { data, error } = await useLazyFetch<{ data: { id: string, slug: string, name: string, members: number }[] }>('/api/v1/families')
const route = useRoute()
/** Set by "Ganti keluarga": show the list, also when a tree is remembered. */
const choosing = computed(() => route.query.pilih !== undefined)
const opening = ref(false)

/** Goes straight to the only tree, or to the one this browser opened last. */
function openFamily(saved: string | null) {
  const slug = familyToOpen(data.value?.data.map(f => f.slug) ?? [], saved, choosing.value)
  if (!slug) return
  opening.value = true
  return navigateTo(`/k/${slug}`, { replace: true })
}
// The server cannot read localStorage: it only handles the single tree, the browser does the rest once mounted.
if (data.value) await openFamily(null)
onMounted(() => watch(data, () => openFamily(lastFamily()), { immediate: true }))
</script>

<style scoped>
.grow { flex: 1; }
</style>
