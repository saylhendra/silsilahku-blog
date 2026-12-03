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
      v-if="index < 2"
      class="muted"
    > ({{ index === 0 ? 'ayah' : 'kakek' }})</span></span>
  </span>
</template>

<script setup lang="ts">
import type { NasabPerson } from '#shared/utils/nasab'

const props = withDefaults(defineProps<{
  person: NasabPerson
  byId: ReadonlyMap<string, NasabPerson>
  depth?: number
}>(), { depth: 1 })

const links = computed(() => paternalLinks(props.person, props.byId, props.depth))
</script>

<style scoped>
.lineage { display: block; font-weight: 400; overflow-wrap: anywhere; }
.link + .link::before { content: ' · '; }
</style>
