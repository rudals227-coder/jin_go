import { portraitTurn } from './portrait'

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15'
/** An iPad (which presents itself as a Mac) unless told otherwise. */
const hold = (type: string | undefined, shape: 'tall' | 'wide', o: { touch?: number; ua?: string; legacy?: number } = {}) => {
  vi.stubGlobal('navigator', { userAgent: o.ua ?? MAC, maxTouchPoints: o.touch ?? 5 })
  vi.stubGlobal('screen', type ? { orientation: { type } } : {})
  vi.stubGlobal('orientation', o.legacy)
  const [w, h] = shape === 'tall' ? [810, 1080] : [1080, 810]
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(w)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(h)
  return portraitTurn()
}
beforeEach(() => { hold('portrait-primary', 'tall') })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('stays put on the glass when the iPad turns either way', () => {
  expect(hold('landscape-primary', 'wide')).toBe(270)
  expect(hold('portrait-primary', 'tall')).toBe(0)
  expect(hold('landscape-secondary', 'wide')).toBe(90)
})

it('upside down is upright too, and stays put from there', () => {
  expect(hold('portrait-secondary', 'tall')).toBe(0)
  expect(hold('landscape-secondary', 'wide')).toBe(270)
  expect(hold('landscape-primary', 'wide')).toBe(90)
})

it('is not confused when the direction is reported before the page changes shape, or after', () => {
  expect(hold('landscape-primary', 'tall')).toBe(0)
  expect(hold('landscape-primary', 'wide')).toBe(270)
  expect(hold('portrait-primary', 'wide') % 180).toBe(90)
  expect(hold('portrait-primary', 'tall')).toBe(0)
})

it('a wide page is turned even when the device gives no direction, or a wrong one', () => {
  expect(hold(undefined, 'wide')).toBe(270)
  expect(hold('portrait-primary', 'wide')).toBe(270)
})

it('uses window.orientation where screen.orientation is missing', () => {
  expect(hold(undefined, 'wide', { legacy: -90 })).toBe(90)
  expect(hold(undefined, 'wide', { legacy: 90 })).toBe(270)
})

it('never turns on a computer', () => {
  expect(hold('landscape-primary', 'wide', { touch: 0 })).toBe(0)
  expect(hold('landscape-primary', 'wide', { touch: 10, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' })).toBe(0)
})

it('knows an iPad that says so', () => {
  expect(hold('landscape-primary', 'wide', { touch: 0, ua: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)' })).toBe(270)
})
