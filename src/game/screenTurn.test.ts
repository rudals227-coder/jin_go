import { rotateScreen, shownTurn, toggleLock } from './screenTurn'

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
