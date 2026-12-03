<template>
  <form
    class="stack"
    novalidate
    @submit.prevent="submit"
  >
    <p
      v-if="formError"
      class="alert"
      role="alert"
    >
      {{ formError }}
    </p>

    <label class="field">
      <span>Nama lengkap *</span>
      <input
        v-model="form.fullName"
        class="input"
        required
        maxlength="120"
        autocomplete="off"
      >
      <p
        v-if="errors.fullName"
        class="field-error"
      >{{ errors.fullName }}</p>
    </label>

    <label class="field">
      <span>Nama panggilan</span>
      <input
        v-model="form.nickname"
        class="input"
        maxlength="60"
        autocomplete="off"
        placeholder="mis. Pakde Ahmad"
      >
    </label>

    <fieldset class="field gender">
      <legend><span>Jenis kelamin *</span></legend>
      <label class="radio"><input
        v-model="form.gender"
        type="radio"
        value="L"
        :disabled="genderLocked"
      > Laki-laki</label>
      <label class="radio"><input
        v-model="form.gender"
        type="radio"
        value="P"
        :disabled="genderLocked"
      > Perempuan</label>
      <p
        v-if="errors.gender"
        class="field-error"
      >
        {{ errors.gender }}
      </p>
    </fieldset>

    <p
      v-if="preview"
      class="alert alert-info small"
    >
      Nama nasab<br>
      <strong>{{ preview.fullName }}</strong>
      <NasabLine
        :person="preview"
        :by-id="byId"
      />
    </p>

    <PersonPicker
      v-model="form.fatherId"
      label="Ayah (kandung)"
      :persons="persons"
      gender="L"
      :exclude-id="personId"
      placeholder="Ketik nama ayah…"
      :error="errors.fatherId"
    />
    <PersonPicker
      v-model="form.motherId"
      label="Ibu (kandung)"
      :persons="persons"
      gender="P"
      :exclude-id="personId"
      placeholder="Ketik nama ibu…"
      :error="errors.motherId"
    />

    <label class="field">
      <span>Anak ke-</span>
      <input
        v-model="form.birthOrder"
        class="input"
        type="number"
        inputmode="numeric"
        min="1"
        max="50"
      >
      <p
        v-if="errors.birthOrder"
        class="field-error"
      >{{ errors.birthOrder }}</p>
    </label>

    <div class="grid2">
      <label class="field">
        <span>Tanggal lahir</span>
        <input
          v-model="form.birthDate"
          class="input"
          type="date"
        >
        <p
          v-if="errors.birthDate"
          class="field-error"
        >{{ errors.birthDate }}</p>
      </label>
      <label class="field">
        <span>Tempat lahir</span>
        <input
          v-model="form.birthPlace"
          class="input"
          maxlength="100"
        >
      </label>
    </div>

    <label class="check">
      <input
        v-model="form.isDeceased"
        type="checkbox"
      > Sudah wafat
    </label>
    <p
      v-if="errors.isDeceased"
      class="field-error"
    >
      {{ errors.isDeceased }}
    </p>
    <div
      v-if="form.isDeceased"
      class="grid2"
    >
      <label class="field">
        <span>Tanggal wafat</span>
        <input
          v-model="form.deathDate"
          class="input"
          type="date"
        >
        <p
          v-if="errors.deathDate"
          class="field-error"
        >{{ errors.deathDate }}</p>
      </label>
      <label class="field">
        <span>Tempat wafat</span>
        <input
          v-model="form.deathPlace"
          class="input"
          maxlength="100"
        >
      </label>
    </div>

    <label class="field">
      <span>Catatan singkat</span>
      <textarea
        v-model="form.bio"
        class="input"
        maxlength="2000"
        placeholder="mis. kota domisili, pekerjaan. Jangan tulis nomor HP atau alamat rumah."
      />
    </label>

    <button
      class="btn btn-primary btn-block"
      type="submit"
      :disabled="saving"
    >
      {{ saving ? 'Menyimpan…' : submitLabel }}
    </button>
  </form>
</template>

<script setup lang="ts">
import type { Gender, PersonView, PrivatePerson } from '#shared/types/family'

export interface PersonFormValue {
  fullName: string
  nickname: string
  gender: Gender | ''
  fatherId: string | null
  motherId: string | null
  birthOrder: string | number
  birthDate: string
  birthPlace: string
  isDeceased: boolean
  deathDate: string
  deathPlace: string
  bio: string
}

const props = defineProps<{
  persons: PersonView[]
  initial?: Partial<PrivatePerson>
  personId?: string
  genderLocked?: boolean
  submitLabel: string
  onSave: (body: Record<string, unknown>) => Promise<void>
}>()

const form = reactive<PersonFormValue>({
  fullName: props.initial?.fullName ?? '',
  nickname: props.initial?.nickname ?? '',
  gender: props.initial?.gender ?? '',
  fatherId: props.initial?.fatherId ?? null,
  motherId: props.initial?.motherId ?? null,
  birthOrder: props.initial?.birthOrder ?? '',
  birthDate: props.initial?.birthDate ?? '',
  birthPlace: props.initial?.birthPlace ?? '',
  isDeceased: props.initial?.isDeceased ?? false,
  deathDate: props.initial?.deathDate ?? '',
  deathPlace: props.initial?.deathPlace ?? '',
  bio: props.initial?.bio ?? '',
})

const errors = ref<Record<string, string>>({})
const formError = ref('')
const saving = ref(false)

const byId = computed(() => new Map(props.persons.map(p => [p.id, p])))
const preview = computed(() => {
  if (!form.fullName.trim() || !form.gender) return null
  return { id: props.personId ?? 'new', fullName: form.fullName.trim(), gender: form.gender, fatherId: form.fatherId }
})

async function submit() {
  errors.value = {}
  formError.value = ''
  if (!form.gender) {
    errors.value.gender = 'Pilih jenis kelamin'
    return
  }
  const body: Record<string, unknown> = { ...form }
  if (!form.isDeceased) {
    body.deathDate = ''
    body.deathPlace = ''
  }
  saving.value = true
  try {
    await props.onSave(body)
  }
  catch (err) {
    errors.value = apiFieldErrors(err)
    formError.value = apiErrorMessage(err, 'Gagal menyimpan')
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.gender { border: 0; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 8px 16px; }
.gender legend { padding: 0; margin-bottom: 4px; font-weight: 600; font-size: 0.9rem; }
.radio, .check { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; }
.radio input, .check input { width: 20px; height: 20px; accent-color: var(--accent); }
.grid2 { display: grid; gap: 12px; }
@media (min-width: 560px) { .grid2 { grid-template-columns: 1fr 1fr; } }
</style>
