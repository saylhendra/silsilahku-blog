<template>
  <template v-if="zoomUrl && !thumbFailed">
    <button
      ref="zoomButton"
      type="button"
      class="photo-zoom"
      :aria-label="`Perbesar foto ${person.fullName}`"
      @click="lightbox?.open()"
    >
      <PersonAvatar
        :person="person"
        :size="size"
        @error="thumbFailed = true"
      />
    </button>
    <PhotoLightbox
      ref="lightbox"
      :url="zoomUrl"
      :items="items"
      :name="person.fullName"
      @close="zoomButton?.focus()"
    />
  </template>
  <PersonAvatar
    v-else
    :person="person"
    :size="size"
  />
</template>

<script setup lang="ts">
import type { PersonView } from '#shared/types/family'
import type { LightboxItem } from '#shared/types/photo'
import { personPhotoUrl } from '#shared/utils/person-photo'

/** `extraUrls`: the person's extra photos; when given, the zoom slides through main + extras. */
const props = withDefaults(
  defineProps<{ person: PersonView, size?: 'sm' | 'md' | 'lg', extraUrls?: string[] }>(),
  { size: 'md', extraUrls: () => [] },
)
const zoomUrl = computed(() => personPhotoUrl(props.person))
const items = computed<LightboxItem[] | undefined>(() => {
  if (!zoomUrl.value || !props.extraUrls.length) return undefined
  const all = [zoomUrl.value, ...props.extraUrls]
  return all.map((url, i) => ({ url, alt: `Foto ${props.person.fullName} (${i + 1} dari ${all.length})` }))
})
const thumbFailed = ref(false)
// A new photo URL gets a fresh chance; a failed thumbnail means no zoom button (plain avatar).
watch(zoomUrl, () => {
  thumbFailed.value = false
})
const zoomButton = ref<HTMLButtonElement | null>(null)
const lightbox = ref<{ open: (startIndex?: number) => void } | null>(null)
</script>

<style scoped>
.photo-zoom {
  flex: none; display: inline-grid; place-items: center;
  min-width: 44px; min-height: 44px; padding: 0; margin: 0;
  border: 0; background: none; color: inherit; font: inherit;
  border-radius: 50%; cursor: zoom-in;
}
</style>
