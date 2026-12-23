<template>
  <main class="container page">
    <NuxtLink
      :to="`/k/${slug}/orang/${id}`"
      class="small back"
    >‹ Kembali</NuxtLink>
    <h1>Ubah data</h1>
    <p
      v-if="data && !person"
      class="alert"
    >
      Anggota tidak ditemukan, atau bukan bagian dari pohon keluarga Anda.
    </p>

    <template v-else-if="person">
      <section class="card stack">
        <h2 class="mt0">
          Foto
        </h2>
        <div class="photo-row">
          <PersonPhotoZoom
            :person="person"
            size="lg"
          />
          <div class="stack">
            <div class="btn-row">
              <label class="btn">
                {{ busyLabel('pick', 'Pilih foto') }}
                <input
                  ref="pickInput"
                  class="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  :disabled="busy !== ''"
                  @change="upload($event, 'pick')"
                >
              </label>
              <label class="btn">
                {{ busyLabel('selfie', 'Ambil selfie') }}
                <input
                  ref="selfieInput"
                  class="sr-only"
                  type="file"
                  accept="image/*"
                  capture="user"
                  :disabled="busy !== ''"
                  @change="upload($event, 'selfie')"
                >
              </label>
            </div>
            <button
              v-if="person.hasPhoto"
              class="btn btn-danger"
              type="button"
              :disabled="busy !== ''"
              @click="removePhoto"
            >
              Hapus foto
            </button>
          </div>
        </div>
        <p class="small muted">
          JPG, PNG, atau WebP. Foto otomatis diperkecil sebelum diunggah. Foto dapat dilihat oleh semua pengunjung, termasuk yang belum masuk.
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
      <PersonExtraPhotos :person-id="person.id" />

      <h2>Data diri</h2>
      <PersonForm
        :key="person.updatedAt"
        :persons="persons"
        :initial="person"
        :person-id="person.id"
        submit-label="Simpan perubahan"
        :on-save="save"
      />

      <template v-if="myMarriages.length">
        <h2>Status pernikahan</h2>
        <div
          v-for="m in myMarriages"
          :key="m.id"
          class="card marriage"
        >
          <p class="mt0">
            <strong>{{ partnerName(m) }}</strong>
          </p>
          <label class="field">
            <span>Status</span>
            <select
              class="input"
              :value="m.status"
              @change="updateMarriage(m.id, ($event.target as HTMLSelectElement).value)"
            >
              <option value="married">Menikah</option>
              <option value="divorced">Cerai</option>
              <option value="widowed">Cerai mati</option>
            </select>
          </label>
          <button
            v-if="user?.role === 'admin'"
            class="btn btn-danger"
            type="button"
            @click="deleteMarriage(m.id)"
          >
            Hapus catatan pernikahan
          </button>
        </div>
        <p
          v-if="marriageError"
          class="field-error"
        >
          {{ marriageError }}
        </p>
      </template>

      <section
        v-if="user?.role === 'admin'"
        class="danger card"
      >
        <h2 class="mt0">
          Zona admin
        </h2>
        <p class="small muted">
          Menghapus anggota juga melepas hubungan orang tua-anak dan pernikahannya. Riwayat tetap tersimpan di log perubahan.
        </p>
        <button
          class="btn btn-danger"
          type="button"
          @click="removePerson"
        >
          Hapus anggota ini
        </button>
        <p
          v-if="deleteError"
          class="field-error"
        >
          {{ deleteError }}
        </p>
      </section>
    </template>
    <p
      v-else-if="error"
      class="alert"
      role="alert"
    >
      Data keluarga belum bisa dimuat.
    </p>
    <LoadingSkeleton
      v-else-if="!data"
      message="Memuat formulir anggota…"
    />
  </main>
</template>

<script setup lang="ts">
import { isPrivatePerson, type PrivateMarriage } from '#shared/types/family'
import { PHOTO_MAX_UPLOAD_BYTES } from '#shared/utils/photo'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const id = computed(() => String(route.params.id))
const { user } = useUserSession()
const { data, error, persons, byId, refresh } = useFamily(slug)

