import { useSyncExternalStore } from 'react'

/**
 * Keeps the app portrait on iPad and iPhone. Web apps there cannot lock the rotation (iPadOS ignores
 * the manifest's orientation too), so when the device turns the page, the app turns itself back.
 */

// How far the device is turned counterclockwise, as in window.orientation (which iPads presenting
// themselves as Macs lack). From WebKit's WebPageProxy::toScreenOrientationType. Do not use
// screen.orientation.angle: on iPads it counts from landscape.
const TYPE_ANGLE: Record<string, number> = {
  'portrait-primary': 0, 'landscape-primary': 90, 'portrait-secondary': 180, 'landscape-secondary': 270,
}

/** The portrait direction last seen, 0 or 180: the one to hold on to while the device is sideways. */
let upright = 0

/** Clockwise degrees to turn the app on the page: 0, or 90 or 270 while the page is sideways. */
export function portraitTurn(): number {
  // An iPad usually presents itself as a Mac, but Macs have no touch screen.
  const ua = navigator.userAgent
  if (!/iPad|iPhone/.test(ua) && !(ua.includes('Macintosh') && navigator.maxTouchPoints > 1)) return 0
  const angle = TYPE_ANGLE[screen.orientation?.type] ?? (window as { orientation?: number }).orientation
  // The page's shape decides whether to turn; the reported direction only decides which way.
  const { clientWidth, clientHeight } = document.documentElement
  if (clientWidth <= clientHeight) {
    if (angle === 0 || angle === 180) upright = angle
    return 0
  }
  return angle !== undefined && (upright - angle + 360) % 360 === 90 ? 90 : 270
}

const EVENTS = ['resize', 'orientationchange']
function subscribe(onChange: () => void) {
  EVENTS.forEach(e => window.addEventListener(e, onChange))
  screen.orientation?.addEventListener?.('change', onChange)
  return () => {
    EVENTS.forEach(e => window.removeEventListener(e, onChange))
    screen.orientation?.removeEventListener?.('change', onChange)
  }
}

export function usePortraitTurn(): number {
  return useSyncExternalStore(subscribe, portraitTurn)
}
