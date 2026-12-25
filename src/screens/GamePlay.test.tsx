import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { parsePoint } from '@engine'
import { boardGeometry } from '../components/board/geometry'
import { db, type GameSetup } from '../lib/storage/db'
import { addGameRecord, createProfile, getAppSettings, loadCurrentGame, saveCurrentGame, updateAppSettings } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import GamePlay from './GamePlay'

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
// Unmount before removing the ResizeObserver stub: Board's mount effect may still be pending.
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

const tap = (label: string) => {
  const p = parsePoint(label, 5)
  const { cell, offset } = boardGeometry(5, 520)
  const svg = screen.getByTestId('board')
  const at = { clientX: offset + p.x * cell, clientY: offset + p.y * cell, pointerId: 1 }
  fireEvent.pointerDown(svg, at)
  fireEvent.pointerUp(svg, at)
}

async function start(over: Partial<GameSetup> = {}, moves: string[] = [], waitBoard = true) {
  const kid = await createProfile('아이', '🐯')
  const dad = await createProfile('아빠', '🐻')
  await updateAppSettings({ lastProfileId: kid.id })
  const setup: GameSetup = { kind: 'capture', size: 5, blackProfileId: kid.id, whiteProfileId: dad.id,
    targets: { 1: 1, 2: 1 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true }, ...over }
  await saveCurrentGame(setup, moves)
  render(
    <ProfileProvider>
      <MemoryRouter initialEntries={['/game/play']}>
        <Routes>
          <Route path="/game/play" element={<GamePlay />} />
          <Route path="/home" element={<p>HOME</p>} />
        </Routes>
      </MemoryRouter>
    </ProfileProvider>,
  )
  if (waitBoard) await screen.findByTestId('board')
}

it('goes home when there is no current game', async () => {
  render(
    <ProfileProvider>
      <MemoryRouter initialEntries={['/game/play']}>
        <Routes>
          <Route path="/game/play" element={<GamePlay />} />
          <Route path="/home" element={<p>HOME</p>} />
        </Routes>
      </MemoryRouter>
    </ProfileProvider>,
  )
  await screen.findByText('HOME')
})

it('shows the winner and head-to-head record after a capture', async () => {
  await start()
  tap('a2'); tap('a1'); tap('b1')
  expect(await screen.findAllByText('아이 승리!')).toHaveLength(2)
  expect(screen.getAllByText('돌 1개를 따냈어요')).toHaveLength(2)
  expect(screen.getByTestId('scoreboard').textContent).toContain('아이 1 : 0 아빠')
})

it('shows the suicide reason and keeps the turn', async () => {
  await start({}, ['c3', 'a2', 'c4', 'b1'])
  tap('a1')
  expect(await screen.findByText('자충수라 둘 수 없어요')).toBeTruthy()
  expect(screen.getByTestId('player-black').getAttribute('aria-current')).toBe('true')
  expect(screen.getByTestId('player-white').getAttribute('aria-current')).toBe('false')
})

it('shows captures against the target', async () => {
  await start({ targets: { 1: 3, 2: 2 } })
  const dots = (who: string) => within(screen.getByTestId(who)).getAllByTestId('cap-dot')
  expect(dots('player-black')).toHaveLength(3)
  expect(dots('player-white')).toHaveLength(2)
  tap('a2'); tap('a1'); tap('b1')
  await vi.waitFor(() => expect(dots('player-black').filter(d => d.dataset.filled === 'true')).toHaveLength(1))
  expect(dots('player-white').filter(d => d.dataset.filled === 'true')).toHaveLength(0)
})

it('shows a number instead of dots for big targets', async () => {
  await start({ targets: { 1: 1, 2: 8 } })
  const white = within(screen.getByTestId('player-white'))
  const black = within(screen.getByTestId('player-black'))
  expect(white.getByTestId('cap-count').textContent).toBe('0 / 8')
  expect(white.queryAllByTestId('cap-dot')).toHaveLength(0)
  expect(black.getAllByTestId('cap-dot')).toHaveLength(1)
  expect(white.getByLabelText('따낸 돌 0 / 8')).toBeTruthy()
  expect(black.getByLabelText('따낸 돌 0 / 1')).toBeTruthy()
})

