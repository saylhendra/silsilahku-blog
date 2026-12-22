import type { OrbitLayout, OrbitPoint } from '#shared/utils/chart-orbit'
import { clampNumber, projectPoint, type OrbitCamera, type OrbitViewport } from '#shared/utils/orbit-camera'

/** Canvas colours, read from the CSS tokens so light and dark mode both work. */
export interface OrbitColors { line: string, strong: string, ring: string, text: string }

/**
 * Reads the chart colours from the CSS custom properties of an element.
 * @param el An element inside the page.
 * @returns The colours.
 */
export function readOrbitColors(el: Element): OrbitColors {
  const css = getComputedStyle(el)
  /** Value of one CSS token. */
  const token = (name: string) => css.getPropertyValue(name).trim()
  return { line: token('--text-muted'), strong: token('--accent'), ring: token('--accent'), text: token('--text-muted') }
}

/**
 * How visible something is, from its size on screen relative to the camera target:
 * near = 1, far away fades out, which gives the chart its depth.
 * @param scale Projected scale of the point.
 * @param reference Scale at the camera target.
 * @returns Opacity between 0.25 and 1.
 */
export function depthOpacity(scale: number, reference: number): number {
  return clampNumber((scale / reference - 0.55) / 0.4, 0.25, 1)
}

/** Points of a smooth curve that leaves the parents downward and reaches the child from above. */
function curve(from: OrbitPoint, to: OrbitPoint): OrbitPoint[] {
  const middle = (from.y + to.y) / 2
  return Array.from({ length: 15 }, (_, i) => {
    const t = i / 14
    const u = 1 - t
    // Cubic Bezier; both control points sit at half height, right below / above the ends.
    const a = u * u * u + 3 * u * u * t
    const b = 3 * u * t * t + t * t * t
    return {
      x: from.x * a + to.x * b,
      y: from.y * u * u * u + middle * 3 * u * t + to.y * t * t * t,
      z: from.z * a + to.z * b,
    }
  })
}

/**
 * Draws the generation rings and the connector lines behind the people.
 * @param ctx Canvas context, already scaled to CSS pixels.
 * @param layout The 3D layout.
 * @param camera The camera.
 * @param viewport Size of the canvas in CSS pixels.
 * @param colors Colours from `readOrbitColors`.
 * @param related Highlighted people; null when nobody is selected.
 */
export function drawOrbit(
  ctx: CanvasRenderingContext2D,
  layout: OrbitLayout,
  camera: OrbitCamera,
  viewport: OrbitViewport,
  colors: OrbitColors,
  related: ReadonlySet<number> | null,
) {
  ctx.clearRect(0, 0, viewport.width, viewport.height)
  const reference = projectPoint(camera, camera, viewport)?.scale ?? 1
  /** Adds the projected points to the current path; false when a point is behind the camera. */
  const trace = (points: readonly OrbitPoint[]) => {
    ctx.beginPath()
    return points.every((point, i) => {
      const p = projectPoint(point, camera, viewport)
      if (!p) return false
      if (i === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
      return true
    })
  }

  // Lowest ring first, so the discs stack like glass plates.
  for (const ring of [...layout.rings].reverse()) {
    const radius = ring.radius + 46
    /** Point on the edge of the plate. */
    const edge = (angle: number) => ({ x: radius * Math.sin(angle), y: ring.y - 34, z: radius * Math.cos(angle) })
    if (trace(Array.from({ length: 73 }, (_, i) => edge(i * Math.PI / 36)))) {
      ctx.fillStyle = colors.ring
      ctx.strokeStyle = colors.ring
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.05
      ctx.fill()
      ctx.globalAlpha = 0.3
      ctx.stroke()
    }
    const label = projectPoint(edge(camera.yaw - Math.PI / 2), camera, viewport)
    if (label) {
      ctx.globalAlpha = 0.9
      ctx.fillStyle = colors.text
      ctx.font = '600 12px system-ui, sans-serif'
      const text = `Generasi ${ring.generation}`
      // Keep the label readable when the plate is wider than the screen.
      ctx.fillText(text, Math.max(10, label.x - ctx.measureText(text).width - 8), label.y + 4)
    }
  }

  for (const link of layout.links) {
    const child = link.people[link.people.length - 1]!
    const strong = related !== null && related.has(child) && link.people.some(i => i !== child && related.has(i))
    if (!trace(link.kind === 'child' ? curve(link.from, link.to) : [link.from, link.to])) continue
    const scale = projectPoint(link.to, camera, viewport)?.scale ?? reference
    ctx.strokeStyle = strong ? colors.strong : colors.line
    ctx.lineWidth = clampNumber((strong ? 4 : link.kind === 'couple' ? 3 : 2) * scale, 1, 6)
    ctx.globalAlpha = depthOpacity(scale, reference) * (strong ? 1 : related ? 0.18 : 0.65)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}
