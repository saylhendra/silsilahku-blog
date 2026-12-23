<template>
  <main class="container page">
    <NuxtLink
      :to="`/k/${slug}/orang/${id}`"
      class="small back"
    >‹ Kembali</NuxtLink>
    <h1>Buat pohon baru</h1>
    <template v-if="person">
      <p>
        <strong>{{ person.fullName }}</strong> menjadi leluhur utama (generasi 1) di pohon baru.
      </p>
      <p class="small muted">
        Keturunan dan pasangan yang sudah tercatat langsung muncul. Datanya sama dengan pohon {{ data?.family.name }}: perubahan di satu pohon terlihat di pohon lain. Nama, foto, dan usia dapat dilihat semua pengunjung. Akses untuk mengubah diatur per pohon di halaman Admin.
      </p>
      <NewTreeForm :root-person="person" />
    </template>
    <p
      v-else-if="data || error"
      class="alert"
      role="alert"
    >
      {{ error ? 'Data keluarga belum bisa dimuat.' : 'Anggota keluarga tidak ditemukan.' }}
    </p>
    <LoadingSkeleton
      v-else
      message="Memuat formulir pohon…"
    />
  </main>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const id = computed(() => String(route.params.id))
const { user } = useUserSession()
const { data, error, byId } = useFamily(slug)
const person = computed(() => byId.value.get(id.value) ?? null)

useHead({ title: 'Buat pohon baru · Silsilahku' })
if (user.value?.role !== 'admin') await navigateTo(`/k/${slug.value}/orang/${id.value}`)
</script>

<style scoped>
.back { display: inline-flex; min-height: 44px; align-items: center; text-decoration: none; color: var(--text-muted); }
</style>
