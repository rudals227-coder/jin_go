import { deviceAngle, rotateScreen, shownTurn, toggleLock } from './screenTurn'

it('turns a quarter clockwise each time and comes back after four', () => {
  let s = { turn: 0, locked: false }
  const seen = [1, 2, 3, 4].map(() => shownTurn(s = rotateScreen(s), 0))
  expect(seen).toEqual([90, 180, 270, 0])
})

it('unlocked, the screen follows the device', () => {
  expect(shownTurn({ turn: 90, locked: false }, 0)).toBe(90)
  expect(shownTurn({ turn: 90, locked: false }, 270)).toBe(90)
})

it('locked, it turns against the device so it stays put on the glass', () => {
  const s = toggleLock({ turn: 0, locked: false }, 0)
  expect([0, 90, 180, 270].map(a => shownTurn(s, a))).toEqual([0, 270, 180, 90])
})

it('locking or unlocking never moves the screen by itself', () => {
  for (const angle of [0, 90, 180, 270]) {
    const free = { turn: 90, locked: false }
    const held = toggleLock(free, angle)
    expect(shownTurn(held, angle)).toBe(90)
    expect(shownTurn(toggleLock(held, 180), 180)).toBe(shownTurn(held, 180))
  }
})

it('can be turned while locked', () => {
  const s = rotateScreen(toggleLock({ turn: 0, locked: false }, 90))
  expect(shownTurn(s, 90)).toBe(90)
})

describe('deviceAngle', () => {
  const device = (o: { platform: string; touch: number; type?: string; legacy?: number }) => {
    vi.stubGlobal('navigator', { platform: o.platform, maxTouchPoints: o.touch })
    vi.stubGlobal('screen', o.type ? { orientation: { type: o.type } } : {})
    vi.stubGlobal('orientation', o.legacy)
  }
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    ['portrait-primary', 0], ['landscape-primary', 90], ['portrait-secondary', 180], ['landscape-secondary', 270],
  ])('reads an iPad held %s as %i', (type, angle) => {
    device({ platform: 'MacIntel', touch: 5, type })
    expect(deviceAngle()).toBe(angle)
  })
  it('falls back to the page shape on an iPad without screen.orientation', () => {
    device({ platform: 'MacIntel', touch: 5 })
    vi.stubGlobal('innerWidth', 1080)
    vi.stubGlobal('innerHeight', 810)
    expect(deviceAngle()).toBe(90)
  })
  it('uses window.orientation on phones', () => {
    device({ platform: 'iPhone', touch: 5, type: 'landscape-secondary', legacy: -90 })
    expect(deviceAngle()).toBe(-90)
  })
  it('never turns on a computer', () => {
    device({ platform: 'Win32', touch: 10, type: 'landscape-primary' })
    expect(deviceAngle()).toBe(0)
    device({ platform: 'MacIntel', touch: 0, type: 'landscape-primary' })
    expect(deviceAngle()).toBe(0)
  })
})
