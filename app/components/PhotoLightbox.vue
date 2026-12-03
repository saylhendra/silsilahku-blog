<template>
  <dialog
    ref="dialogEl"
    class="lightbox"
    :aria-label="`Foto ${name}`"
    @pointerdown="onPointerDown"
    @click="onDialogClick"
    @close="onClosed"
  >
    <div class="lightbox-inner">
      <figure class="lightbox-body">
        <template v-if="isOpen">
          <img
            v-if="!failed"
            :src="url"
            :alt="`Foto ${name}`"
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
        <figcaption>{{ name }}</figcaption>
      </figure>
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
defineProps<{ url: string, name: string }>()
const emit = defineEmits<{ close: [] }>()
const dialogEl = ref<HTMLDialogElement | null>(null)
const isOpen = ref(false)
const failed = ref(false)
let pointerDownTarget: EventTarget | null = null

/** Open the photo as a modal dialog (focus trap, Esc to close, inert background). The image is rendered only from now on. */
function open() {
  const el = dialogEl.value
  if (!el || el.open) return
  failed.value = false
  pointerDownTarget = null
  isOpen.value = true
  el.showModal()
}

/** Close the dialog if it is open. Safe to call repeatedly. */
function close() {
  if (dialogEl.value?.open) dialogEl.value.close()
}

/** Dialog `close` event (button, Esc, backdrop, unmount): drop the image and tell the parent. */
function onClosed() {
  isOpen.value = false
  emit('close')
}

/**
 * Remember where a press started, so a drag that ends on the backdrop does not close the dialog.
 * @param event Pointer event from the dialog.
 */
function onPointerDown(event: PointerEvent) {
  pointerDownTarget = event.target
}

/**
 * Close only when the press and the release both landed on the dialog element itself,
 * i.e. on the backdrop (all content sits inside `.lightbox-inner`).
 * @param event Click event from the dialog.
 */
function onDialogClick(event: MouseEvent) {
  const el = dialogEl.value
  const pressedOnBackdrop = pointerDownTarget === el
  pointerDownTarget = null
  if (el && event.target === el && pressedOnBackdrop) close()
}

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
  display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-items: center; gap: 8px;
}
.lightbox-body {
  margin: 0; min-height: 0; max-width: 100%;
  display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-items: center; gap: 8px;
}
.lightbox-body img {
  display: block; max-width: 100%; max-height: 100%; min-height: 0;
  width: auto; height: auto; object-fit: contain;
}
.lightbox-body figcaption { font-weight: 600; text-align: center; overflow-wrap: anywhere; }
.lightbox-error { margin: 32px 16px; color: var(--text-muted); }
.lightbox-close { display: flex; min-width: 44px; min-height: 44px; }
</style>
