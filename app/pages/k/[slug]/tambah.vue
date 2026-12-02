<template>
  <main class="container page">
    <NuxtLink
      :to="backTo"
      class="small back"
    >‹ Kembali</NuxtLink>
    <h1>{{ title }}</h1>
    <p
      v-if="spouse"
      class="muted small"
    >
      Akan dicatat sebagai {{ spouse.gender === 'L' ? 'istri' : 'suami' }} dari {{ spouse.fullName }}.
    </p>
    <PersonForm
      v-if="data"
      :key="String(route.fullPath)"
      :persons="persons"
      :initial="initial"
      :gender-locked="!!spouse"
      submit-label="Simpan anggota"
      :on-save="save"
    />
    <p
      v-else-if="error"
      class="alert"
      role="alert"
    >
      Data keluarga belum bisa dimuat.
    </p>
    <LoadingSkeleton
      v-else-if="!data"
      message="Memuat formulir anggota…"
    />
  </main>
</template>

<script setup lang="ts">
import type { Gender } from '#shared/types/family'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { data, error, persons, byId, refresh } = useFamily(slug)

const q = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : null)
const spouse = computed(() => (q('spouseOf') ? byId.value.get(q('spouseOf')!) ?? null : null))
const initial = computed(() => ({
  fatherId: q('fatherId'),
  motherId: q('motherId'),
  gender: (spouse.value ? (spouse.value.gender === 'L' ? 'P' : 'L') : undefined) as Gender | undefined,
}))
const title = computed(() => (spouse.value ? `Tambah ${spouse.value.gender === 'L' ? 'istri' : 'suami'}` : q('fatherId') || q('motherId') ? 'Tambah anak' : 'Tambah anggota'))
const backTo = computed(() => {
  const ref = q('spouseOf') ?? q('fatherId') ?? q('motherId')
  return ref ? `/k/${slug.value}/orang/${ref}` : `/k/${slug.value}`
})

async function save(body: Record<string, unknown>) {
  const res = await $fetch<{ data: { id: string } }>(`/api/v1/families/${slug.value}/persons`, {
    method: 'POST',
    body: { ...body, spouseOfId: spouse.value?.id ?? null },
  })
  await refresh()
  await navigateTo(`/k/${slug.value}/orang/${res.data.id}`)
}
</script>

<style scoped>
.back { display: inline-flex; min-height: 44px; align-items: center; text-decoration: none; color: var(--text-muted); }
</style>
