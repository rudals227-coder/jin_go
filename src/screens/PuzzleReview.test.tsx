import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { listProgress } from '../lib/storage/repo'
import { kid, renderAt } from '../test/practiceRender'
import PuzzleReview from './PuzzleReview'

vi.mock('../practice/timing', () => ({ REPLAY_STEP_MS: 10, REPLAY_HOLD_MS: 300, WRONG_HOLD_MS: 150, ILLEGAL_MS: 150 }))

beforeEach(async () => {
  await db.delete(); await db.open()
  vi.stubGlobal('ResizeObserver', class {
    cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) { this.cb = cb }
    observe(el: Element) {
      this.cb([{ target: el, contentRect: { width: 520 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver)
    }
    disconnect() {}
    unobserve() {}
  })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

/** A paragraph whose whole text starts with `t` (bold parts split the text nodes). */
const para = (t: string) => screen.getByText((_, el) => el?.tagName === 'P' && !!el.textContent?.startsWith(t))
const show = () => renderAt('/review', <Route path="/review" element={<PuzzleReview />} />)

it('marks every answer and refuted point on the first puzzle', async () => {
  await kid()
  show()
  expect(await screen.findByText('1 / 15')).toBeTruthy()
  expect(screen.getAllByTestId('mark-ok')).toHaveLength(1)
  expect(screen.getAllByTestId('mark-x')).toHaveLength(1)
  expect(screen.getByText('흑 차례 · 백 돌을 잡으세요')).toBeTruthy()
  expect(para('○ 정답 c2 — 백 돌 1개를 잡았어요')).toBeTruthy()
  expect(para('× 오답 b2 → 백이 활로를 늘렸어요')).toBeTruthy()
})

it('steps through puzzles and stages', async () => {
  await kid()
  show()
  const prev = await screen.findByRole('button', { name: '← 이전' })
  expect(prev.hasAttribute('disabled')).toBe(true)
  await userEvent.click(screen.getByRole('button', { name: '다음 →' }))
  expect(screen.getByText('2 / 15')).toBeTruthy()
  await userEvent.click(screen.getByRole('radio', { name: '2단계' }))
  expect(screen.getByText('1 / 12')).toBeTruthy()
})

it('lists every answer of a puzzle with several', async () => {
  await kid()
  show()
  await userEvent.click(await screen.findByRole('radio', { name: '2단계' }))
  for (let i = 0; i < 7; i++) await userEvent.click(screen.getByRole('button', { name: '다음 →' }))
  expect(screen.getByText('8 / 12')).toBeTruthy()
  expect(screen.getAllByTestId('mark-ok')).toHaveLength(3)
  for (let i = 0; i < 4; i++) await userEvent.click(screen.getByRole('button', { name: '다음 →' }))
  expect(screen.getByRole('button', { name: '다음 →' }).hasAttribute('disabled')).toBe(true)
})

it('replays a wrong answer on the board and resets', async () => {
  await kid()
  show()
  await userEvent.click(await screen.findByRole('button', { name: '▶ 재생 b2' }))
  expect(screen.getAllByTestId('move-number').length).toBeGreaterThan(0)
  expect(screen.queryAllByTestId('mark-ok')).toHaveLength(0)
  await waitFor(() => expect(screen.getAllByTestId('move-number')).toHaveLength(2))
  await waitFor(() => expect(screen.queryAllByTestId('move-number')).toHaveLength(0))
})

it('shows options and the answer for a choice puzzle', async () => {
  await kid()
  show()
  for (let i = 0; i < 11; i++) await userEvent.click(await screen.findByRole('button', { name: '다음 →' }))
  expect(screen.getByText('12 / 15')).toBeTruthy()
  expect(para('보기 1 · 2 · 3 · 4 — 정답 4')).toBeTruthy()
})

it('records nothing', async () => {
  const p = await kid()
  show()
  for (let i = 0; i < 3; i++) await userEvent.click(await screen.findByRole('button', { name: '다음 →' }))
  expect(await listProgress(p.id)).toEqual([])
  expect(await db.attempts.count()).toBe(0)
})

it('goes to the profile picker without a profile', async () => {
  show()
  expect(await screen.findByText('PICKER')).toBeTruthy()
})
