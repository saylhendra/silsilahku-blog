<template>
  <section class="card stack">
    <h2 class="mt0">
      {{ title }} ({{ ids.length }}/{{ max }})
    </h2>
    <p
      v-if="hint"
      class="small muted"
    >
      {{ hint }}
    </p>
    <ul
      v-if="ids.length"
      class="manage-list"
    >
      <li
        v-for="(photoId, i) in ids"
        :key="photoId"
        class="manage-item"
      >
        <img
          :src="galleryPhotoUrl(photoId)"
          :alt="`Foto ${i + 1}`"
          loading="lazy"
          decoding="async"
        >
        <button
          type="button"
          class="btn btn-danger"
          :aria-label="`Hapus foto ${i + 1}`"
          :disabled="busy !== ''"
          @click="remove(photoId, i)"
        >
          Hapus
        </button>
      </li>
    </ul>
    <p
      v-else-if="status !== 'pending'"
      class="small muted"
    >
      Belum ada foto.
    </p>
    <label class="btn">
      {{ pickLabel }}
      <input
        ref="pickInput"
        class="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        :disabled="busy !== '' || full"
        @change="upload"
      >
    </label>
    <p class="small muted">
      JPG, PNG, atau WebP. Foto otomatis diperkecil dan metadata (termasuk lokasi) dihapus sebelum diunggah. Foto dapat dilihat oleh semua pengunjung.
    </p>
    <p
      class="small muted"
      role="status"
    >
      {{ busyStatus }}
    </p>
    <p
      v-if="photoError"
      class="field-error"
      role="alert"
    >
      {{ photoError }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { galleryPhotoUrl, PHOTO_MAX_UPLOAD_BYTES, photoSlotsLeft } from '#shared/utils/photo'

/**
 * Add and delete photos of one list (a person's extra photos or the family gallery). Members only.
 * `listUrl` loads the list (shared with any viewer of the same list), `postUrl` adds a photo, `max` is the limit.
 */
const props = defineProps<{ listUrl: string, postUrl: string, max: number, title: string, hint?: string }>()
const emit = defineEmits<{ changed: [] }>()
const { ids, status, refresh } = usePhotoList(() => props.listUrl)

const busy = ref<'' | 'compress' | 'upload' | 'delete'>('')
const photoError = ref('')
const pickInput = ref<HTMLInputElement | null>(null)
const full = computed(() => photoSlotsLeft(ids.value.length, props.max) === 0)
const busyStatus = computed(() => ({ '': '', 'compress': 'Memproses foto…', 'upload': 'Mengunggah…', 'delete': 'Menghapus…' })[busy.value])
const pickLabel = computed(() => {
  if (busy.value === 'compress' || busy.value === 'upload') return busyStatus.value
  return full.value ? `Batas ${props.max} foto tercapai` : 'Tambah foto'
})

/**
 * Compresses the chosen photo in the browser (drops EXIF/GPS), then uploads it as `photo.jpg`.
 * Same flow and error handling as the main profile photo upload.
 * @param e Change event of the file input.
 */
async function upload(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value !== '' || full.value) return
  photoError.value = ''
  busy.value = 'compress'
  try {
    const blob = await compressPhoto(file)
    if (blob.size > PHOTO_MAX_UPLOAD_BYTES) {
      photoError.value = 'Ukuran foto maksimal 2 MB'
      return
    }
    const fd = new FormData()
    fd.append('photo', blob, 'photo.jpg')
    busy.value = 'upload'
    await $fetch(props.postUrl, { method: 'POST', body: fd })
    await refresh()
    emit('changed')
  }
  catch (err) {
    photoError.value = err instanceof PhotoError ? err.message : apiErrorMessage(err, 'Gagal mengunggah foto')
    await refresh()
  }
  finally {
    busy.value = ''
    await nextTick()
    pickInput.value?.focus()
  }
}

/**
 * Deletes one photo after confirmation.
 * @param photoId The photo id.
 * @param i Its position, for the confirm text.
 */
async function remove(photoId: string, i: number) {
  if (busy.value !== '' || !window.confirm(`Hapus foto ${i + 1}?`)) return
  photoError.value = ''
  busy.value = 'delete'
  try {
    await $fetch(`/api/v1/photos/${encodeURIComponent(photoId)}`, { method: 'DELETE' })
    emit('changed')
  }
  catch (err) {
    photoError.value = apiErrorMessage(err, 'Gagal menghapus foto')
  }
  finally {
    await refresh()
    busy.value = ''
  }
}
</script>

<style scoped>
.mt0 { margin-top: 0; }
.manage-list {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 12px;
}
.manage-item { display: grid; gap: 6px; }
.manage-item img {
  display: block; width: 100%; aspect-ratio: 1; object-fit: cover;
  border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-alt);
}
.manage-item .btn { min-height: 44px; justify-content: center; }
.btn:has(input:disabled) { opacity: 0.6; cursor: not-allowed; }
.btn:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
