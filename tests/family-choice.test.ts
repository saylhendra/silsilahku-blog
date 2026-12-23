import { describe, expect, it } from 'vitest'
import { familyToOpen } from '../shared/utils/family-choice'

describe('familyToOpen', () => {
  it('opens the only tree, or the one opened last', () => {
    expect(familyToOpen(['a'], null, false)).toBe('a')
    expect(familyToOpen(['a', 'b'], 'b', false)).toBe('b')
  })

  it('shows the list without a choice, for a deleted tree, or when asked', () => {
    expect(familyToOpen(['a', 'b'], null, false)).toBeNull()
    expect(familyToOpen(['a', 'b'], 'gone', false)).toBeNull()
    expect(familyToOpen([], 'a', false)).toBeNull()
    expect(familyToOpen(['a', 'b'], 'b', true)).toBeNull()
    expect(familyToOpen(['a'], 'a', true)).toBeNull()
  })
})
