<template>
  <PhotoManager
    :list-url="`/api/v1/persons/${personId}/photos`"
    :post-url="`/api/v1/persons/${personId}/photos`"
    :max="PERSON_EXTRA_PHOTO_MAX"
    title="Foto tambahan"
    :hint="`Foto profil dihitung sebagai 1 dari ${PERSON_PHOTO_MAX_TOTAL} foto, jadi ada tempat untuk ${PERSON_EXTRA_PHOTO_MAX} foto tambahan.`"
  />
</template>

<script setup lang="ts">
import { PERSON_EXTRA_PHOTO_MAX, PERSON_PHOTO_MAX_TOTAL } from '#shared/utils/photo'

/** Edit page block for a person's extra photos (max 4; the main profile photo is 1 of 5). */
defineProps<{ personId: string }>()
</script>
