<template>
  <dialog
    ref="dialogEl"
    class="lightbox"
    :aria-label="`Foto ${caption}`"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @click="onDialogClick"
    @keydown="onKeydown"
    @close="onClosed"
  >
    <div class="lightbox-inner">
      <figure class="lightbox-body">
        <template v-if="isOpen && current">
          <img
            v-if="!failed"
            :key="current.url"
            :src="current.url"
            :alt="current.alt"
            draggable="false"
            @error="failed = true"
          >
          <p
            v-else
            class="lightbox-error"
            role="status"
          >
            Foto tidak dapat dimuat.
          </p>
        </template>
        <figcaption>{{ caption }}</figcaption>
      </figure>
      <div
        v-if="list.length > 1"
        class="lightbox-nav"
      >
        <button
          type="button"
          class="btn lightbox-step"
          aria-label="Foto sebelumnya"
          :disabled="index === 0"
          @click="go(-1)"
        >
          ‹
        </button>
        <p
          class="small muted lightbox-count"
          aria-live="polite"
        >
          {{ index + 1 }} / {{ list.length }}
        </p>
        <button
          type="button"
          class="btn lightbox-step"
          aria-label="Foto berikutnya"
          :disabled="index === list.length - 1"
          @click="go(1)"
        >
          ›
        </button>
      </div>
      <button
        type="button"
        class="btn lightbox-close"
        @click="close"
      >
        Tutup
      </button>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import type { LightboxItem } from '#shared/types/photo'
import { neighbourIndexes } from '#shared/utils/photo'

/**
 * Either a single photo (`url` + `name`, the original API) or a list (`items`) to slide through.
 * `name` is the caption; with `items` and no `name`, the current item's `alt` is the caption.
 */
const props = defineProps<{ url?: string, name?: string, items?: LightboxItem[] }>()
const emit = defineEmits<{ close: [] }>()
const dialogEl = ref<HTMLDialogElement | null>(null)
const isOpen = ref(false)
const failed = ref(false)
const index = ref(0)
/** Min horizontal travel (px) for a swipe. */
const SWIPE_PX = 50
let pointerDownTarget: EventTarget | null = null
let pointerStart: { x: number, y: number } | null = null
let swiped = false

const list = computed<LightboxItem[]>(() => {
  if (props.items?.length) return props.items
  return props.url ? [{ url: props.url, alt: `Foto ${props.name ?? ''}`.trim() }] : []
})
const current = computed(() => list.value[index.value] ?? null)
const caption = computed(() => props.name ?? current.value?.alt ?? '')

/**
 * Open the photos as a modal dialog (focus trap, Esc to close, inert background). Images are rendered only from now on.
 * @param startIndex The photo to show first; clamped to the list.
 */
function open(startIndex = 0) {
  const el = dialogEl.value
  if (!el || el.open) return
  index.value = Math.min(Math.max(0, Math.trunc(startIndex) || 0), Math.max(0, list.value.length - 1))
  failed.value = false
  pointerDownTarget = null
  pointerStart = null
  swiped = false
  isOpen.value = true
  el.showModal()
}

/** Close the dialog if it is open. Safe to call repeatedly. */
function close() {
  if (dialogEl.value?.open) dialogEl.value.close()
}

/**
 * Move to the previous (-1) or next (+1) photo. Stops at both ends (no wrap).
 * @param step -1 or +1.
 */
function go(step: number) {
  const next = index.value + step
  if (next < 0 || next >= list.value.length) return
  index.value = next
  failed.value = false
}

/** Dialog `close` event (button, Esc, backdrop, unmount): drop the image and tell the parent. */
function onClosed() {
  isOpen.value = false
  emit('close')
}

/**
 * ArrowLeft / ArrowRight slide between photos.
 * @param event Keyboard event from the dialog.
 */
function onKeydown(event: KeyboardEvent) {
  if (list.value.length < 2) return
  if (event.key === 'ArrowLeft') go(-1)
  else if (event.key === 'ArrowRight') go(1)
  else return
  event.preventDefault()
}

/**
 * Remember where a press started: for the backdrop-close rule and for swipe detection.
 * @param event Pointer event from the dialog.
 */
function onPointerDown(event: PointerEvent) {
  pointerDownTarget = event.target
  pointerStart = { x: event.clientX, y: event.clientY }
  swiped = false
}

/**
 * A mostly horizontal move of at least SWIPE_PX is a swipe: right = previous, left = next.
 * @param event Pointer event from the dialog.
 */
function onPointerUp(event: PointerEvent) {
  const start = pointerStart
  pointerStart = null
  if (!start || list.value.length < 2) return
  const dx = event.clientX - start.x
  const dy = event.clientY - start.y
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) <= Math.abs(dy)) return
  swiped = true
  go(dx > 0 ? -1 : 1)
}

/**
 * Close only when the press and the release both landed on the dialog element itself,
 * i.e. on the backdrop (all content sits inside `.lightbox-inner`), and it was not a swipe.
 * @param event Click event from the dialog.
 */
function onDialogClick(event: MouseEvent) {
  const el = dialogEl.value
  const pressedOnBackdrop = pointerDownTarget === el
  pointerDownTarget = null
  if (swiped) {
    swiped = false
    return
  }
  if (el && event.target === el && pressedOnBackdrop) close()
}

/** Loads the next and previous photo into the browser cache while one is on screen, so sliding shows them at once. */
watch([isOpen, current], () => {
  if (!isOpen.value) return
  for (const i of neighbourIndexes(index.value, list.value.length)) new Image().src = list.value[i]!.url
}, { flush: 'post' }) // after render, so the photo on screen is requested first

onBeforeUnmount(close)
defineExpose({ open, close })
</script>

<style scoped>
.lightbox {
  box-sizing: border-box; padding: 0; margin: auto;
  border: 1px solid var(--border); border-radius: var(--radius);
  background: var(--bg); color: var(--text);
  width: fit-content; max-width: min(96vw, 1056px);
  max-height: 96vh; max-height: 96dvh;
  overflow-x: hidden; overflow-y: auto;
  overscroll-behavior: contain;
}
.lightbox::backdrop { background: rgb(0 0 0 / 70%); }
.lightbox[open] { display: flex; flex-direction: column; }
.lightbox-inner {
  flex: 1 1 auto; min-height: 0; box-sizing: border-box; padding: 16px;
  display: grid; grid-template-rows: minmax(0, 1fr) auto auto; justify-items: center; gap: 8px;
}
.lightbox-body {
  margin: 0; min-height: 0; max-width: 100%;
  display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-items: center; gap: 8px;
  touch-action: pan-y;
}
.lightbox-body img {
  display: block; max-width: 100%; max-height: 100%; min-height: 0;
  width: auto; height: auto; object-fit: contain;
  user-select: none; -webkit-user-drag: none;
}
.lightbox-body figcaption { font-weight: 600; text-align: center; overflow-wrap: anywhere; }
.lightbox-error { margin: 32px 16px; color: var(--text-muted); }
.lightbox-nav { display: flex; align-items: center; gap: 12px; }
.lightbox-count { margin: 0; min-width: 4em; text-align: center; }
.lightbox-step { min-width: 44px; min-height: 44px; font-size: 1.4em; line-height: 1; justify-content: center; }
.lightbox-step:disabled { opacity: 0.4; cursor: not-allowed; }
.lightbox-close { display: flex; min-width: 44px; min-height: 44px; }
</style>
