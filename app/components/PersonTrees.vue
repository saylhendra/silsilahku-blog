<template>
  <section v-if="others.length">
    <h2>Pohon keluarga lain</h2>
    <ul class="list card">
      <li
        v-for="t in others"
        :key="t.slug"
      >
        <NuxtLink
          :to="`/k/${t.slug}/orang/${person.id}`"
          class="list-link"
        >
          <span class="name">Lihat di <strong>{{ t.name }}</strong></span>
          <span aria-hidden="true">›</span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { FamilyPayload, PersonView } from '#shared/types/family'

/** Links to the same person in the other trees that show them. */
const props = defineProps<{ person: PersonView, family: FamilyPayload }>()

const others = computed(() =>
  otherTreesOf(props.person.id, props.family.family.slug, props.family.trees, props.family.persons, props.family.marriages))
</script>

<style scoped>
.name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
