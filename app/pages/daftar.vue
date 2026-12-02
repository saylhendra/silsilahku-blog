<template>
  <main class="container page narrow">
    <h1>Daftar akun</h1>
    <p
      v-if="!token"
      class="alert"
    >
      Tautan undangan tidak lengkap. Minta tautan baru ke admin keluarga.
    </p>
    <form
      v-else
      class="stack card"
      novalidate
      @submit.prevent="submit"
    >
      <p
        v-if="message"
        class="alert"
        role="alert"
      >
        {{ message }}
      </p>
      <label class="field">
        <span>Nama</span>
        <input
          v-model="name"
          class="input"
          autocomplete="name"
          required
          maxlength="120"
        >
        <p
          v-if="errors.name"
          class="field-error"
        >{{ errors.name }}</p>
      </label>
      <label class="field">
        <span>Email</span>
        <input
          v-model="email"
          class="input"
          type="email"
          autocomplete="email"
          inputmode="email"
          required
        >
        <p
          v-if="errors.email"
          class="field-error"
        >{{ errors.email }}</p>
      </label>
      <label class="field">
        <span>Kata sandi (min. 10 karakter)</span>
        <input
          v-model="password"
          class="input"
          type="password"
          autocomplete="new-password"
          minlength="10"
          required
        >
        <p
          v-if="errors.password"
          class="field-error"
        >{{ errors.password }}</p>
      </label>
      <button
        class="btn btn-primary btn-block"
        type="submit"
        :disabled="busy"
      >
        {{ busy ? 'Memproses…' : 'Daftar' }}
      </button>
    </form>
  </main>
</template>

<script setup lang="ts">
const route = useRoute()
const { fetch: refreshSession } = useUserSession()
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const name = ref('')
const email = ref('')
const password = ref('')
const message = ref('')
const errors = ref<Record<string, string>>({})
const busy = ref(false)

// Keep the invite token out of the Referer header sent to other sites.
useHead({ meta: [{ name: 'referrer', content: 'no-referrer' }] })

async function submit() {
  message.value = ''
  errors.value = {}
  busy.value = true
  try {
    await $fetch('/api/v1/auth/register', { method: 'POST', body: { token: token.value, name: name.value, email: email.value, password: password.value } })
    await refreshSession()
    await navigateTo('/', { replace: true })
  }
  catch (err) {
    errors.value = apiFieldErrors(err)
    message.value = apiErrorMessage(err, 'Gagal mendaftar')
  }
  finally {
    busy.value = false
  }
}
</script>

<style scoped>
.narrow { max-width: 440px; }
</style>
