<template>
  <div class="loading card">
    <p role="status">
      {{ message }}
    </p>
    <div aria-hidden="true">
      <div
        v-for="row in 3"
        :key="row"
        class="placeholder-row"
      >
        <span class="circle shimmer" />
        <div class="lines">
          <span class="line shimmer" />
          <span class="line short shimmer" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ message: string }>()
</script>

<style scoped>
.loading p { margin: 0 0 12px; font-weight: 600; }
.placeholder-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; }
.circle { width: 40px; height: 40px; border-radius: 50%; flex: none; }
.lines { flex: 1; }
.line { display: block; width: 64%; max-width: 20rem; height: .85rem; border-radius: 4px; }
.short { margin-top: 8px; width: 40%; height: .65rem; }
.shimmer { background: var(--bg-alt); }
@media (prefers-reduced-motion: no-preference) {
  .shimmer {
    background: linear-gradient(100deg, var(--bg-alt) 35%, var(--surface) 50%, var(--bg-alt) 65%);
    background-size: 240% 100%;
    animation: shimmer 2s ease-in-out infinite;
  }
}
@keyframes shimmer { from { background-position: 100% 0; } to { background-position: -100% 0; } }
</style>
