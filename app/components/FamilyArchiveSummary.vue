<template>
  <details
    v-if="summary.total"
    class="archive card"
  >
    <summary>
      <strong>Ringkasan keluarga</strong>
      <span class="muted">{{ summary.total }} orang menurut arsip keluarga</span>
    </summary>

    <p>{{ deceasedText }}</p>
    <template v-if="composition.length">
      <h3>Susunan keluarga</h3>
      <dl>
        <div
          v-for="[label, value] in composition"
          :key="label"
        >
          <dt>{{ label }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>
    </template>
    <template v-if="summary.spouseParents.length">
      <h3>Orang tua pasangan</h3>
      <p class="small muted">
        Ayah dan ibu dari pasangan yang menikah ke keluarga ini.
      </p>
      <ul class="list unlinked">
        <li
          v-for="sp in summary.spouseParents"
          :key="sp.person.id"
        >
          <NuxtLink
            :to="`/k/${slug}/orang/${sp.person.id}`"
            class="list-link"
          >
            <PersonAvatar
              :person="sp.person"
              size="sm"
            />
            <span class="name">
              {{ displayName(sp.person) }}
              <span class="small muted of">{{ sp.person.gender === 'L' ? 'Ayah' : 'Ibu' }} dari {{ sp.of.map(x => x.fullName).join(', ') }}</span>
            </span>
            <span aria-hidden="true">›</span>
          </NuxtLink>
        </li>
      </ul>
    </template>
    <template v-if="summary.unlinked.length">
      <h3>Belum terhubung ke pohon</h3>
      <p class="small muted">
        Belum punya hubungan orang tua atau pasangan dengan anggota di pohon.
      </p>
      <ul class="list unlinked">
        <li
          v-for="p in summary.unlinked"
          :key="p.id"
        >
          <NuxtLink
            :to="`/k/${slug}/orang/${p.id}`"
            class="list-link"
          >
            <PersonAvatar
              :person="p"
              size="sm"
            />
            <span class="name">{{ displayName(p) }}</span>
            <span aria-hidden="true">›</span>
          </NuxtLink>
        </li>
      </ul>
    </template>
  </details>
</template>

<script setup lang="ts">
import type { MarriageView, PersonView } from '#shared/types/family'
import { type GenderCount, generationLabel, spouseLabel, summarizeFamily } from '#shared/utils/summary'

const props = defineProps<{
  slug: string
  rootPersonId: string | null
  persons: PersonView[]
  marriages: MarriageView[]
}>()

const summary = computed(() => summarizeFamily(props.rootPersonId, props.persons, props.marriages))

function genderSplit(c: GenderCount): string {
  const parts = [c.male && `${c.male} laki-laki`, c.female && `${c.female} perempuan`].filter(Boolean)
  return parts.length > 1 ? ` (${parts.join(' dan ')})` : ''
}

const deceasedText = computed(() => {
  const { total, deceased } = summary.value
  if (!deceased.total) return `Dari ${total} anggota keluarga, belum ada yang tercatat wafat.`
  return `Dari ${total} anggota keluarga, ${deceased.total} telah wafat${genderSplit(deceased)}.`
})

const composition = computed(() => {
  const rows: [string, string][] = []
  for (const r of summary.value.composition) {
    if (r.generation === 1) {
      rows.push(['Leluhur utama dan pasangan', `${r.blood.total + r.spouses} orang`])
      continue
    }
    rows.push([generationLabel(r.generation), `${r.blood.total} orang${genderSplit(r.blood)}`])
    if (r.spouses) rows.push([spouseLabel(r.generation), `${r.spouses} orang`])
  }
  const spouseParents = summary.value.spouseParents.length
  if (spouseParents) rows.push(['Orang tua pasangan', `${spouseParents} orang`])
  const unlinked = summary.value.unlinked.length
  if (unlinked) rows.push(['Belum terhubung ke pohon', `${unlinked} orang`])
  return rows
})
</script>

<style scoped>
.archive { margin-top: 10px; padding: 6px 18px; font-size: .92rem; }
summary { cursor: pointer; min-height: 44px; align-content: center; }
summary::marker { color: var(--accent); }
summary span { display: inline-block; margin-left: 1em; font-size: .9em; }
h3 { font-size: 1.05rem; margin: 1rem 0 .25rem; }
dl { margin: 0; }
dl > div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem 1rem; padding: .55rem 0; border-bottom: 1px solid var(--border); }
dd { margin: 0; font-weight: 600; }
.unlinked { margin: .25rem 0 0; padding: 0; }
.name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.of { display: block; }
</style>
