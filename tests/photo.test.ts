import { describe, expect, it } from 'vitest'
import {
  fitWithin,
  PHOTO_JPEG_QUALITY,
  PHOTO_MAX_EDGE,
  PHOTO_MAX_INPUT_BYTES,
  PHOTO_MAX_UPLOAD_BYTES,
} from '../shared/utils/photo'

describe('photo constants', () => {
  it('keeps the agreed compression settings', () => {
    expect(PHOTO_MAX_EDGE).toBe(1024)
    expect(PHOTO_JPEG_QUALITY).toBe(0.8)
    expect(PHOTO_MAX_INPUT_BYTES).toBe(20 * 1024 * 1024)
  })

  it('upload limit equals 2 MB', () => {
    expect(PHOTO_MAX_UPLOAD_BYTES).toBe(2 * 1024 * 1024)
    expect(PHOTO_MAX_UPLOAD_BYTES).toBe(2_097_152)
  })
})

describe('fitWithin', () => {
  it('scales a landscape image so the width is the longest edge', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1024, height: 768 })
  })

  it('scales a portrait image so the height is the longest edge', () => {
    expect(fitWithin(3000, 4000)).toEqual({ width: 768, height: 1024 })
  })

  it('scales a square image to a square', () => {
    expect(fitWithin(3000, 3000)).toEqual({ width: 1024, height: 1024 })
  })

  it('does not upscale an image smaller than maxEdge', () => {
    expect(fitWithin(640, 480)).toEqual({ width: 640, height: 480 })
    expect(fitWithin(1, 1)).toEqual({ width: 1, height: 1 })
  })

  it('leaves an image whose longest edge equals maxEdge unchanged', () => {
    expect(fitWithin(1024, 600)).toEqual({ width: 1024, height: 600 })
    expect(fitWithin(600, 1024)).toEqual({ width: 600, height: 1024 })
  })

  it('honours a custom maxEdge', () => {
    expect(fitWithin(4000, 3000, 400)).toEqual({ width: 400, height: 300 })
    expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 })
  })

  it('never returns a side below 1 for extreme aspect ratios', () => {
    expect(fitWithin(5000, 2)).toEqual({ width: 1024, height: 1 })
    expect(fitWithin(2, 5000)).toEqual({ width: 1, height: 1024 })
  })

  it('rounds to the nearest integer', () => {
    // 1500x1000 -> scale 0.68267 -> 1024 x 682.67 -> 683
    expect(fitWithin(1500, 1000)).toEqual({ width: 1024, height: 683 })
    // 1000x333 at maxEdge 100 -> 100 x 33.3 -> 33
    expect(fitWithin(1000, 333, 100)).toEqual({ width: 100, height: 33 })
  })

  it('returns integers only', () => {
    const out = fitWithin(3333, 2222)
    expect(Number.isInteger(out.width)).toBe(true)
    expect(Number.isInteger(out.height)).toBe(true)
  })

  it('keeps the longest edge within maxEdge', () => {
    for (const [w, h] of [[4032, 3024], [3024, 4032], [1025, 1], [9999, 7777]] as const) {
      const out = fitWithin(w, h)
      expect(Math.max(out.width, out.height)).toBeLessThanOrEqual(PHOTO_MAX_EDGE)
    }
  })

  const bad = [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]

  it.each(bad)('throws RangeError for width = %s', (v) => {
    expect(() => fitWithin(v, 100)).toThrow(RangeError)
  })

  it.each(bad)('throws RangeError for height = %s', (v) => {
    expect(() => fitWithin(100, v)).toThrow(RangeError)
  })

  it.each(bad)('throws RangeError for maxEdge = %s', (v) => {
    expect(() => fitWithin(100, 100, v)).toThrow(RangeError)
  })

  it.each([0.5, 1023.6, 1.5])('throws RangeError for non-integer maxEdge = %s', (v) => {
    expect(() => fitWithin(100, 100, v)).toThrow(RangeError)
  })

  it('accepts maxEdge = 1', () => {
    expect(fitWithin(100, 50, 1)).toEqual({ width: 1, height: 1 })
  })

  it('uses the default maxEdge when it is undefined', () => {
    expect(fitWithin(4000, 3000, undefined)).toEqual({ width: 1024, height: 768 })
  })

  const nonNumbers: [string, unknown][] = [['string', '100'], ['null', null]]

  it.each(nonNumbers)('throws RangeError for %s width', (_label, v) => {
    expect(() => fitWithin(v as number, 100)).toThrow(RangeError)
  })

  it.each(nonNumbers)('throws RangeError for %s height', (_label, v) => {
    expect(() => fitWithin(100, v as number)).toThrow(RangeError)
  })

  it.each(nonNumbers)('throws RangeError for %s maxEdge', (_label, v) => {
    expect(() => fitWithin(100, 100, v as number)).toThrow(RangeError)
  })
})
