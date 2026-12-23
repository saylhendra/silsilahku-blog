<template>
  <form
    class="stack"
    @submit.prevent="submit"
  >
    <label class="field">
      <span>Cari nama di semua keluarga</span>
      <input
        v-model="query"
        class="input"
        type="search"
        autocomplete="off"
        placeholder="Ketik minimal 2 huruf…"
      >
    </label>
    <p
      class="small muted status"
      role="status"
    >
      {{ status }}
    </p>
    <ul
      v-if="matches.length"
      class="list card"
    >
      <li
        v-for="m in matches"
        :key="m.person.id"
      >
        <label class="match">
          <input
            v-model="chosenId"
            type="radio"
            name="person"
            :value="m.person.id"
          >
          <PersonAvatar
            :person="m.person"
            size="sm"
          />
          <span class="who">
            <strong>{{ displayName(m.person) }}</strong>
            <span class="small muted">{{ describe(m) }}</span>
          </span>
        </label>
      </li>
    </ul>
    <p class="small muted">
      Datanya tidak disalin: orang ini tampil di kedua pohon, bersama pasangan dan keturunannya yang sudah tercatat. Anggota yang punya akses ke salah satu pohon bisa melihat detail dan mengubah data mereka.
    </p>
    <p
      v-if="message"
      class="field-error"
      role="alert"
    >
      {{ message }}
    </p>
    <button
      class="btn btn-primary btn-block"
      type="submit"
      :disabled="saving || !chosen"
    >
      {{ saving ? 'Menyimpan…' : chosen ? `Hubungkan ${chosen.person.fullName}` : 'Pilih orangnya dulu' }}
    </button>
  </form>
</template>

<script setup lang="ts">
import type { Gender, PersonMatch } from '#shared/types/family'

/** Chooses someone already recorded in any family the user can edit, instead of entering them again. */
const props = defineProps<{
  /** Only show this gender (a wife, a father, …). */
  gender?: Gender
  /** The people being linked to; they cannot be chosen themselves. */
  excludeIds: string[]
  onSave: (personId: string) => Promise<void>
}>()

const query = ref('')
const matches = ref<PersonMatch[]>([])
const chosenId = ref('')
const status = ref('')
const message = ref('')
const saving = ref(false)
const chosen = computed(() => matches.value.find(m => m.person.id === chosenId.value))

/** Father, age and trees: tells people with the same name apart. */
function describe(m: PersonMatch): string {
  const father = m.fatherName && `${m.person.gender === 'L' ? 'bin' : 'binti'} ${m.fatherName}`
  return [father, ageLabel(m.person), m.trees.join(', ')].filter(Boolean).join(' · ')
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(query, (value) => {
  clearTimeout(timer)
  matches.value = []
  chosenId.value = ''
  message.value = ''
  const q = value.trim()
  status.value = q.length < 2 ? '' : 'Mencari…'
  if (q.length >= 2) timer = setTimeout(search, 250, q)
})
onBeforeUnmount(() => clearTimeout(timer))

/** Searches; an answer that arrives after the text changed again is dropped. */
async function search(q: string) {
  const isCurrent = () => query.value.trim() === q
  try {
    const res = await $fetch<{ data: PersonMatch[] }>('/api/v1/people', { query: { q, gender: props.gender } })
    if (!isCurrent()) return
    matches.value = res.data.filter(m => !props.excludeIds.includes(m.person.id))
    status.value = matches.value.length ? `${matches.value.length} orang ditemukan` : 'Tidak ada yang cocok.'
  }
  catch (err) {
    if (!isCurrent()) return
    status.value = ''
    message.value = apiErrorMessage(err, 'Pencarian gagal')
  }
}

/** Saves the link; the reason is shown when the server refuses it. */
async function submit() {
  if (!chosen.value) return
  saving.value = true
  message.value = ''
  try {
    await props.onSave(chosen.value.person.id)
  }
  catch (err) {
    message.value = apiErrorMessage(err, 'Gagal menyimpan')
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.status { margin: 0; min-height: 1.4em; }
.match { display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 6px 4px; cursor: pointer; }
.match input { width: 20px; height: 20px; flex: none; accent-color: var(--accent); }
.who { display: grid; min-width: 0; overflow-wrap: anywhere; }
</style>
