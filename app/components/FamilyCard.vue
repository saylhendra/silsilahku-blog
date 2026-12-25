<template>
  <NuxtLink
    :to="`/k/${family.slug}`"
    class="family-card card"
    :class="{ last }"
  >
    <PersonAvatar
      v-if="family.root"
      :person="family.root"
      class="face"
    />
    <span
      v-else
      class="face no-face"
    ><BrowseIcon name="tree" /></span>
    <span class="body">
      <span
        v-if="last"
        class="tag"
      >Terakhir dibuka</span>
      <strong class="name">{{ family.name }}</strong>
      <span
        v-if="family.root"
        class="small muted line"
      >Leluhur: {{ deceasedPrefix(family.root) }} {{ displayName(family.root) }}</span>
      <span class="small muted line">{{ family.members }} anggota</span>
    </span>
    <span
      class="go"
      aria-hidden="true"
    >›</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { FamilySummary } from '#shared/types/family'

/** One family in the family list; the whole card opens its tree. `last` marks the one this browser opened last. */
defineProps<{ family: FamilySummary, last?: boolean }>()
</script>

<style scoped>
.family-card { display: flex; align-items: center; gap: 14px; height: 100%; min-height: 88px; padding: 14px 16px; text-decoration: none; }
.family-card .face { width: 52px; height: 52px; font-size: 1rem; }
.no-face { flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--bg-alt); color: var(--accent); }
.body { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.name { display: block; line-height: 1.3; }
.line { display: block; margin-top: 2px; }
.go { flex: none; color: var(--accent); font-size: 1.4rem; line-height: 1; }
.last { border: 2px solid var(--accent); }
.last .name { font-size: 1.15rem; }
.tag { display: block; margin-bottom: 2px; color: var(--accent); font-size: .8rem; font-weight: 700; }
@media (hover: hover) { .family-card:hover { border-color: var(--accent); background: var(--bg-alt); } }
@media (prefers-reduced-motion: no-preference) { .family-card, .go { transition: background-color .16s, border-color .16s, transform .16s; } .family-card:hover .go { transform: translateX(3px); } }
</style>
