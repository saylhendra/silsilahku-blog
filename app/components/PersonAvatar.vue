<template>
  <span
    class="avatar"
    :class="[`g-${person.gender}`, size]"
    :aria-hidden="true"
  >
    <img
      v-if="photoUrl"
      ref="imgEl"
      :src="photoUrl"
      alt=""
      loading="lazy"
      @error="onImageError"
    >
    <span v-else>{{ initials }}</span>
  </span>
</template>

<script setup lang="ts">
import type { PublicPerson } from '#shared/types/family'
import { personPhotoUrl } from '#shared/utils/person-photo'

const props = withDefaults(defineProps<{ person: Pick<PublicPerson, 'id' | 'fullName' | 'gender' | 'hasPhoto' | 'photoVersion'>, size?: 'sm' | 'md' | 'tree' | 'lg' | 'chart' }>(), { size: 'md' })
const emit = defineEmits<{ error: [] }>()
const failed = ref(false)
const imgEl = ref<HTMLImageElement | null>(null)

/** The photo failed to load: fall back to initials and tell the parent (once). */
function onImageError() {
  if (failed.value) return
  failed.value = true
  emit('error')
}

/** The image may have failed before hydration, so no `error` event reaches us: check its state once mounted. */
onMounted(() => {
  const img = imgEl.value
  if (img && img.complete && img.naturalWidth === 0) onImageError()
})

const initials = computed(() =>
  props.person.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join(''),
)
const photoUrl = computed(() => (failed.value ? null : personPhotoUrl(props.person)))
</script>

<style scoped>
.avatar {
  flex: none; display: inline-grid; place-items: center; grid-template: minmax(0, 1fr) / minmax(0, 1fr); overflow: hidden;
  border-radius: 50%; font-weight: 700; background: var(--bg-alt); color: var(--text);
  border: 2px solid var(--border);
}
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.sm { width: 32px; height: 32px; font-size: 0.75rem; }
.md { width: 40px; height: 40px; font-size: 0.85rem; }
.tree { width: clamp(38px, 6vw, 52px); aspect-ratio: 1; font-size: 1rem; }
.lg { width: 96px; height: 96px; font-size: 1.75rem; }
.chart { width: var(--chart-avatar, 72px); aspect-ratio: 1; font-size: 1.25rem; }
.g-L { color: var(--accent); border-color: transparent; }
.g-P { background: color-mix(in srgb, #eaa348 20%, var(--surface)); border-color: transparent; }
</style>
