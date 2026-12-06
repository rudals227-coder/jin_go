import { resolveDisplay } from './display'

const s = (atari: 'auto' | 'on' | 'off', liberties: 'auto' | 'on' | 'off') => ({ profileId: 'p', atari, liberties })

it('auto follows the stage defaults', () => {
  expect(resolveDisplay(s('auto', 'auto'), 1)).toEqual({ atari: true, liberties: true })
  expect(resolveDisplay(s('auto', 'auto'), 2)).toEqual({ atari: true, liberties: true })
  expect(resolveDisplay(s('auto', 'auto'), 3)).toEqual({ atari: true, liberties: false })
  expect(resolveDisplay(s('auto', 'auto'), 4)).toEqual({ atari: false, liberties: false })
})
it('on and off override the stage', () => {
  expect(resolveDisplay(s('off', 'on'), 1)).toEqual({ atari: false, liberties: true })
  expect(resolveDisplay(s('on', 'off'), 5)).toEqual({ atari: true, liberties: false })
})
