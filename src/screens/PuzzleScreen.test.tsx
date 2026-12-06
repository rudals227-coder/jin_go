import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { parsePoint } from '@engine'
import { boardGeometry } from '../components/board/geometry'
import { db } from '../lib/storage/db'
import { getProfileSettings, listProgress } from '../lib/storage/repo'
import { kid, renderAt } from '../test/practiceRender'
import PuzzleScreen from './PuzzleScreen'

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
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    { left: 0, top: 0, width: 520, height: 520, right: 520, bottom: 520, x: 0, y: 0, toJSON() {} } as DOMRect)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

const tap = (label: string, size = 5) => {
  const p = parsePoint(label, size)
  const { cell, offset } = boardGeometry(size, 520)
  const at = { clientX: offset + p.x * cell, clientY: offset + p.y * cell, pointerId: 1 }
  const svg = screen.getByTestId('board')
  fireEvent.pointerDown(svg, at)
  fireEvent.pointerUp(svg, at)
}
const where = () => screen.getByTestId('where').textContent
async function open(path: string) {
  const p = await kid()
  renderAt(path, <Route path="/practice/:stage/:n" element={<PuzzleScreen />} />)
  return p
}

// s1-01: white c3 is in atari; c2 captures, b2 is refuted by white c2 ("백이 활로를 늘렸어요").
it('shows the mission and solves on the first try with a star', async () => {
  const p = await open('/practice/1/1')
  expect(await screen.findByText('흑 차례 · 백 돌을 잡으세요')).toBeTruthy()
  expect(screen.getByText('1단계 · 1/15')).toBeTruthy()
  tap('c2')
  expect(await screen.findByText('정답! ★')).toBeTruthy()
  expect(screen.getByText('백 돌 1개를 잡았어요')).toBeTruthy()
  expect(await listProgress(p.id)).toMatchObject([{ puzzleId: 's1-01', firstTryCorrect: true }])
  await userEvent.click(screen.getByRole('button', { name: '다음 문제 →' }))
  expect(where()).toBe('/practice/1/2')
})

it('replays a refuted move, ignores taps meanwhile, then plays on without a star', async () => {
  await open('/practice/1/1')
  await screen.findByTestId('board')
  tap('b2')
  expect(await screen.findByText('백이 활로를 늘렸어요')).toBeTruthy()
  expect(screen.getAllByTestId('move-number')).toHaveLength(2)
  tap('e5')
  await waitFor(() => expect(screen.queryAllByTestId('move-number')).toHaveLength(0))
  expect(screen.getAllByTestId('stone-b')).toHaveLength(3)
  expect(screen.getAllByTestId('stone-w')).toHaveLength(1)
  tap('c2')
  expect(await screen.findByRole('heading', { name: '정답!' })).toBeTruthy()
})

it('says try again for an unrefuted wrong move', async () => {
  await open('/practice/1/3')
  await screen.findByTestId('board')
  tap('e5')
  expect(await screen.findByText('아쉬워요, 다시 해 볼까요?')).toBeTruthy()
  await waitFor(() => expect(screen.queryByText('아쉬워요, 다시 해 볼까요?')).toBeNull())
})

it('hints in two steps', async () => {
  await open('/practice/1/1')
  await userEvent.click(await screen.findByRole('button', { name: '💡 힌트' }))
  expect(screen.getAllByTestId('focus-ring')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '💡 힌트 1/2' }))
  expect(screen.getAllByTestId('hint-ghost')).toHaveLength(1)
  expect(screen.getByText('여기에 두면 잡을 수 있어요')).toBeTruthy()
  expect(screen.getByRole('button', { name: '💡 힌트 2/2' })).toBeTruthy()
  tap('c2')
  expect(await screen.findByRole('heading', { name: '정답!' })).toBeTruthy()
})

it('restarts the board and the hints', async () => {
  await open('/practice/1/1')
  await userEvent.click(await screen.findByRole('button', { name: '💡 힌트' }))
  await userEvent.click(screen.getByRole('button', { name: '↺ 처음부터' }))
  expect(screen.queryAllByTestId('focus-ring')).toHaveLength(0)
  expect(screen.getByRole('button', { name: '💡 힌트' })).toBeTruthy()
})

