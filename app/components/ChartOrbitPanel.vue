<template>
  <aside
    class="card panel"
    aria-label="Detail anggota"
  >
    <div class="walk">
      <template v-if="person">
        <button
          type="button"
          class="btn"
          :disabled="step <= 0"
          @click="emit('select', tour[step - 1]!)"
        >
          Sebelumnya
        </button>
        <span class="small muted count">{{ step + 1 }} / {{ tour.length }}</span>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="step >= tour.length - 1"
          @click="emit('select', tour[step + 1]!)"
        >
          Berikutnya
        </button>
      </template>
      <button
        v-else
        type="button"
        class="btn btn-primary btn-block"
        @click="emit('select', tour[0]!)"
      >
        Mulai dari leluhur
      </button>
    </div>
    <template v-if="person">
      <div class="who">
        <PersonAvatar
          :key="person.card.id"
          :person="{ ...person.card, hasPhoto: showPhoto && person.card.hasPhoto }"
          size="lg"
        />
        <div
          class="text"
          aria-live="polite"
        >
          <strong class="name">{{ chartCardName(person.card) }}</strong>
          <span
            v-if="person.card.nickname"
            class="small"
          >({{ person.card.nickname }})</span>
          <span
            v-if="person.card.nasab"
            class="small muted"
          >{{ person.card.nasab }}</span>
          <span
            v-if="meta"
            class="small muted"
          >{{ meta }}</span>
        </div>
      </div>
      <div
        v-for="group in groups"
        :key="group.label"
        class="group"
      >
        <span class="small muted">{{ group.label }}</span>
        <div class="names">
          <button
            v-for="relative in group.people"
            :key="relative.index"
            type="button"
            class="chip relative"
            @click="emit('select', relative.index)"
          >
            {{ chartCardName(relative.card) }}
          </button>
        </div>
      </div>
      <NuxtLink
        :to="`/k/${slug}/orang/${person.card.id}`"
        class="btn btn-block"
      >Buka halaman lengkap</NuxtLink>
    </template>
    <template v-else>
      <strong class="name">Jelajahi keluarga satu per satu</strong>
      <p class="small muted hint">
        Geser untuk memutar, cubit atau pakai + dan − untuk memperbesar. Ketuk seseorang untuk melihat kerabat terdekatnya.
      </p>
    </template>
  </aside>
</template>

<script setup lang="ts">
import type { OrbitPerson } from '#shared/utils/chart-orbit'
import { chartCardMeta, chartCardName } from '#shared/utils/chart-view'

const props = defineProps<{
  people: OrbitPerson[]
  selected: number | null
  tour: number[]
  slug: string
  showPhoto: boolean
}>()
const emit = defineEmits<{ select: [index: number] }>()

const person = computed(() => props.selected === null ? undefined : props.people[props.selected])
/** "Generasi N · Anak ke-N · usia" line, same rules as the 2D cards. */
const meta = computed(() => person.value
  ? chartCardMeta(person.value.card, { isReference: person.value.isReference, isSpouse: person.value.isSpouse }).join(' · ')
  : '')
/** Close relatives as buttons; empty groups are left out. */
const groups = computed(() => {
  const p = person.value
  if (!p) return []
  return [
    { label: 'Orang tua', ids: p.parents },
    { label: 'Pasangan', ids: p.spouses },
    { label: 'Anak', ids: p.children },
  ].filter(g => g.ids.length).map(g => ({ label: g.label, people: g.ids.map(i => props.people[i]!) }))
})
/** Place in the tour; a second entry of the same person counts as their main entry. */
const step = computed(() => props.tour.findIndex(i => props.people[i]?.card.id === person.value?.card.id))
</script>

<style scoped>
.panel { display: flex; flex-direction: column; gap: 14px; }
.who { display: flex; align-items: center; gap: 12px; }
.text { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; line-height: 1.35; }
.name { font-size: 1.1rem; }
.hint { margin: 0; }
.names { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.relative { min-height: 44px; border: 1px solid var(--border); font: inherit; font-size: .85rem; text-align: left; cursor: pointer; }
.relative:hover { border-color: currentColor; }
.walk { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.walk .btn { padding: 0 10px; }
.count { font-variant-numeric: tabular-nums; white-space: nowrap; }
</style>
