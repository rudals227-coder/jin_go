import { useSyncExternalStore } from 'react'
import type { ScreenTurn } from '../lib/storage/db'

/**
 * Web apps on iPad cannot use the system rotation lock, so the game screen turns itself instead.
 * All angles are clockwise degrees in quarter turns. Unlocked, `turn` is relative to the page, which
 * follows the device. Locked, it is relative to the device, so the page's own turning is undone.
 */

const norm = (deg: number) => ((deg % 360) + 360) % 360

/** How far to turn the game on the page. A device angle of 90 means it was turned counterclockwise. */
export function shownTurn(s: ScreenTurn, deviceAngle: number): number {
  return norm(s.locked ? s.turn - deviceAngle : s.turn)
}

export function rotateScreen(s: ScreenTurn): ScreenTurn {
  return { ...s, turn: norm(s.turn + 90) }
}

export function toggleLock(s: ScreenTurn, deviceAngle: number): ScreenTurn {
  const shown = shownTurn(s, deviceAngle)
  return s.locked ? { turn: shown, locked: false } : { turn: norm(shown + deviceAngle), locked: true }
}

// window.orientation first: Apple documents its direction (90 = turned counterclockwise), while the zero
// point of WebKit's screen.orientation.angle depends on which way it thinks the device is naturally held.
const readAngle = () => (window as { orientation?: number }).orientation ?? screen.orientation?.angle ?? 0

const EVENTS = ['resize', 'orientationchange']
function subscribe(onChange: () => void) {
  EVENTS.forEach(e => window.addEventListener(e, onChange))
  screen.orientation?.addEventListener?.('change', onChange)
  return () => {
    EVENTS.forEach(e => window.removeEventListener(e, onChange))
    screen.orientation?.removeEventListener?.('change', onChange)
  }
}

export function useDeviceAngle(): number {
  return useSyncExternalStore(subscribe, readAngle)
}