it('ignores the board once solved and can solve again', async () => {
  await open('/practice/1/1')
  await screen.findByTestId('board')
  tap('c2')
  await screen.findByText('정답! ★')
  tap('e5')
  expect(screen.getAllByTestId('stone-b')).toHaveLength(4)
  await userEvent.click(screen.getByRole('button', { name: '한 번 더 풀기' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getAllByTestId('stone-b')).toHaveLength(3)
  expect(screen.getAllByTestId('stone-w')).toHaveLength(1)
})

it('choice: big option buttons, the board does nothing', async () => {
  await open('/practice/1/12')
  const four = await screen.findByRole('button', { name: '4' })
  expect(screen.getAllByRole('button', { name: /^[1-4]$/ })).toHaveLength(4)
  tap('c2')
  expect(screen.getAllByTestId('stone-b')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '2' }))
  expect(screen.getByText('아쉬워요, 다시 해 볼까요?')).toBeTruthy()
  await userEvent.click(four)
  expect(await screen.findByRole('heading', { name: '정답!' })).toBeTruthy()
})

it('choice hint: rings the stone, shows its liberties, then marks the answer', async () => {
  await open('/practice/1/12')
  await screen.findByRole('button', { name: '4' })
  expect(screen.getAllByTestId('focus-ring')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '💡 힌트' }))
  expect(screen.getAllByTestId('liberty-dot')).toHaveLength(4)
  await userEvent.click(screen.getByRole('button', { name: '💡 힌트 1/2' }))
  expect(screen.getByRole('button', { name: '4' }).className).toContain('hinted')
})

it('ends stage 1 and moves on to stage 2', async () => {
  await open('/practice/1/15')
  await userEvent.click(await screen.findByRole('button', { name: '3' }))
  expect(await screen.findByText('1단계 끝!')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: '2단계로 →' }))
  expect(where()).toBe('/practice/2/1')
})

it('ends the last stage with a way back to the list', async () => {
  await open('/practice/2/12')
  await screen.findByTestId('board')
  tap('d3', 7)
  expect(await screen.findByText('2단계 끝!')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: '연습 목록으로' }))
  expect(where()).toBe('/practice')
})

it('starts the display toggles from the profile settings and keeps changes local', async () => {
  const p = await open('/practice/1/1')
  const atari = await screen.findByRole('button', { name: '단수 경고' })
  expect(atari.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: '활로 표시' }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getAllByTestId('atari-ring').length).toBeGreaterThan(0)
  await userEvent.click(atari)
  expect(atari.getAttribute('aria-pressed')).toBe('false')
  expect(screen.queryAllByTestId('atari-ring')).toHaveLength(0)
  expect((await getProfileSettings(p.id)).atari).toBe('auto')
})

it('shows liberties of a tapped stone when liberties are on', async () => {
  await open('/practice/1/1')
  await screen.findByTestId('board')
  tap('c3')
  expect(screen.getAllByTestId('liberty-dot')).toHaveLength(1)
})

it('has back and grid links', async () => {
  await open('/practice/1/4')
  await userEvent.click(await screen.findByRole('link', { name: '문제 번호' }))
  expect(where()).toBe('/practice/1')
})

for (const bad of ['/practice/1/99', '/practice/1/0', '/practice/3/1', '/practice/1/x']) {
  it(`sends ${bad} back to the stage list`, async () => {
    await open(bad)
    expect(await screen.findByText('PRACTICE')).toBeTruthy()
  })
}

it('goes to the profile picker without a profile', async () => {
  renderAt('/practice/1/1', <Route path="/practice/:stage/:n" element={<PuzzleScreen />} />)
  expect(await screen.findByText('PICKER')).toBeTruthy()
})

it('clears hint marks once solved', async () => {
  await open('/practice/1/1')
  await userEvent.click(await screen.findByRole('button', { name: '💡 힌트' }))
  await userEvent.click(screen.getByRole('button', { name: '💡 힌트 1/2' }))
  tap('c2')
  await screen.findByRole('heading', { name: '정답!' })
  expect(screen.queryAllByTestId('focus-ring')).toHaveLength(0)
  expect(screen.queryAllByTestId('hint-ghost')).toHaveLength(0)
})

it('draws move numbers without the last-move mark during a replay', async () => {
  await open('/practice/1/1')
  await screen.findByTestId('board')
  tap('b2')
  await screen.findByText('백이 활로를 늘렸어요')
  expect(screen.queryAllByTestId('last-move')).toHaveLength(0)
})

it('hides hint marks while a wrong move replays', async () => {
  await open('/practice/1/1')
  await userEvent.click(await screen.findByRole('button', { name: '💡 힌트' }))
  await userEvent.click(screen.getByRole('button', { name: '💡 힌트 1/2' }))
  tap('b2')
  await screen.findByText('백이 활로를 늘렸어요')
  expect(screen.queryAllByTestId('hint-ghost')).toHaveLength(0)
  expect(screen.queryAllByTestId('focus-ring')).toHaveLength(0)
  await waitFor(() => expect(screen.getAllByTestId('hint-ghost')).toHaveLength(1))
})
