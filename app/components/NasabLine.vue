<template>
  <span
    v-if="links.length"
    class="lineage small"
  >
    <span
      v-for="({ word, father }, index) in links"
      :key="father.id"
      class="link"
    ><span class="muted">{{ word }}</span> {{ father.fullName }}<span
      v-if="showRelation && index < 3"
      class="muted"
    > ({{ ancestorLabels[index] }})</span></span>
  </span>
</template>

<script setup lang="ts">
import type { NasabPerson } from '#shared/utils/nasab'

const props = withDefaults(defineProps<{
  person: NasabPerson
  byId: ReadonlyMap<string, NasabPerson>
  depth?: number
  /** Show the (ayah)/(kakek)/(buyut) labels after each name. */
  showRelation?: boolean
}>(), { depth: 1, showRelation: true })

/** Relationship label per link: father, grandfather, great-grandfather. */
const ancestorLabels = ['ayah', 'kakek', 'buyut']

const links = computed(() => paternalLinks(props.person, props.byId, props.depth))
</script>

<style scoped>
.lineage { display: block; font-weight: 400; overflow-wrap: anywhere; }
.link + .link::before { content: ' · '; }
</style>
