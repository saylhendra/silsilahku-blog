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
        multiple
        :disabled="busy !== '' || full"
        @change="upload"
      >
    </label>
    <p class="small muted">
      JPG, PNG, atau WebP. Bisa pilih beberapa foto sekaligus. Foto otomatis diperkecil dan metadata (termasuk lokasi) dihapus sebelum diunggah. Foto dapat dilihat oleh semua pengunjung.
    </p>
    <p
      class="small muted"
      role="status"
    >
      {{ busyStatus }}
    </p>
    <p
      v-if="photoError"
      class="field-error photo-error"
      role="alert"
    >
      {{ photoError }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { galleryPhotoUrl, PHOTO_MAX_UPLOAD_BYTES, photoSlotsLeft } from '#shared/utils/photo'
import { isPhotoFileError, photoBatchMessage, type PhotoFailure } from '#shared/utils/photo-batch'

/**
 * Add and delete photos of one list (a person's extra photos or the family gallery). Members only.
 * `listUrl` loads the list (shared with any viewer of the same list), `postUrl` adds a photo, `max` is the limit.
 */
const props = defineProps<{ listUrl: string, postUrl: string, max: number, title: string, hint?: string }>()
const emit = defineEmits<{ changed: [] }>()
const { ids, status, refresh } = usePhotoList(() => props.listUrl)

const busy = ref<'' | 'compress' | 'upload' | 'delete'>('')
const photoError = ref('')
/** Position in the running upload batch, for the progress text. */
const progress = ref({ current: 0, total: 0 })
const pickInput = ref<HTMLInputElement | null>(null)
const slotsLeft = computed(() => photoSlotsLeft(ids.value.length, props.max))
const full = computed(() => slotsLeft.value === 0)
const busyStatus = computed(() => {
  const { current, total } = progress.value
  const position = total > 1 ? ` ${current} dari ${total}` : ''
  return { '': '', 'compress': `Memproses foto${position}…`, 'upload': `Mengunggah foto${position}…`, 'delete': 'Menghapus…' }[busy.value]
})
const pickLabel = computed(() => {
  if (busy.value === 'compress' || busy.value === 'upload') return busyStatus.value
  return full.value ? `Batas ${props.max} foto tercapai` : 'Tambah foto'
})

/**
 * Compresses one photo in the browser (drops EXIF/GPS), then uploads it as `photo.jpg`.
 * @param file The original file.
 * @throws PhotoError when it cannot be compressed or stays too large; a fetch error when the server refuses it.
 */
async function uploadOne(file: File) {
  busy.value = 'compress'
  const blob = await compressPhoto(file)
  if (blob.size > PHOTO_MAX_UPLOAD_BYTES) throw new PhotoError('Ukuran foto maksimal 2 MB')
  const fd = new FormData()
  fd.append('photo', blob, 'photo.jpg')
  busy.value = 'upload'
  await $fetch(props.postUrl, { method: 'POST', body: fd })
}

/**
 * Uploads the chosen photos one at a time (keeps their order and limits memory use on phones), up to the free slots.
 * A bad file is skipped; an error that would hit every file (logged out, list full, offline) stops the batch.
 * @param e Change event of the file input.
 */
async function upload(e: Event) {
  const input = e.target as HTMLInputElement
  const picked = Array.from(input.files ?? []) // copy first: clearing the input empties its FileList
  input.value = ''
  if (!picked.length || busy.value !== '' || full.value) return
  photoError.value = ''
  const files = picked.slice(0, slotsLeft.value)
  const failures: PhotoFailure[] = []
  let uploaded = 0
  try {
    for (const [i, file] of files.entries()) {
      progress.value = { current: i + 1, total: files.length }
      try {
        await uploadOne(file)
        uploaded++
      }
      catch (err) {
        const badFile = err instanceof PhotoError
        failures.push({ name: file.name, message: badFile ? err.message : apiErrorMessage(err, 'Gagal mengunggah foto') })
        if (!badFile && !isPhotoFileError((err as { statusCode?: number }).statusCode)) break
      }
    }
    photoError.value = photoBatchMessage({ picked: picked.length, uploaded, failures, overLimit: picked.length - files.length })
    await refresh()
    if (uploaded) emit('changed')
  }
  finally {
    busy.value = ''
    progress.value = { current: 0, total: 0 }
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
.photo-error { white-space: pre-line; overflow-wrap: anywhere; }
.manage-item { display: grid; gap: 6px; }
.manage-item img {
  display: block; width: 100%; aspect-ratio: 1; object-fit: cover;
  border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-alt);
}
.manage-item .btn { min-height: 44px; justify-content: center; }
.btn:has(input:disabled) { opacity: 0.6; cursor: not-allowed; }
.btn:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
