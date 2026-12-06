import type { Color, GameState } from './types';

/** The side whose captures reached its own target (black checked first), or null. */
export function captureWinner(state: GameState, targets: Record<Color, number>): Color | null {
  if (state.captures[1] >= targets[1]) return 1;
  if (state.captures[2] >= targets[2]) return 2;
  return null;
}
