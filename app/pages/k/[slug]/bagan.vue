<template>
  <main class="container page chart-page">
    <NuxtLink
      :to="`/k/${slug}`"
      class="chart-back small"
    >← Kembali ke keluarga</NuxtLink>
    <div
      v-if="error"
      class="alert"
      role="alert"
    >
      <p>{{ error.statusCode === 404 ? 'Keluarga tidak ditemukan.' : 'Data keluarga belum bisa dimuat.' }}</p>
      <NuxtLink
        v-if="error.statusCode === 404"
        to="/?pilih"
        class="btn"
      >Pilih keluarga</NuxtLink>
      <button
        v-else
        type="button"
        class="btn"
        @click="refresh()"
      >
        Coba lagi
      </button>
    </div>
    <GenealogyChart
      v-else-if="data"
      :chart="chart"
      :family-name="data.family.name"
      :slug="slug"
    />
    <LoadingSkeleton
      v-else
      message="Memuat bagan silsilah…"
    />
  </main>
</template>

<script setup lang="ts">
import { buildChartFor } from '#shared/utils/chart'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { data, error, refresh } = useFamily(slug)
definePageMeta({ key: route => String(route.params.slug) })

/**
 * Public-only chart (D5). Built from the raw payload with `buildChartFor`, never from
 * `useFamily().tree`, so visitors and members get the same cards in the same order.
 */
const chart = computed(() => {
  const d = data.value
  return d ? buildChartFor(d.family.rootPersonId, d.persons, d.marriages) : null
})

/**
 * A3 landscape print page, only while this page is shown: added through useHead (not
 * component CSS, which stays in the document after leaving), so Nuxt removes it on navigation.
 * Static text, no user input; inline styles are allowed by the CSP.
 */
const chartPageStyle = '@page { size: A3 landscape; margin: 10mm; }'

useHead(() => ({
  title: data.value ? `Bagan silsilah · ${data.value.family.name}` : 'Bagan silsilah',
  bodyAttrs: { class: 'chart-print' },
  style: [{ key: 'chart-page-a3', textContent: chartPageStyle }],
}))
</script>

<style scoped>
.chart-page { max-width: 1280px; }
.chart-back { display: inline-flex; align-items: center; min-height: 44px; }
</style>