it('one more game starts fresh with the same setup', async () => {
  const user = userEvent.setup()
  await start()
  tap('a2'); tap('a1'); tap('b1')
  await user.click(await screen.findByRole('button', { name: '한 판 더' }))
  await vi.waitFor(() => expect(screen.queryAllByTestId('stone-b')).toHaveLength(0))
  await vi.waitFor(async () => expect((await loadCurrentGame())?.moves).toEqual([]))
})

it('self-play shows the winner without a head-to-head record line', async () => {
  const kid = await createProfile('아이', '🐯')
  await updateAppSettings({ lastProfileId: kid.id })
  await saveCurrentGame({ kind: 'capture', size: 5, blackProfileId: kid.id, whiteProfileId: kid.id,
    targets: { 1: 1, 2: 1 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true } }, [])
  render(
    <ProfileProvider>
      <MemoryRouter initialEntries={['/game/play']}>
        <Routes><Route path="/game/play" element={<GamePlay />} /></Routes>
      </MemoryRouter>
    </ProfileProvider>,
  )
  await screen.findByTestId('board')
  tap('a2'); tap('a1'); tap('b1')
  expect(await screen.findAllByText('아이 승리!')).toHaveLength(2)
  expect(screen.queryByTestId('scoreboard')).toBeNull()
})

it('top bar shows the goal and links home and settings', async () => {
  await start({ size: 5, targets: { 1: 2, 2: 2 } })
  expect(screen.getByText('5줄 · 2개 따내면 승리')).toBeTruthy()
  expect(screen.getByRole('link', { name: '홈' }).getAttribute('href')).toBe('/home')
  expect(screen.getByRole('link', { name: '설정' }).getAttribute('href')).toBe('/settings')
})

it('a double tap on 한 판 더 starts only one new game', async () => {
  const user = userEvent.setup()
  await start()
  tap('a2'); tap('a1'); tap('b1')
  const again = await screen.findByRole('button', { name: '한 판 더' })
  await user.dblClick(again)
  expect(again.hasAttribute('disabled')).toBe(true)
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await vi.waitFor(async () => expect((await loadCurrentGame())?.moves).toEqual([]))
  expect(screen.queryAllByTestId('stone-b')).toHaveLength(0)
})

it('goes home when the saved game is broken', async () => {
  await start({}, ['c3', 'c3'], false)
  expect(await screen.findByText('HOME')).toBeTruthy()
  expect(await loadCurrentGame()).toBeUndefined()
})

it('has no undo or resign buttons', async () => {
  await start({ allowUndo: true }, ['c3'])
  expect(screen.queryByRole('button', { name: /무르기/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /기권/ })).toBeNull()
})

it('the top player panel faces the top player', async () => {
  await start()
  expect(screen.getByTestId('player-white').classList.contains('flipped')).toBe(true)
  expect(screen.getByTestId('player-black').classList.contains('flipped')).toBe(false)
})

it('illegal message faces whoever is to play', async () => {
  await start({}, ['a2', 'c3', 'b1'])
  tap('a1')
  expect((await screen.findByRole('status')).classList.contains('flipped')).toBe(true)
})

it('illegal message for black is not flipped', async () => {
  await start({}, ['c3', 'a2', 'c4', 'b1'])
  tap('a1')
  expect((await screen.findByRole('status')).classList.contains('flipped')).toBe(false)
})

