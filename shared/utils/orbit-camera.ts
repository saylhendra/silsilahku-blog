import type { OrbitPoint, OrbitRing } from './chart-orbit'

/** Camera that looks at a target point from a distance. Angles in radians. */
export interface OrbitCamera extends OrbitPoint {
  /** Rotation around the vertical axis. */
  yaw: number
  /** Height angle: 0 = level with the target, positive = looking down. */
  pitch: number
  distance: number
}

/** Size of the drawing area in CSS pixels. */
export interface OrbitViewport { width: number, height: number }

/** A projected point: screen position plus size factor (1 = natural size, larger = closer). */
export interface ProjectedPoint { x: number, y: number, scale: number }

/** Points closer to the camera than this are not drawn. */
const NEAR = 60

/**
 * Focal length in pixels: a moderate perspective that adapts to the viewport.
 * @param viewport Size of the drawing area.
 * @returns Focal length; a target at this distance is shown at scale 1.
 */
export function focalLength(viewport: OrbitViewport): number {
  return Math.max(520, Math.min(viewport.width, viewport.height) * 1.4)
}

/**
 * Projects a chart point to the screen.
 * @param point The point in chart space.
 * @param camera The camera.
 * @param viewport Size of the drawing area.
 * @returns Screen position and scale, or null when the point is behind (or too near) the camera.
 */
export function projectPoint(point: OrbitPoint, camera: OrbitCamera, viewport: OrbitViewport): ProjectedPoint | null {
  const dx = point.x - camera.x
  const dy = point.y - camera.y
  const dz = point.z - camera.z
  const side = dx * Math.cos(camera.yaw) - dz * Math.sin(camera.yaw)
  const front = dx * Math.sin(camera.yaw) + dz * Math.cos(camera.yaw)
  const up = dy * Math.cos(camera.pitch) - front * Math.sin(camera.pitch)
  const depth = camera.distance - (dy * Math.sin(camera.pitch) + front * Math.cos(camera.pitch))
  if (depth < NEAR) return null
  const scale = focalLength(viewport) / depth
  return { x: viewport.width / 2 + side * scale, y: viewport.height / 2 - up * scale, scale }
}

/** Free space to keep at the edges of the viewport, in pixels; negative lets rings run off the sides. */
export interface OrbitMargin { side: number, vertical: number }

/**
 * Smallest camera distance at which every ring fits in the viewport, whatever the yaw.
 * @param rings The generation rings.
 * @param camera Target and pitch to use (yaw and distance are ignored).
 * @param viewport Size of the drawing area.
 * @param margin Free space at the edges.
 * @returns The distance.
 */
export function fitDistance(rings: readonly OrbitRing[], camera: OrbitCamera, viewport: OrbitViewport, margin: OrbitMargin): number {
  /** True when 24 sample points of every ring are inside the margins. */
  const fits = (distance: number) => rings.every(ring => Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).every((a) => {
    const p = projectPoint(
      { x: ring.radius * Math.sin(a), y: ring.y, z: ring.radius * Math.cos(a) },
      { ...camera, yaw: 0, distance }, viewport,
    )
    return p !== null
      && p.x >= margin.side && p.x <= viewport.width - margin.side
      && p.y >= margin.vertical && p.y <= viewport.height - margin.vertical
  }))
  let low = NEAR
  let high = 40_000
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (fits(mid)) high = mid
    else low = mid
  }
  return high
}

/**
 * Camera that shows the whole family as large as possible: tries target heights between the
 * lowest and the highest ring and keeps the one that needs the least distance.
 * @param rings The generation rings.
 * @param pitch Height angle of the camera.
 * @param viewport Size of the drawing area.
 * @param margin Free space at the edges.
 * @returns The camera, with yaw 0.
 */
export function overviewCamera(rings: readonly OrbitRing[], pitch: number, viewport: OrbitViewport, margin: OrbitMargin): OrbitCamera {
  const bottom = Math.min(0, ...rings.map(r => r.y))
  const options = Array.from({ length: 17 }, (_, i) => {
    const camera = { x: 0, y: bottom * i / 16, z: 0, yaw: 0, pitch, distance: 0 }
    return { ...camera, distance: fitDistance(rings, camera, viewport, margin) }
  })
  return options.reduce((best, option) => option.distance < best.distance ? option : best)
}

/**
 * The angle equal to `target` (modulo a full turn) that is nearest to `current`, so the camera
 * always takes the short way round.
 * @param current Current angle in radians.
 * @param target Wanted angle in radians.
 * @returns `target` plus a whole number of turns.
 */
export function nearestAngle(current: number, target: number): number {
  return target + Math.round((current - target) / (Math.PI * 2)) * Math.PI * 2
}

/**
 * Keeps a value inside a range.
 * @param value The value.
 * @param min Lower limit.
 * @param max Upper limit.
 * @returns The limited value.
 */
export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
