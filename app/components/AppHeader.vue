<template>
  <header class="app-header">
    <div class="container bar">
      <NuxtLink
        to="/"
        class="brand"
        aria-label="Silsilahku, ke beranda"
      >
        <img
          src="/silsilahku.png"
          alt=""
          width="36"
          height="36"
        >
        <span>Silsilahku</span>
      </NuxtLink>
      <nav class="nav">
        <template v-if="loggedIn">
          <NuxtLink
            v-if="user?.role === 'admin'"
            to="/admin"
            class="nav-link"
          >Admin</NuxtLink>
          <button
            class="nav-link"
            type="button"
            @click="logout"
          >
            Keluar
          </button>
        </template>
        <NuxtLink
          v-else-if="route.path !== '/masuk'"
          :to="{ path: '/masuk', query: { redirect: route.fullPath } }"
          class="nav-link"
        >Masuk</NuxtLink>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
const { loggedIn, user, clear } = useUserSession()
const route = useRoute()

async function logout() {
  await $fetch('/api/v1/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/')
}
</script>

<style scoped>
.app-header {
  position: sticky; top: 0; z-index: 10;
  background: color-mix(in srgb, var(--surface) 95%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--border);
  padding-top: env(safe-area-inset-top);
}
.bar { display: flex; align-items: center; justify-content: space-between; min-height: 64px; }
.brand { color: var(--accent); display: flex; align-items: center; gap: 8px; font-weight: 700; text-decoration: none; font-size: 1.3rem; font-family: Georgia, serif; }
.nav { display: flex; gap: 4px; }
.nav-link {
  min-height: 44px; padding: 0 12px; display: inline-flex; align-items: center;
  background: none; border: 0; font: inherit; color: var(--text); text-decoration: none; cursor: pointer; font-weight: 600;
}
.nav-link:hover { color: var(--accent); background: var(--bg-alt); border-radius: 12px; }
.nav a:last-child { padding: 0 20px; background: var(--accent); color: var(--accent-text); border-radius: 12px; }
@media (max-width: 380px) { .nav-link { padding: 0 6px; } .brand { font-size: 1.1rem; } }
</style>
