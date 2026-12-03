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
import { personPhotoUrl } from '#shared/utils/person-photo'

const props = withDefaults(defineProps<{ person: PersonView, size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
const zoomUrl = computed(() => personPhotoUrl(props.person))
const thumbFailed = ref(false)
// A new photo URL gets a fresh chance; a failed thumbnail means no zoom button (plain avatar).
watch(zoomUrl, () => {
  thumbFailed.value = false
})
const zoomButton = ref<HTMLButtonElement | null>(null)
const lightbox = ref<{ open: () => void } | null>(null)
</script>

<style scoped>
.photo-zoom {
  flex: none; display: inline-grid; place-items: center;
  min-width: 44px; min-height: 44px; padding: 0; margin: 0;
  border: 0; background: none; color: inherit; font: inherit;
  border-radius: 50%; cursor: zoom-in;
}
</style>
