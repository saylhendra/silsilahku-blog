<template>
  <form
    class="stack"
    novalidate
    @submit.prevent="submit"
  >
    <label class="field">
      <span>Nama pohon keluarga *</span>
      <input
        v-model="name"
        class="input"
        maxlength="120"
        autocomplete="off"
        placeholder="mis. Keluarga Besar Mbah Contoh"
      >
      <p
        v-if="errors.name"
        class="field-error"
      >{{ errors.name }}</p>
    </label>
    <template v-if="!rootPerson">
      <label class="field">
        <span>Nama lengkap leluhur utama (generasi 1) *</span>
        <input
          v-model="root.fullName"
          class="input"
          maxlength="120"
          autocomplete="off"
        >
        <p
          v-if="errors['root.fullName']"
          class="field-error"
        >{{ errors['root.fullName'] }}</p>
      </label>
      <label class="field">
        <span>Nama panggilan</span>
        <input
          v-model="root.nickname"
          class="input"
          maxlength="60"
          autocomplete="off"
        >
      </label>
      <label class="field">
        <span>Jenis kelamin *</span>
        <select
          v-model="root.gender"
          class="input"
        >
          <option value="L">Laki-laki</option>
          <option value="P">Perempuan</option>
        </select>
      </label>
    </template>
    <p
      v-if="message"
      class="field-error"
      role="alert"
    >
      {{ message }}
    </p>
    <button
      class="btn btn-primary"
      type="submit"
      :disabled="saving"
    >
      {{ saving ? 'Menyimpan…' : 'Buat pohon keluarga' }}
    </button>
  </form>
</template>

<script setup lang="ts">
import type { PersonView } from '#shared/types/family'

/** Creates a tree, then opens it. With `rootPerson` it starts from that person; without, a new root person is recorded. */
const props = defineProps<{ rootPerson?: PersonView }>()

const name = ref(props.rootPerson ? `Keluarga Besar ${props.rootPerson.nickname || props.rootPerson.fullName}`.slice(0, 120) : '')
const root = reactive({ fullName: '', nickname: '', gender: 'L' })
const errors = ref<Record<string, string>>({})
const message = ref('')
const saving = ref(false)

/** Sends the form; field errors from the server are shown next to their input. */
async function submit() {
  errors.value = {}
  message.value = ''
  saving.value = true
  try {
    const start = props.rootPerson ? { rootPersonId: props.rootPerson.id } : { root }
    const res = await $fetch<{ data: { slug: string } }>('/api/v1/families', { method: 'POST', body: { name: name.value, ...start } })
    await navigateTo(`/k/${res.data.slug}`)
  }
  catch (err) {
    errors.value = apiFieldErrors(err)
    message.value = apiErrorMessage(err, 'Gagal menyimpan')
  }
  finally {
    saving.value = false
  }
}
</script>