const person = computed(() => {
  const p = byId.value.get(id.value)
  return p && isPrivatePerson(p) ? p : null
})
const myMarriages = computed(() =>
  ((data.value?.marriages ?? []) as PrivateMarriage[]).filter(m => m.husbandId === id.value || m.wifeId === id.value),
)
const partnerName = (m: PrivateMarriage) => byId.value.get(m.husbandId === id.value ? m.wifeId : m.husbandId)?.fullName ?? '—'

type PhotoSource = 'pick' | 'selfie'
const busy = ref<'' | 'compress' | 'upload'>('')
const busySource = ref<PhotoSource>('pick')
const pickInput = ref<HTMLInputElement | null>(null)
const selfieInput = ref<HTMLInputElement | null>(null)
/** Text for the photo status line; empty when idle so screen readers announce each change. */
const busyStatus = computed(() => busy.value === 'compress' ? 'Memproses foto…' : busy.value === 'upload' ? 'Mengunggah…' : '')
const photoError = ref('')
const marriageError = ref('')
const deleteError = ref('')

async function save(body: Record<string, unknown>) {
  await $fetch(`/api/v1/persons/${id.value}`, { method: 'PATCH', body })
  await refresh()
  await navigateTo(`/k/${slug.value}/orang/${id.value}`)
}

/** Labels the button that started the current photo action with its progress; others keep their text. */
function busyLabel(source: PhotoSource, idle: string) {
  if (busy.value === '' || busySource.value !== source) return idle
  return busy.value === 'compress' ? 'Memproses foto…' : 'Mengunggah…'
}

/** Compresses the chosen or captured photo in the browser, then uploads it as `photo.jpg`. */
async function upload(e: Event, source: PhotoSource) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value !== '') return
  photoError.value = ''
  busySource.value = source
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
    await $fetch(`/api/v1/persons/${id.value}/photo`, { method: 'POST', body: fd })
    await refresh()
  }
  catch (err) {
    photoError.value = err instanceof PhotoError ? err.message : apiErrorMessage(err, 'Gagal mengunggah foto')
  }
  finally {
    busy.value = ''
    await nextTick()
    const trigger = source === 'pick' ? pickInput.value : selfieInput.value
    trigger?.focus()
  }
}

async function removePhoto() {
  if (!window.confirm('Hapus foto ini?')) return
  await $fetch(`/api/v1/persons/${id.value}/photo`, { method: 'DELETE' }).catch((err) => {
    photoError.value = apiErrorMessage(err)
  })
  await refresh()
}

async function updateMarriage(marriageId: string, status: string) {
  marriageError.value = ''
  try {
    await $fetch(`/api/v1/marriages/${marriageId}`, { method: 'PATCH', body: { status } })
    await refresh()
  }
  catch (err) {
    marriageError.value = apiErrorMessage(err)
  }
}

async function deleteMarriage(marriageId: string) {
  if (!window.confirm('Hapus catatan pernikahan ini?')) return
  try {
    await $fetch(`/api/v1/marriages/${marriageId}`, { method: 'DELETE' })
    await refresh()
  }
  catch (err) {
    marriageError.value = apiErrorMessage(err)
  }
}

async function removePerson() {
  if (!window.confirm(`Hapus ${person.value?.fullName}?`)) return
  try {
    await $fetch(`/api/v1/persons/${id.value}`, { method: 'DELETE' })
    await refresh()
    await navigateTo(`/k/${slug.value}`)
  }
  catch (err) {
    deleteError.value = apiErrorMessage(err)
  }
}
</script>

<style scoped>
.back { display: inline-flex; min-height: 44px; align-items: center; text-decoration: none; color: var(--text-muted); }
.mt0 { margin-top: 0; }
.photo-row { display: flex; gap: 16px; align-items: center; }
.btn:has(input:disabled) { opacity: 0.6; cursor: not-allowed; }
.btn:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
.marriage + .marriage { margin-top: 12px; }
.marriage .btn { margin-top: 8px; }
.danger { margin-top: 24px; border-color: var(--danger); }
</style>
