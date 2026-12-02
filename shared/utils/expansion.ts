/**
 * Open/closed state of tree nodes. It is a pure function of the state and the
 * node, so server and client render the same HTML (no timing-dependent watcher).
 */
export interface ExpansionState {
  mode: 'default' | 'all' | 'none'
  /** Explicit user toggles, keyed by person id. They win over the mode. */
  overrides: Record<string, boolean>
}

export interface ExpandableNode {
  person: { id: string }
  generation: number
  isReference: boolean
}

export const DEFAULT_OPEN_GENERATIONS = 2

export function initialExpansion(): ExpansionState {
  return { mode: 'default', overrides: {} }
}

export function isNodeOpen(state: ExpansionState, node: ExpandableNode, depth = DEFAULT_OPEN_GENERATIONS): boolean {
  if (node.isReference) return false
  const override = state.overrides[node.person.id]
  if (override !== undefined) return override
  if (state.mode === 'all') return true
  if (state.mode === 'none') return false
  return node.generation <= depth
}

export function toggleNode(state: ExpansionState, node: ExpandableNode): ExpansionState {
  return { ...state, overrides: { ...state.overrides, [node.person.id]: !isNodeOpen(state, node) } }
}

export function setAll(open: boolean): ExpansionState {
  return { mode: open ? 'all' : 'none', overrides: {} }
}