it('shows a result card for each player', async () => {
  await start()
  tap('a2'); tap('a1'); tap('b1')
  const cards = await screen.findAllByTestId('result-card')
  expect(cards).toHaveLength(2)
  expect(cards[0].classList.contains('flipped')).toBe(true)
  expect(cards[1].classList.contains('flipped')).toBe(false)
  for (const c of cards) expect(within(c).getByText('아이 승리!')).toBeTruthy()
  expect(within(cards[0]).queryByRole('button')).toBeNull()
  expect(within(cards[1]).getByRole('button', { name: '한 판 더' })).toBeTruthy()
})

it('screen readers hear the result once and can read the captured stones', async () => {
  await start()
  expect(within(screen.getByTestId('player-black')).getByRole('img', { name: '따낸 돌 0 / 1' })).toBeTruthy()
  tap('a2'); tap('a1'); tap('b1')
  await screen.findAllByTestId('result-card')
  expect(screen.getAllByRole('heading', { name: '아이 승리!' })).toHaveLength(1)
})

it('an old resignation between the same pair is not in the result score', async () => {
  const kid = await createProfile('아이', '🐯')
  const dad = await createProfile('아빠', '🐻')
  const setup: GameSetup = { kind: 'capture', size: 5, blackProfileId: kid.id, whiteProfileId: dad.id,
    targets: { 1: 1, 2: 1 }, allowUndo: false, display: { atari: true, liberties: false, lastMove: true } }
  await addGameRecord({ setup, moves: [], winner: 2, reason: 'resign', playedAt: 1 })
  await saveCurrentGame(setup, [])
  render(
    <ProfileProvider>
      <MemoryRouter initialEntries={['/game/play']}>
        <Routes><Route path="/game/play" element={<GamePlay />} /></Routes>
      </MemoryRouter>
    </ProfileProvider>,
  )
  await screen.findByTestId('board')
  tap('a2'); tap('a1'); tap('b1')
  expect((await screen.findByTestId('scoreboard')).textContent).toContain('아이 1 : 0 아빠')
})

it('tells the players when a move could not be saved', async () => {
  await start()
  vi.spyOn(db.currentGame, 'put').mockRejectedValue(new Error('quota'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  tap('c3')
  expect((await screen.findByRole('alert')).textContent).toBe('저장하지 못했어요. 앱을 닫으면 이 판이 사라질 수 있어요')
  vi.restoreAllMocks()
})

it('goes home and keeps the saved game when it cannot be read', async () => {
  const read = vi.spyOn(db.currentGame, 'get').mockRejectedValue(new Error('blocked'))
  await start({}, ['c3'], false)
  expect(await screen.findByText('HOME')).toBeTruthy()
  read.mockRestore()
  expect((await loadCurrentGame())?.moves).toEqual(['c3'])
})

it('한 판 더 can be tapped again after the new game could not be saved', async () => {
  const user = userEvent.setup()
  await start({}, ['a2', 'a1'])
  tap('b1')
  const again = await screen.findByRole('button', { name: '한 판 더' })
  const write = vi.spyOn(db.currentGame, 'put').mockRejectedValue(new Error('full'))
  await user.click(again)
  expect((await screen.findByRole('alert')).textContent).toBe('시작하지 못했어요. 다시 눌러 주세요')
  write.mockRestore()
  await user.click(again)
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect((await loadCurrentGame())?.moves).toEqual([])
})

it('starts locked, and remembers a turned and unlocked screen for the next game', async () => {
  const user = userEvent.setup()
  await start()
  const lock = screen.getByRole('button', { name: '화면 고정' })
  expect(lock.getAttribute('aria-pressed')).toBe('true')
  await user.click(screen.getByRole('button', { name: '화면 돌리기' }))
  await user.click(lock)
  expect(screen.getByTestId('turn').getAttribute('data-turn')).toBe('90')
  await vi.waitFor(async () => expect((await getAppSettings()).screenTurn).toEqual({ turn: 90, locked: false }))
  cleanup()
  await start()
  expect(screen.getByTestId('turn').getAttribute('data-turn')).toBe('90')
  expect(screen.getByRole('button', { name: '화면 고정' }).getAttribute('aria-pressed')).toBe('false')
})
