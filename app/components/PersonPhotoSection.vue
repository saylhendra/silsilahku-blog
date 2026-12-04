<template>
  <section
    v-if="extraUrls.length"
    class="person-photos"
  >
    <h2>Foto ({{ items.length }})</h2>
    <PhotoGallery
      :items="items"
      :name="person.fullName"
    />
  </section>
</template>

<script setup lang="ts">
import type { PersonView } from '#shared/types/family'
import type { LightboxItem } from '#shared/types/photo'
import { personPhotoUrl } from '#shared/utils/person-photo'

/**
 * Person page: thumbnails of the main photo plus the extra photos, shown when the person has extras.
 * The extras list is shared (same key) with the hero zoom on the page.
 */
const props = defineProps<{ person: PersonView }>()
const { urls: extraUrls } = usePhotoList(() => `/api/v1/persons/${props.person.id}/photos`)
const items = computed<LightboxItem[]>(() => {
  const main = personPhotoUrl(props.person)
  const all = main ? [main, ...extraUrls.value] : extraUrls.value
  return all.map((url, i) => ({ url, alt: `Foto ${props.person.fullName} (${i + 1} dari ${all.length})` }))
})
</script>

<style scoped>
.person-photos { margin-bottom: 16px; }
</style>
