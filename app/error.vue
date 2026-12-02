<template>
  <div>
    <AppHeader />
    <main class="container page">
      <h1>{{ error?.status === 404 ? 'Halaman tidak ditemukan' : 'Terjadi kesalahan' }}</h1>
      <p class="muted">
        {{ error?.status === 404 ? 'Periksa kembali alamat yang dibuka.' : 'Silakan coba lagi beberapa saat lagi.' }}
      </p>
      <button
        class="btn btn-primary"
        @click="clearError({ redirect: '/' })"
      >
        Ke beranda
      </button>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{ error: NuxtError }>()
</script>
