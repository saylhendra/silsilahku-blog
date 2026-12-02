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
      v-else-if="!data"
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
// One family: go straight to its tree.
function openOnlyFamily() {
  if (data.value?.data.length === 1) return navigateTo(`/k/${data.value.data[0]!.slug}`, { replace: true })
}
if (data.value) await openOnlyFamily()
else if (import.meta.client) watch(data, openOnlyFamily, { once: true })
</script>

<style scoped>
.grow { flex: 1; }
</style>
