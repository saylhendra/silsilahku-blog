import { describe, expect, it } from 'vitest'
import { initialExpansion, isNodeOpen, setAll, toggleNode } from '../shared/utils/expansion'

const node = (id: string, generation: number, isReference = false) => ({ person: { id }, generation, isReference })

describe('tree expansion', () => {
  it('opens the first two generations by default', () => {
    const s = initialExpansion()
    expect(isNodeOpen(s, node('a', 1))).toBe(true)
    expect(isNodeOpen(s, node('b', 2))).toBe(true)
    expect(isNodeOpen(s, node('c', 3))).toBe(false)
  })

  it('never opens reference nodes', () => {
    expect(isNodeOpen(setAll(true), node('r', 1, true))).toBe(false)
  })

  it('toggles a single node and keeps the toggle over the mode', () => {
    let s = toggleNode(initialExpansion(), node('c', 3))
    expect(isNodeOpen(s, node('c', 3))).toBe(true)
    s = toggleNode(s, node('a', 1))
    expect(isNodeOpen(s, node('a', 1))).toBe(false)
  })

  it('expands or collapses all and clears toggles', () => {
    const toggled = toggleNode(initialExpansion(), node('x', 9))
    expect(Object.keys(setAll(true).overrides)).toHaveLength(0)
    expect(isNodeOpen(setAll(true), node('x', 9))).toBe(true)
    expect(isNodeOpen(setAll(false), node('a', 1))).toBe(false)
    expect(isNodeOpen(toggled, node('x', 9))).toBe(true)
  })
})
