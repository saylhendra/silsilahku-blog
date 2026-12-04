<template>
  <main class="container page">
    <NuxtLink
      :to="`/k/${slug}`"
      class="small back"
    >‹ Kembali ke keluarga</NuxtLink>
    <h1>Galeri keluarga</h1>
    <p
      v-if="data"
      class="muted"
    >
      {{ data.family.name }}
    </p>

    <div
      v-if="error || listError"
      class="alert"
      role="alert"
    >
      <p>{{ (error ?? listError)?.statusCode === 404 ? 'Keluarga tidak ditemukan.' : 'Galeri belum bisa dimuat.' }}</p>
      <button
        type="button"
        class="btn"
        @click="retry"
      >
        Coba lagi
      </button>
    </div>
    <template v-else-if="data && listData">
      <PhotoGallery
        v-if="items.length"
        :items="items"
        :name="`Galeri ${data.family.name}`"
      />
      <p
        v-else
        class="muted"
      >
        Belum ada foto di galeri.
      </p>
      <p class="small muted">
        Galeri berisi maksimal {{ FAMILY_GALLERY_MAX }} foto dan dapat dilihat oleh semua pengunjung.
      </p>

      <PhotoManager
        v-if="loggedIn"
        class="manage"
        :list-url="listUrl"
        :post-url="listUrl"
        :max="FAMILY_GALLERY_MAX"
        title="Kelola galeri"
      />
    </template>
    <LoadingSkeleton
      v-else
      message="Memuat galeri keluarga…"
    />
  </main>
</template>

<script setup lang="ts">
import type { LightboxItem } from '#shared/types/photo'
import { FAMILY_GALLERY_MAX } from '#shared/utils/photo'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { loggedIn } = useUserSession()
const { data, error, refresh } = useFamily(slug)
const listUrl = computed(() => `/api/v1/families/${encodeURIComponent(slug.value)}/photos`)
const { data: listData, error: listError, urls, refresh: refreshList } = usePhotoList(listUrl)
definePageMeta({ key: route => String(route.params.slug) })

const items = computed<LightboxItem[]>(() =>
  urls.value.map((url, i) => ({ url, alt: `Foto galeri ${i + 1} dari ${urls.value.length}` })),
)

/** Reloads the family and the gallery list after an error. */
async function retry() {
  await Promise.all([refresh(), refreshList()])
}

useHead(() => ({ title: data.value ? `Galeri ${data.value.family.name} · Silsilahku` : 'Galeri keluarga · Silsilahku' }))
</script>

<style scoped>
.back { display: inline-flex; min-height: 44px; align-items: center; text-decoration: none; color: var(--text-muted); }
.manage { margin-top: 24px; }
</style>
