<template>
  <main class="container page narrow">
    <h1>Masuk</h1>
    <p class="muted">
      Khusus anggota keluarga yang sudah diundang.
    </p>
    <form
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
        <span>Email</span>
        <input
          v-model="email"
          class="input"
          type="email"
          autocomplete="username"
          inputmode="email"
          required
        >
      </label>
      <label class="field">
        <span>Kata sandi</span>
        <input
          v-model="password"
          class="input"
          type="password"
          autocomplete="current-password"
          required
        >
      </label>
      <button
        class="btn btn-primary btn-block"
        type="submit"
        :disabled="busy"
      >
        {{ busy ? 'Memproses…' : 'Masuk' }}
      </button>
    </form>
    <p class="small muted">
      Belum punya akun? Minta tautan undangan ke admin keluarga.
    </p>
  </main>
</template>

<script setup lang="ts">
const route = useRoute()
const { fetch: refreshSession } = useUserSession()
const email = ref('')
const password = ref('')
const message = ref('')
const busy = ref(false)

/** Only allow redirects to paths inside this site. */
function safeRedirect(v: unknown) {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : '/'
}

async function submit() {
  message.value = ''
  busy.value = true
  try {
    await $fetch('/api/v1/auth/login', { method: 'POST', body: { email: email.value, password: password.value } })
    await refreshSession()
    await navigateTo(safeRedirect(route.query.redirect))
  }
  catch (err) {
    message.value = apiErrorMessage(err, 'Gagal masuk')
  }
  finally {
    busy.value = false
  }
}
</script>

<style scoped>
.narrow { max-width: 440px; }
</style>
