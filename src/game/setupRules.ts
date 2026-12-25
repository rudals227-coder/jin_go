import type { Color } from '@engine'
import type { GameSetup } from '../lib/storage/db'

/** Rules for picking two players, the board and capture targets on the game setup screen. */

export type BoardSize = 5 | 7 | 9 | 13
export const HANDICAP_MIN = 1
export const HANDICAP_MAX = 10

export interface Picks { black: string | null; white: string | null; targets: Record<Color, number> }

const BOARD_TARGET: Record<BoardSize, number> = { 5: 1, 7: 2, 9: 3, 13: 5 }

export function defaultTarget(size: BoardSize): number {
  return BOARD_TARGET[size]
}

export function defaultTargets(size: BoardSize): Record<Color, number> {
  return { 1: defaultTarget(size), 2: defaultTarget(size) }
}

export function isHandicap(size: BoardSize, targets: Record<Color, number>): boolean {
  return targets[1] !== defaultTarget(size) || targets[2] !== defaultTarget(size)
}

const seat = (p: Picks, c: Color, id: string | null, size: BoardSize): Picks => ({
  ...p, [c === 1 ? 'black' : 'white']: id, targets: { ...p.targets, [c]: defaultTarget(size) },
})

/** Picked → un-pick (that seat's target resets). Otherwise fill black, then white, else replace white. */
export function tapPlayer(p: Picks, id: string, size: BoardSize): Picks {
  if (p.black === id) return seat(p, 1, null, size)
  if (p.white === id) return seat(p, 2, null, size)
  return seat(p, p.black === null ? 1 : 2, id, size)
}

/** Targets follow the people, so a handicap stays with the player it was given to. */
export function swapPicks(p: Picks): Picks {
  return { black: p.white, white: p.black, targets: { 1: p.targets[2], 2: p.targets[1] } }
}

/** Seats a just-created profile only when a seat is free. */
export function fillEmpty(p: Picks, id: string, size: BoardSize): Picks {
  return p.black === null || p.white === null ? tapPlayer(p, id, size) : p
}

export function stepTarget(p: Picks, c: Color, delta: 1 | -1): Picks {
  const n = Math.min(HANDICAP_MAX, Math.max(HANDICAP_MIN, p.targets[c] + delta))
  return { ...p, targets: { ...p.targets, [c]: n } }
}

export function initialPicks(last: GameSetup | null, profileIds: string[]): { size: BoardSize; picks: Picks } {
  const size: BoardSize = last?.size ?? 5
  if (!last) return { size, picks: { black: null, white: null, targets: defaultTargets(size) } }
  const ok = (n: number) => (n >= HANDICAP_MIN && n <= HANDICAP_MAX ? n : defaultTarget(size))
  const targets = { 1: ok(last.targets[1]), 2: ok(last.targets[2]) }
  const { blackProfileId: b, whiteProfileId: w } = last
  const keep = b !== w && profileIds.includes(b) && profileIds.includes(w)
  return { size, picks: { black: keep ? b : null, white: keep ? w : null, targets } }
}
