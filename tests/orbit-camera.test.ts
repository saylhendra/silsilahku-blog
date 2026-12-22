import { describe, expect, it } from 'vitest'
import { clampNumber, fitDistance, focalLength, nearestAngle, overviewCamera, projectPoint, type OrbitCamera } from '../shared/utils/orbit-camera'

const viewport = { width: 800, height: 600 }
const camera: OrbitCamera = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, distance: focalLength(viewport) }

describe('projectPoint', () => {
  it('shows the target in the middle at natural size', () => {
    expect(projectPoint({ x: 0, y: 0, z: 0 }, camera, viewport)).toEqual({ x: 400, y: 300, scale: 1 })
  })

  it('puts right on the right, up at the top and near points larger', () => {
    const p = projectPoint({ x: 100, y: 50, z: 200 }, camera, viewport)!
    expect(p.x).toBeGreaterThan(400)
    expect(p.y).toBeLessThan(300)
    expect(p.scale).toBeGreaterThan(1)
  })

  it('brings a person on a ring to the front when yaw equals their angle', () => {
    const angle = 2.1
    const p = projectPoint({ x: 300 * Math.sin(angle), y: 0, z: 300 * Math.cos(angle) }, { ...camera, yaw: angle }, viewport)!
    expect(p.x).toBeCloseTo(400)
    expect(p.scale).toBeGreaterThan(1)
  })

  it('shows near points lower when looking down', () => {
    expect(projectPoint({ x: 0, y: 0, z: 100 }, { ...camera, pitch: 0.4 }, viewport)!.y).toBeGreaterThan(300)
  })

  it('returns null behind the camera', () => {
    expect(projectPoint({ x: 0, y: 0, z: camera.distance + 10 }, camera, viewport)).toBeNull()
  })
})

const margin = { side: 48, vertical: 48 }

describe('fitDistance', () => {
  const rings = [{ level: 0, generation: 1, radius: 60, y: 0 }, { level: 1, generation: 2, radius: 500, y: -200 }]

  it('fits every ring at any yaw, without wasting space', () => {
    const base = { ...camera, y: -100, pitch: 0.35 }
    const distance = fitDistance(rings, base, viewport, margin)
    /** Smallest free space at an edge over all yaws. */
    const freeSpace = (d: number) => Math.min(...Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI / 12
      const p = projectPoint({ x: 500 * Math.sin(a), y: -200, z: 500 * Math.cos(a) }, { ...base, distance: d }, viewport)!
      return Math.min(p.x, viewport.width - p.x, p.y, viewport.height - p.y)
    }))
    expect(freeSpace(distance)).toBeGreaterThanOrEqual(47.9)
    expect(freeSpace(distance * 0.9)).toBeLessThan(48)
  })

  it('needs more distance on a narrow phone', () => {
    const ratio = (v: typeof viewport) => fitDistance(rings, camera, v, margin) / focalLength(v)
    expect(ratio({ width: 360, height: 480 })).toBeGreaterThan(ratio(viewport))
  })
})

describe('overviewCamera', () => {
  const rings = [{ level: 0, generation: 1, radius: 60, y: 0 }, { level: 1, generation: 2, radius: 300, y: -600 }]

  it('is at least as close as looking at the middle, and still fits', () => {
    const best = overviewCamera(rings, 0.3, viewport, margin)
    const middle = fitDistance(rings, { ...camera, y: -300, pitch: 0.3 }, viewport, margin)
    expect(best.distance).toBeLessThanOrEqual(middle)
    expect(projectPoint({ x: 0, y: -600, z: 300 }, best, viewport)!.y).toBeLessThanOrEqual(552.1)
  })

  it('comes closer when rings may run off the sides', () => {
    const phone = { width: 360, height: 520 }
    const wide = [{ level: 0, generation: 1, radius: 700, y: 0 }]
    expect(overviewCamera(wide, 0.3, phone, { side: -100, vertical: 48 }).distance)
      .toBeLessThan(overviewCamera(wide, 0.3, phone, margin).distance)
  })
})

describe('nearestAngle and clampNumber', () => {
  it('takes the short way round', () => {
    expect(nearestAngle(6, 0.1)).toBeCloseTo(0.1 + Math.PI * 2)
    expect(nearestAngle(0, 0.1)).toBeCloseTo(0.1)
    expect(nearestAngle(-6, 0.1)).toBeCloseTo(0.1 - Math.PI * 2)
  })

  it('limits a value to the range', () => {
    expect([clampNumber(-1, 0, 2), clampNumber(1, 0, 2), clampNumber(3, 0, 2)]).toEqual([0, 1, 2])
  })
})
