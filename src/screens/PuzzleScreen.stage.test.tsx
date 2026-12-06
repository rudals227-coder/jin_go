import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { kid, renderAt } from '../test/practiceRender'
import PuzzleScreen from './PuzzleScreen'

// Auto gives the same display for stages 1 and 2 today; make them differ so a stale stage shows.
vi.mock('../practice/display', () => ({
  resolveDisplay: (_s: unknown, stage: number) => ({ atari: true, liberties: stage === 1 }),
}))
vi.mock('../practice/timing', () => ({ REPLAY_STEP_MS: 10, REPLAY_HOLD_MS: 300, WRONG_HOLD_MS: 150, ILLEGAL_MS: 150 }))

beforeEach(async () => {
  await db.delete(); await db.open()
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('uses the new stage display settings after moving on to the next stage', async () => {
  await kid()
  // s1-15 is a choice puzzle (no display pills); s2-01 is a goal puzzle that shows them.
  renderAt('/practice/1/15', <Route path="/practice/:stage/:n" element={<PuzzleScreen />} />)
  const s115 = (await import('../practice/puzzles')).STAGES[0].puzzles[14]
  if (s115.type !== 'choice') throw new Error('s1-15 should be a choice puzzle')
  await userEvent.click(await screen.findByRole('button', { name: s115.options[s115.answer] }))
  await userEvent.click(await screen.findByRole('button', { name: '2단계로 →' }))
  expect(await screen.findByText('2단계 · 1/12')).toBeTruthy()
  expect(screen.getByRole('button', { name: '활로 표시' }).getAttribute('aria-pressed')).toBe('false')
})
