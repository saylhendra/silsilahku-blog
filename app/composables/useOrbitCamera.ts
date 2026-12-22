import { clampNumber, nearestAngle, type OrbitCamera } from '#shared/utils/orbit-camera'

/** Camera distance limits; `max` depends on the size of the family and the screen. */
interface OrbitLimits { min: number, max: number }

const PITCH_MIN = -0.1
const PITCH_MAX = 1.3
/** Pointer travel (px) after which a press is a drag, not a tap. */
const DRAG_THRESHOLD = 6
/** Idle rotation speed in radians per second. */
const IDLE_SPEED = 0.12

/**
 * Orbit camera for the 3D chart: drag to rotate, pinch / wheel to zoom, smooth flights and an
 * optional idle rotation. The camera is a plain object (not reactive); `draw` is called once
 * per animation frame, and only while something moves.
 * @param stage The element that receives the pointer and wheel events.
 * @param draw Called with the camera whenever the picture must be redrawn.
 * @returns Camera controls.
 */
export function useOrbitCamera(stage: Ref<HTMLElement | null>, draw: (camera: OrbitCamera) => void) {
  const camera: OrbitCamera = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.35, distance: 1000 }
  const limits: OrbitLimits = { min: 300, max: 4000 }
  const spinning = ref(false)
  let goal: OrbitCamera | null = null
  let velocity = 0
  let frame = 0
  let last = 0
  let calmMotion: MediaQueryList | null = null
  const pointers = new Map<number, { x: number, y: number }>()
  let travelled = 0
  let dragged = false

  /** One animation step; schedules the next one only while the camera still moves. */
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    frame = 0
    if (goal) {
      const ease = 1 - Math.exp(-5 * dt)
      let left = 0
      for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'distance'] as const) {
        const delta = goal[key] - camera[key]
        camera[key] += delta * ease
        left = Math.max(left, Math.abs(delta) * (key === 'yaw' || key === 'pitch' ? 500 : 1))
      }
      if (left < 0.5) {
        Object.assign(camera, goal)
        goal = null
      }
    }
    else if (spinning.value) {
      camera.yaw += IDLE_SPEED * dt
    }
    else if (velocity && !pointers.size) {
      camera.yaw += velocity * dt
      velocity *= Math.exp(-4 * dt)
      if (Math.abs(velocity) < 0.02) velocity = 0
    }
    draw(camera)
    if (goal || spinning.value || (velocity && !pointers.size)) request()
  }

  /** Asks for a redraw on the next frame. */
  function request() {
    if (frame || !stage.value) return
    frame = requestAnimationFrame(tick)
  }

  /** Starts the loop after a pause, so the first step is not a jump. */
  function wake() {
    if (!frame) last = performance.now()
    request()
  }

  /** Moves the camera smoothly (directly when the user prefers reduced motion). */
  function flyTo(target: Partial<OrbitCamera>) {
    velocity = 0
    const next = { ...camera, ...goal, ...target }
    next.yaw = nearestAngle(camera.yaw, next.yaw)
    next.distance = clampNumber(next.distance, limits.min, limits.max)
    if (calmMotion?.matches) {
      Object.assign(camera, next)
      goal = null
    }
    else {
      goal = next
    }
    wake()
  }

  /** Changes the zoom by a factor (below 1 = closer). */
  function zoomBy(factor: number) {
    flyTo({ distance: (goal ?? camera).distance * factor })
  }

  /** Turns the idle rotation on or off. */
  function setSpinning(on: boolean) {
    spinning.value = on
    velocity = 0
    if (on) goal = null
    wake()
  }

  /** Zoom range for the current family and screen. */
  function setLimits(min: number, max: number) {
    limits.min = min
    limits.max = max
  }

  /** Stops all movement: the user takes over. */
  function takeOver() {
    spinning.value = false
    goal = null
    velocity = 0
  }

  /** Average distance of the active pointers to their centre (0 for one pointer). */
  function spread() {
    const [a, b] = [...pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  /** Starts a press. */
  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return
    if (!pointers.size) {
      travelled = 0
      dragged = false
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }

  /** Rotates with one pointer, zooms and tilts with two. */
  function onPointerMove(e: PointerEvent) {
    const before = pointers.get(e.pointerId)
    if (!before) return
    const dx = e.clientX - before.x
    const dy = e.clientY - before.y
    const oldSpread = spread()
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    travelled += Math.hypot(dx, dy)
    if (travelled < DRAG_THRESHOLD) return
    if (!dragged) {
      dragged = true
      takeOver()
      // Only now: capturing on press would swallow the tap on a person.
      stage.value?.setPointerCapture(e.pointerId)
    }
    const share = 1 / pointers.size
    camera.yaw -= dx * 0.006 * share
    camera.pitch = clampNumber(camera.pitch + dy * 0.004 * share, PITCH_MIN, PITCH_MAX)
    if (oldSpread > 0) {
      camera.distance = clampNumber(camera.distance * oldSpread / Math.max(1, spread()), limits.min, limits.max)
    }
    else {
      velocity = clampNumber(-dx * 0.006 * 60, -4, 4)
    }
    wake()
  }

  /** Ends a press; a fast drag keeps turning for a moment. */
  function onPointerUp(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return
    if (calmMotion?.matches || e.type === 'pointercancel') velocity = 0
    wake()
  }

  /** Swallows the click that follows a drag, so dragging never selects a person. */
  function onClickCapture(e: MouseEvent) {
    if (!dragged || e.detail === 0) return
    e.preventDefault()
    e.stopPropagation()
  }

  /**
   * Zooms on trackpad pinch, or on a plain wheel once the chart has focus. Otherwise, and at the
   * end of the zoom range, the page scrolls as usual.
   */
  function onWheel(e: WheelEvent) {
    const active = e.ctrlKey || stage.value?.contains(document.activeElement)
    if (!active) return
    const next = clampNumber(camera.distance * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), limits.min, limits.max)
    if (next === camera.distance && !e.ctrlKey) return
    e.preventDefault()
    takeOver()
    camera.distance = next
    wake()
  }

  onMounted(() => {
    calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const el = stage.value
    if (!el) return
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerUp)
    el.addEventListener('click', onClickCapture, true)
    el.addEventListener('wheel', onWheel, { passive: false })
  })
  onBeforeUnmount(() => cancelAnimationFrame(frame))

  return { camera, spinning, flyTo, zoomBy, setSpinning, setLimits, redraw: wake, prefersCalm: () => calmMotion?.matches === true }
}
