import type { Point } from '@engine'

export interface InteractionState { hover: Point | null; pending: Point | null }
export const initialInteraction: InteractionState = { hover: null, pending: null }

const same = (a: Point | null, b: Point | null) => !!a && !!b && a.x === b.x && a.y === b.y

export function onPointerMove(s: InteractionState, p: Point | null): InteractionState {
  return { ...s, hover: p }
}

export function onPointerUp(
  s: InteractionState,
  p: Point | null,
  doubleTap: boolean,
): { state: InteractionState; commit: Point | null } {
  if (!p) return { state: { ...s, hover: null }, commit: null }
  if (!doubleTap || same(s.pending, p)) return { state: initialInteraction, commit: p }
  return { state: { hover: null, pending: p }, commit: null }
}

export function onPointerCancel(s: InteractionState): InteractionState {
  return { ...s, hover: null }
}
