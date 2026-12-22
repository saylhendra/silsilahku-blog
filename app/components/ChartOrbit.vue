<template>
  <div class="orbit">
    <div class="frame">
      <div
        ref="stage"
        class="stage"
        tabindex="-1"
        role="group"
        aria-label="Bagan silsilah 3D. Pakai tombol panah untuk berpindah antar kerabat."
        @keydown="onKey"
      >
        <canvas
          ref="canvas"
          aria-hidden="true"
        />
        <button
          v-for="person in layout.people"
          :key="person.index"
          :ref="el => setToken(person.index, el)"
          type="button"
          class="token"
          :class="{ spouse: person.isSpouse, reference: person.isReference, selected: person.index === selected }"
          :tabindex="person.index === (selected ?? 0) ? 0 : -1"
          :aria-pressed="person.index === selected"
          :aria-label="spokenLabel(person)"
          @click="select(person.index)"
        >
          <PersonAvatar
            :person="{ ...person.card, hasPhoto: showPhoto && person.card.hasPhoto }"
            size="chart"
          />
          <span class="label">
            <span class="name">{{ chartCardName(person.card) }}</span>
            <span
              v-for="line in chartLabelLines(person.card, person.isSpouse)"
              :key="line"
              class="extra"
            >{{ line }}</span>
          </span>
        </button>
      </div>
      <div class="tools">
        <button
          type="button"
          class="btn tool"
          aria-label="Perbesar"
          @click="zoomBy(0.75)"
        >
          +
        </button>
        <button
          type="button"
          class="btn tool"
          aria-label="Perkecil"
          @click="zoomBy(1.33)"
        >
          −
        </button>
        <button
          type="button"
          class="btn tool wide"
          :aria-pressed="spinning"
          @click="setSpinning(!spinning)"
        >
          {{ spinning ? 'Jeda' : 'Putar' }}
        </button>
        <button
          type="button"
          class="btn tool wide"
          @click="overview()"
        >
          Lihat semua
        </button>
      </div>
    </div>
    <ChartOrbitPanel
      :people="layout.people"
      :selected="selected"
      :tour="tour"
      :slug="slug"
      :show-photo="showPhoto"
      @select="selectFromPanel"
    />
  </div>
</template>

<script setup lang="ts">
import type { ChartNode } from '#shared/utils/chart'
import { chartCardName, chartLabelLines } from '#shared/utils/chart-view'
import { layoutOrbit, orbitNeighbor, orbitRelated, orbitTour, type OrbitDirection, type OrbitPerson } from '#shared/utils/chart-orbit'
import { clampNumber, focalLength, overviewCamera, projectPoint, type OrbitCamera } from '#shared/utils/orbit-camera'
import { depthOpacity, drawOrbit, readOrbitColors, type OrbitColors } from '~/utils/draw-orbit'

const props = defineProps<{ chart: ChartNode, slug: string, showPhoto: boolean }>()

const stage = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const selected = ref<number | null>(null)
const layout = computed(() => layoutOrbit(props.chart))
const tour = computed(() => orbitTour(layout.value.people))
const related = computed(() => selected.value === null ? null : orbitRelated(layout.value.people, selected.value))

const viewport = { width: 0, height: 0 }
const tokens: (HTMLElement | null)[] = []
let colors: OrbitColors | null = null
let observer: ResizeObserver | null = null
let darkMode: MediaQueryList | null = null

const { camera, spinning, flyTo, zoomBy, setSpinning, setLimits, redraw, prefersCalm } = useOrbitCamera(stage, draw)

/** Screen reader text of a person: name, role, generation, then the label lines. */
function spokenLabel({ card, isSpouse }: OrbitPerson) {
  const role = isSpouse ? ['pasangan'] : []
  return [chartCardName(card), ...role, `generasi ${card.generation}`, ...chartLabelLines(card, isSpouse)].join(', ')
}

/** Keeps the button element of a person; positions are written to it directly, per frame. */
function setToken(index: number, el: unknown) {
  tokens[index] = el as HTMLElement | null
}

