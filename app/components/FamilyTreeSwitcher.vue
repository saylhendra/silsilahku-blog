<template>
  <nav
    v-if="trees.length > 1"
    class="switcher"
    aria-label="Pohon keluarga yang terhubung"
  >
    <span class="small muted">Pohon</span>
    <NuxtLink
      v-for="t in trees"
      :key="t.slug"
      :to="`/k/${t.slug}`"
      class="btn"
      :aria-current="t.slug === slug ? 'page' : undefined"
    >{{ t.name }}</NuxtLink>
  </nav>
</template>

<script setup lang="ts">
import type { FamilyTreeRef } from '#shared/types/family'

/** Links between the trees that share the same people. Hidden when there is only one tree. */
defineProps<{ trees: FamilyTreeRef[], slug: string }>()
</script>

<style scoped>
.switcher { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; }
.switcher .btn { overflow-wrap: anywhere; }
.switcher .btn[aria-current] { background: var(--accent); color: var(--accent-text); }
</style>
