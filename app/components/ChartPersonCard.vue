<template>
  <NuxtLink
    :to="`/k/${slug}/orang/${card.id}`"
    class="chart-card"
    :class="{ spouse, reference }"
  >
    <span class="inner">
      <PersonAvatar
        :person="avatarPerson"
        size="chart"
      />
      <span class="text">
        <span
          v-if="spouse"
          class="role small muted"
        >Pasangan</span>
        <strong class="name">{{ name }}</strong>
        <span
          v-if="card.nickname"
          class="nick small"
        >({{ card.nickname }})</span>
        <span
          v-if="card.nasab"
          class="small muted"
        >{{ card.nasab }}</span>
        <span
          v-if="meta"
          class="meta small muted"
        >{{ meta }}</span>
      </span>
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { ChartCard } from '#shared/utils/chart'
import { chartCardMeta, chartCardName } from '#shared/utils/chart-view'

const props = withDefaults(defineProps<{
  card: ChartCard
  slug: string
  showPhoto: boolean
  spouse?: boolean
  reference?: boolean
}>(), { spouse: false, reference: false })

/** Avatar input: with photos switched off, `hasPhoto` is false so no `<img>` is rendered at all. */
const avatarPerson = computed(() => ({
  id: props.card.id,
  fullName: props.card.fullName,
  gender: props.card.gender,
  hasPhoto: props.showPhoto && props.card.hasPhoto,
  photoVersion: props.card.photoVersion,
}))
/** Deceased marker plus full name. */
const name = computed(() => chartCardName(props.card))
/** "Generasi N · Anak ke-N · usia" line; a spouse card shows only the age. */
const meta = computed(() => chartCardMeta(props.card, { isReference: props.reference, isSpouse: props.spouse }).join(' · '))
</script>

<style scoped>
.chart-card {
  display: block; container-type: inline-size;
  width: var(--card-w); padding: 10px 8px; text-decoration: none;
  background: var(--surface); color: var(--text);
  border: 2px solid var(--text-muted); border-radius: 10px;
  break-inside: avoid; page-break-inside: avoid;
}
.inner { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
/* Wide cards (print with few generations): photo left, text right, so the chart needs fewer pages. */
@container (min-width: 70mm) {
  .inner { flex-direction: row; align-items: flex-start; gap: 3mm; text-align: left; }
}
.chart-card:hover { background: var(--bg-alt); }
.chart-card.spouse { border: 1px solid var(--border); }
.chart-card.reference { border-style: dashed; }
.text { display: flex; flex: 1; flex-direction: column; min-width: 0; width: 100%; overflow-wrap: anywhere; line-height: 1.3; }
.text .small { font-size: .85em; }
.text .role { text-transform: uppercase; letter-spacing: .04em; font-size: .75em; }
.name { font-size: 1.05em; }
.meta { margin-top: 2px; }
@media print {
  .chart-card { color: var(--text); text-decoration: none; }
  .chart-card:hover { background: var(--surface); }
}
</style>