/** Draws one frame: lines on the canvas, then every person at the projected place. */
function draw(camera: OrbitCamera) {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !colors || !viewport.width) return
  drawOrbit(ctx, layout.value, camera, viewport, colors, related.value)
  const reference = focalLength(viewport) / camera.distance
  for (const person of layout.value.people) {
    const el = tokens[person.index]
    if (!el) continue
    const p = projectPoint(person, camera, viewport)
    el.style.visibility = p ? 'visible' : 'hidden'
    if (!p) continue
    const scale = clampNumber(p.scale, 0.45, 1.5)
    const highlighted = related.value?.has(person.index) ?? false
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${scale.toFixed(3)})`
    // Labels of relatives shrink less than the photos, so they stay readable further away.
    el.style.setProperty('--label-scale', (highlighted ? clampNumber(0.95 / scale, 1, 1.6) : 1).toFixed(3))
    el.style.zIndex = String(Math.round(p.scale * 1000) + (highlighted ? 5000 : 0))
    el.style.opacity = highlighted ? '1' : (depthOpacity(p.scale, reference) * (related.value ? 0.35 : 1)).toFixed(2)
    // Names only where they can be read: near the camera, or just the relatives of the selection.
    el.classList.toggle('far', !highlighted && (related.value !== null || p.scale < 0.55))
  }
}

/** True on phone-sized frames. */
const isNarrow = () => viewport.width < 600

/**
 * Camera that shows the whole family. On a phone the rings may run off the sides (turning the
 * chart brings everyone past), otherwise the photos would be too small to recognise.
 */
function wholeFamily() {
  const side = isNarrow() ? -viewport.width * 0.3 : 48
  const { x, y, z, pitch, distance } = overviewCamera(layout.value.rings, 0.3, viewport, { side, vertical: 56 })
  return { x, y, z, pitch, distance }
}

/** Clears the selection and shows the whole family again. */
function overview() {
  selected.value = null
  flyTo(wholeFamily())
}

/** Selects a person and flies the camera to them. */
function select(index: number) {
  const person = layout.value.people[index]
  if (!person) return
  spinning.value = false
  selected.value = index
  // With children: look a little lower and from further away, so their labels fit in the frame.
  const [drop, distance] = person.children.length ? [105, isNarrow() ? 1.85 : 1.5] : [50, isNarrow() ? 1.6 : 1.15]
  flyTo({
    x: person.x, y: person.y - drop, z: person.z,
    // The root couple stands around the centre: look at them side by side.
    yaw: person.level === 0 ? 0 : person.angle,
    pitch: 0.3,
    distance: focalLength(viewport) * distance,
  })
}

/** Selects a person from the panel and makes sure the chart is on screen (phones: panel below). */
function selectFromPanel(index: number) {
  select(index)
  stage.value?.scrollIntoView({ block: 'nearest', behavior: prefersCalm() ? 'auto' : 'smooth' })
}

const directions: Record<string, OrbitDirection> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

/** Arrow keys walk to a relative and move the focus along; Escape shows everyone. */
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && selected.value !== null) return overview()
  const direction = directions[e.key]
  if (!direction) return
  e.preventDefault()
  const next = selected.value === null ? 0 : orbitNeighbor(layout.value.people, selected.value, direction)
  select(next)
  tokens[next]?.focus({ preventScroll: true })
}

/** Matches the canvas to the element size and sharpness of the screen. */
function resize() {
  const el = stage.value
  const c = canvas.value
  if (!el || !c || !el.clientWidth) return
  const widthChanged = viewport.width > 0 && viewport.width !== el.clientWidth
  viewport.width = el.clientWidth
  viewport.height = el.clientHeight
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  c.width = viewport.width * ratio
  c.height = viewport.height * ratio
  c.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0)
  setLimits(focalLength(viewport) * 0.6, Math.max(wholeFamily().distance * 1.3, focalLength(viewport) * 1.5))
  if (widthChanged && selected.value === null) flyTo(wholeFamily())
  redraw()
}

/** Re-reads the colours after a light / dark switch. */
function recolor() {
  if (stage.value) colors = readOrbitColors(stage.value)
  redraw()
}

onMounted(() => {
  darkMode = window.matchMedia('(prefers-color-scheme: dark)')
  darkMode.addEventListener('change', recolor)
  resize()
  recolor()
  Object.assign(camera, wholeFamily())
  setSpinning(!prefersCalm())
  observer = new ResizeObserver(resize)
  if (stage.value) observer.observe(stage.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  darkMode?.removeEventListener('change', recolor)
})

watch(layout, () => nextTick(overview))
</script>

<style scoped>
.orbit { display: grid; gap: 12px; }
.frame { position: relative; min-width: 0; }
.stage {
  /* `clip`, not `hidden`: focusing a person outside the frame must not scroll the stage. */
  /* `isolate` keeps the depth order of the people below the buttons and the sticky page header. */
  position: relative; isolation: isolate; overflow: hidden; overflow: clip; height: clamp(380px, 62svh, 720px);
  border: 1px solid var(--border); border-radius: var(--radius);
  background: radial-gradient(ellipse at 50% 35%, var(--surface), var(--bg-alt));
  /* Vertical swipes scroll the page; sideways swipes and pinches reach the chart. */
  scroll-margin: 76px 0 12px;
  touch-action: pan-y; user-select: none; -webkit-user-select: none; cursor: grab;
}
.stage:active { cursor: grabbing; }
.stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
/* A zero-size anchor at the projected point; the avatar is centred on it, the name hangs below. */
.token {
  --chart-avatar: 68px;
  position: absolute; left: -34px; top: -34px; width: 68px; height: 68px; padding: 0;
  border: 0; border-radius: 50%; background: none; color: var(--text); font: inherit;
  cursor: pointer; will-change: transform; visibility: hidden;
}
.token :deep(.avatar) {
  background-color: var(--surface); border: 3px solid var(--accent);
  box-shadow: 0 10px 18px rgb(0 0 0 / 22%);
}
.token.spouse :deep(.avatar) { border-color: var(--border); }
.token.reference :deep(.avatar) { border-style: dashed; }
.token.selected :deep(.avatar) { outline: 4px solid var(--accent); outline-offset: 3px; }
.token :deep(img) { pointer-events: none; }
.label {
  position: absolute; left: 50%; top: calc(100% + 5px); width: max-content;
  /* Never wider on screen than the space between two people. */
  max-width: calc(112px / var(--label-scale, 1));
  padding: 2px 5px; transform: translateX(-50%) scale(var(--label-scale, 1)); transform-origin: top; border-radius: 8px;
  background: var(--surface); box-shadow: 0 1px 4px rgb(0 0 0 / 14%);
  font-size: 12.5px; line-height: 1.25; text-align: center; overflow-wrap: anywhere;
}
.name {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;
  font-weight: 600;
}
.extra { display: block; font-size: 12px; }
.token.selected .label { background: var(--accent); color: var(--accent-text); }
.token.far .label { display: none; }
.tools { position: absolute; right: 10px; top: 10px; z-index: 1; display: flex; gap: 6px; }
.tool { min-width: 44px; min-height: 44px; padding: 0 10px; }
.tool.wide { padding: 0 12px; }
/* Phones: buttons below the chart, so they do not cover the lowest generation. */
@media (max-width: 599px) { .tools { position: static; justify-content: center; margin-top: 8px; } }
@media (min-width: 900px) {
  .orbit { grid-template-columns: minmax(0, 1fr) 320px; }
}
</style>
