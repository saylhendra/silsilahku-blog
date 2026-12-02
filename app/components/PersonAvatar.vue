<template>
  <span
    class="avatar"
    :class="[`g-${person.gender}`, size]"
    :aria-hidden="true"
  >
    <img
      v-if="photoUrl"
      :src="photoUrl"
      alt=""
      loading="lazy"
      @error="failed = true"
    >
    <span v-else>{{ initials }}</span>
  </span>
</template>

<script setup lang="ts">
import { isPrivatePerson, type PersonView } from '#shared/types/family'

const props = withDefaults(defineProps<{ person: PersonView, size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
const failed = ref(false)
const initials = computed(() =>
  props.person.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join(''),
)
const photoUrl = computed(() => {
  const p = props.person
  if (failed.value || !isPrivatePerson(p) || !p.hasPhoto) return null
  return `/api/v1/persons/${p.id}/photo?v=${encodeURIComponent(p.updatedAt)}`
})
</script>

<style scoped>
.avatar {
  flex: none; display: inline-grid; place-items: center; overflow: hidden;
  border-radius: 50%; font-weight: 700; background: var(--bg-alt); color: var(--text);
  border: 2px solid var(--border);
}
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.sm { width: 32px; height: 32px; font-size: 0.75rem; }
.md { width: 40px; height: 40px; font-size: 0.85rem; }
.lg { width: 96px; height: 96px; font-size: 1.75rem; }
.g-L { border-color: color-mix(in srgb, var(--text) 25%, var(--border)); }
.g-P { border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); }
</style>
