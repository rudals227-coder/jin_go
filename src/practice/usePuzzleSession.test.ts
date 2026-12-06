import { act, renderHook, waitFor } from '@testing-library/react'
import type { ChoicePuzzle, GoalPuzzle } from '@engine'
import { db } from '../lib/storage/db'
import { listProgress } from '../lib/storage/repo'
import { usePuzzleSession } from './usePuzzleSession'

vi.mock('./timing', () => ({ REPLAY_STEP_MS: 10, REPLAY_HOLD_MS: 300, WRONG_HOLD_MS: 150, ILLEGAL_MS: 150 }))

beforeEach(() => db.delete().then(() => db.open()))

// Black a1 is suicide; c2 captures white c3; b2 is refuted by white c2.
const capture: GoalPuzzle = {
  id: 'cap', type: 'goal', size: 5, toPlay: 'black',
  setup: { black: ['b3', 'c4', 'd3'], white: ['c3', 'a2', 'b1'] },
  mission: 'm', hint: { focus: ['c3'] },
  goal: { kind: 'capture', stones: ['c3'] }, answers: ['c2'], success: 'ok',
  refutations: { b2: { moves: ['c2'], say: '백이 도망갔어요' } },
}
const choice: ChoicePuzzle = {
  id: 'ch', type: 'choice', size: 5, toPlay: 'black', setup: { black: ['c3'], white: [] },
  mission: 'm', hint: { focus: ['c3'] }, options: ['1', '2', '3', '4'], answer: 3,
}
const start = (p: GoalPuzzle | ChoicePuzzle) => renderHook(() => usePuzzleSession(p, 'kid', false))
const stones = (s: { board: number[][] }) => s.board.flat().filter(c => c !== 0).length

it('solves on the first try and stars it', async () => {
  const { result } = start(capture)
  act(() => result.current.play('c2'))
  expect(result.current.phase).toBe('solved')
  await waitFor(() => expect(result.current.firstTryCorrect).toBe(true))
  expect(await listProgress('kid')).toMatchObject([{ puzzleId: 'cap', solved: true, firstTryCorrect: true }])
})

it('replays a refuted move with numbers, then resets', async () => {
  const { result } = start(capture)
  const before = stones(result.current.state)
  act(() => result.current.play('b2'))
  expect(result.current.phase).toBe('replay')
  expect(result.current.numbers).toHaveLength(1)
  await waitFor(() => expect(result.current.numbers).toHaveLength(2))
  expect(result.current.message).toBe('백이 도망갔어요')
  act(() => result.current.play('c2'))
  expect(result.current.phase).toBe('replay')
  await waitFor(() => expect(result.current.phase).toBe('play'))
  expect(stones(result.current.state)).toBe(before)
  expect(result.current.numbers).toEqual([])
  expect(result.current.message).toBeNull()
  expect(await listProgress('kid')).toMatchObject([{ solved: false, firstTryCorrect: false }])
  act(() => result.current.play('c2'))
  await waitFor(() => expect(result.current.firstTryCorrect).toBe(false))
})

it('says try again for an unrefuted wrong move', async () => {
  const { result } = start(capture)
  act(() => result.current.play('e5'))
  expect(result.current.message).toBe('아쉬워요, 다시 해 볼까요?')
  await waitFor(() => expect(result.current.phase).toBe('play'))
  expect(result.current.message).toBeNull()
})

it('does not count an illegal move as a try', async () => {
  const { result } = start(capture)
  act(() => result.current.play('a1'))
  expect(result.current.phase).toBe('play')
  expect(result.current.illegal?.message).toBe('자충수라 둘 수 없어요')
  await waitFor(() => expect(result.current.illegal).toBeNull())
  expect(await listProgress('kid')).toEqual([])
  act(() => result.current.play('c2'))
  await waitFor(() => expect(result.current.firstTryCorrect).toBe(true))
})

it('hints in two steps and loses the star', async () => {
  const { result } = start(capture)
  act(() => result.current.hint())
  expect(result.current.hintLevel).toBe(1)
  await waitFor(async () => expect(await listProgress('kid')).toHaveLength(1))
  act(() => result.current.hint())
  act(() => result.current.hint())
  expect(result.current.hintLevel).toBe(2)
  act(() => result.current.play('c2'))
  await waitFor(() => expect(result.current.firstTryCorrect).toBe(false))
})

it('restart clears the board and hints but keeps the lost star', async () => {
  const { result } = start(capture)
  act(() => result.current.hint())
  act(() => result.current.restart())
  expect(result.current.hintLevel).toBe(0)
  act(() => result.current.play('c2'))
  await waitFor(() => expect(result.current.firstTryCorrect).toBe(false))
})

it('ignores moves after solving', () => {
  const { result } = start(capture)
  act(() => result.current.play('c2'))
  const s = result.current.state
  act(() => result.current.play('e5'))
  expect(result.current.state).toBe(s)
})

it('choice: wrong option says try again, right option solves', async () => {
  const { result } = start(choice)
  act(() => result.current.play('c2'))
  expect(stones(result.current.state)).toBe(1)
  act(() => result.current.choose(1))
  expect(result.current.message).toBe('아쉬워요, 다시 해 볼까요?')
  expect(result.current.wrongChoice).toBe(1)
  await waitFor(() => expect(result.current.message).toBeNull())
  act(() => result.current.choose(3))
  expect(result.current.phase).toBe('solved')
  await waitFor(() => expect(result.current.firstTryCorrect).toBe(false))
})

it('stops its timers when unmounted mid-replay', async () => {
  const err = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { result, unmount } = start(capture)
  act(() => result.current.play('b2'))
  unmount()
  await new Promise(r => setTimeout(r, 400))
  expect(err).not.toHaveBeenCalled()
  err.mockRestore()
})

it('clears pending replay timers when the screen closes, even after an illegal tap', () => {
  const set = vi.spyOn(window, 'setTimeout')
  const clear = vi.spyOn(window, 'clearTimeout')
  const { result, unmount } = start(capture)
  act(() => result.current.play('a1'))
  set.mockClear()
  act(() => result.current.play('b2'))
  const pending = set.mock.results.map(r => r.value as number)
  expect(pending.length).toBeGreaterThan(0)
  unmount()
  const cleared = new Set(clear.mock.calls.map(c => c[0]))
  expect(pending.filter(id => !cleared.has(id))).toEqual([])
  set.mockRestore(); clear.mockRestore()
})

it('shows no star when a starred puzzle is solved again with a hint', async () => {
  await db.progress.put({ profileId: 'kid', puzzleId: 'cap', solved: true, firstTryCorrect: true, solvedAt: 1 })
  const { result } = start(capture)
  act(() => result.current.hint())
  act(() => result.current.play('c2'))
  await waitFor(() => expect(result.current.firstTryCorrect).not.toBeNull())
  expect(result.current.firstTryCorrect).toBe(false)
  expect(await listProgress('kid')).toMatchObject([{ puzzleId: 'cap', firstTryCorrect: true }])
})
