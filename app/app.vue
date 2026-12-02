<template>
  <div>
    <AppHeader />
    <NuxtPage />
  </div>
</template>

<script setup lang="ts">
const config = useRuntimeConfig()
useHead({
  meta: config.public.allowIndexing ? [] : [{ name: 'robots', content: 'noindex, nofollow' }],
})
</script>
