import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { parsePoint } from '@engine'
import { boardGeometry } from '../components/board/geometry'
import { db, type GameSetup } from '../lib/storage/db'
import { createProfile, loadCurrentGame, saveCurrentGame, updateAppSettings } from '../lib/storage/repo'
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
  expect(await screen.findByText('아이 승리!')).toBeTruthy()
  expect(screen.getByText('돌 1개를 따냈어요')).toBeTruthy()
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

it('resign asks for confirmation and the resigning side loses', async () => {
  const user = userEvent.setup()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  await start()
  await user.click(screen.getByRole('button', { name: /기권/ }))
  expect(confirm).toHaveBeenCalled()
  expect(await screen.findByText('아빠 승리!')).toBeTruthy()
  expect(within(screen.getByRole('dialog')).getByText('아이가 기권했어요')).toBeTruthy()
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
  expect(await screen.findByText('아이 승리!')).toBeTruthy()
  expect(screen.queryByTestId('scoreboard')).toBeNull()
})

it('hides undo when the game does not allow it', async () => {
  await start({ allowUndo: false })
  expect(screen.queryByRole('button', { name: /무르기/ })).toBeNull()
  expect(screen.getByRole('button', { name: /기권/ })).toBeTruthy()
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
