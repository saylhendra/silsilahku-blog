<template>
  <ul
    v-if="items.length"
    class="gallery"
    :aria-label="name"
  >
    <li
      v-for="(item, i) in items"
      :key="item.url"
    >
      <button
        :ref="el => setButton(el, i)"
        type="button"
        class="gallery-thumb"
        :aria-label="`Perbesar ${item.alt}`"
        @click="openAt(i)"
      >
        <img
          :src="item.url"
          alt=""
          loading="lazy"
          decoding="async"
        >
      </button>
    </li>
  </ul>
  <PhotoLightbox
    ref="lightbox"
    :items="items"
    :name="name"
    @close="restoreFocus"
  />
</template>

<script setup lang="ts">
import type { LightboxItem } from '#shared/types/photo'

/** Thumbnail grid; each thumbnail opens the lightbox at that photo. `name` is the lightbox caption. */
defineProps<{ items: LightboxItem[], name: string }>()
const lightbox = ref<{ open: (startIndex?: number) => void } | null>(null)
const buttons: (HTMLButtonElement | null)[] = []
let lastIndex = 0

/**
 * Keeps the thumbnail buttons by index, for focus return.
 * @param el The element Vue passes to the function ref (null on unmount).
 * @param i The thumbnail index.
 */
function setButton(el: unknown, i: number) {
  buttons[i] = el instanceof HTMLButtonElement ? el : null
}

/**
 * Opens the lightbox at a photo.
 * @param i The thumbnail index.
 */
function openAt(i: number) {
  lastIndex = i
  lightbox.value?.open(i)
}

/** After the lightbox closes, focus returns to the thumbnail that opened it. */
function restoreFocus() {
  buttons[lastIndex]?.focus()
}
</script>

<style scoped>
.gallery {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px;
}
.gallery-thumb {
  display: block; width: 100%; aspect-ratio: 1; min-height: 44px; padding: 0; margin: 0;
  border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden;
  background: var(--bg-alt); cursor: zoom-in;
}
.gallery-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.gallery-thumb:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
