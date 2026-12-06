import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db, type GameSetup as Setup } from '../lib/storage/db'
import { createProfile, getAppSettings, loadCurrentGame, saveCurrentGame, updateAppSettings } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import GameSetup from './GameSetup'

beforeEach(() => db.delete().then(() => db.open()))

const renderSetup = () => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={['/game/new']}>
      <Routes>
        <Route path="/game/new" element={<GameSetup />} />
        <Route path="/game/play" element={<p>PLAY</p>} />
      </Routes>
    </MemoryRouter>
  </ProfileProvider>,
)

async function twoProfiles() {
  const a = await createProfile('아이', '🐯')
  const b = await createProfile('아빠', '🐻')
  await updateAppSettings({ lastProfileId: a.id })
  return { a, b }
}
const group = (name: string) => screen.getByRole('radiogroup', { name })
const startAndLoad = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: '시작' }))
  await screen.findByText('PLAY')
  return (await loadCurrentGame())!
}

it('starts a game with chosen size and per-color targets', async () => {
  const user = userEvent.setup()
  const { a, b } = await twoProfiles()
  await saveCurrentGame({ kind: 'capture', size: 9, blackProfileId: b.id, whiteProfileId: a.id,
    targets: { 1: 1, 2: 1 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true } }, ['c3'])
  renderSetup()
  await user.click(await screen.findByRole('button', { name: '7줄 · 2개' }))
  await user.click(screen.getByRole('button', { name: /자세히/ }))
  await user.click(within(group('흑 목표')).getByRole('radio', { name: '3' }))
  const cur = await startAndLoad(user)
  expect(cur.setup).toMatchObject({ size: 7, targets: { 1: 3, 2: 2 }, blackProfileId: a.id, whiteProfileId: b.id })
  expect(cur.moves).toEqual([])
  expect((await getAppSettings()).lastGameSetup?.size).toBe(7)
})

it('board tile sets both targets', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await user.click(await screen.findByRole('button', { name: '9줄 · 3개' }))
  expect((await startAndLoad(user)).setup.targets).toEqual({ 1: 3, 2: 3 })
})

it('custom targets survive', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await user.click(await screen.findByRole('button', { name: '7줄 · 2개' }))
  await user.click(screen.getByRole('button', { name: /자세히/ }))
  await user.click(within(group('백 목표')).getByRole('radio', { name: '5' }))
  expect((await startAndLoad(user)).setup.targets).toEqual({ 1: 2, 2: 5 })
})

it('defaults to the last game setup', async () => {
  const user = userEvent.setup()
  const { a, b } = await twoProfiles()
  const last: Setup = { kind: 'capture', size: 9, blackProfileId: a.id, whiteProfileId: b.id,
    targets: { 1: 2, 2: 4 }, allowUndo: false, display: { atari: false, liberties: true, lastMove: true } }
  await updateAppSettings({ lastGameSetup: last })
  renderSetup()
  expect((await screen.findByRole('button', { name: '9줄 · 3개' })).getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByText('지금 목표: 9줄 · 흑 2개 / 백 4개')).toBeTruthy()
  expect(screen.getByRole('button', { name: '5줄 · 1개' }).getAttribute('aria-pressed')).toBe('false')
  await user.click(screen.getByRole('button', { name: /자세히/ }))
  expect(within(group('흑 목표')).getByRole('radio', { name: '2' }).getAttribute('aria-checked')).toBe('true')
  expect(within(group('백 목표')).getByRole('radio', { name: '4' }).getAttribute('aria-checked')).toBe('true')
})

it('swap exchanges black and white', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await user.click(await screen.findByRole('button', { name: /흑백 바꾸기/ }))
  expect(within(group('흑')).getByRole('radio', { name: '아빠' }).getAttribute('aria-checked')).toBe('true')
  expect(within(group('백')).getByRole('radio', { name: '아이' }).getAttribute('aria-checked')).toBe('true')
})

it('five profiles are all selectable', async () => {
  const user = userEvent.setup()
  const ids: string[] = []
  for (const n of ['아이', '아빠', '엄마', '형', '누나']) ids.push((await createProfile(n, '🐯')).id)
  await updateAppSettings({ lastProfileId: ids[0] })
  renderSetup()
  await screen.findByRole('button', { name: '시작' })
  await user.click(within(group('백')).getByRole('radio', { name: '누나' }))
  expect((await startAndLoad(user)).setup.whiteProfileId).toBe(ids[4])
})

it('lets one profile play both colours', async () => {
  const user = userEvent.setup()
  const solo = await createProfile('아이', '🐯')
  await updateAppSettings({ lastProfileId: solo.id })
  renderSetup()
  await screen.findByRole('button', { name: '시작' })
  expect((await startAndLoad(user)).setup).toMatchObject({ blackProfileId: solo.id, whiteProfileId: solo.id })
})

it('has no dropdowns', async () => {
  await twoProfiles()
  const { container } = renderSetup()
  await screen.findByRole('button', { name: '시작' })
  expect(container.querySelector('select')).toBeNull()
})

it('toggles live under 자세히', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await screen.findByRole('button', { name: '시작' })
  expect(screen.queryByRole('button', { name: /무르기/ })).toBeNull()
  await user.click(screen.getByRole('button', { name: /자세히/ }))
  const undo = screen.getByRole('button', { name: /무르기/ })
  expect(undo.getAttribute('aria-pressed')).toBe('true')
  await user.click(undo)
  expect((await startAndLoad(user)).setup.allowUndo).toBe(false)
})

it('a tile is only marked when its goal is the one that will be played', async () => {
  const { a, b } = await twoProfiles()
  await updateAppSettings({ lastGameSetup: { kind: 'capture', size: 7, blackProfileId: a.id, whiteProfileId: b.id,
    targets: { 1: 1, 2: 3 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true } } })
  renderSetup()
  expect((await screen.findByRole('button', { name: '7줄 · 2개' })).getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByText('지금 목표: 7줄 · 흑 1개 / 백 3개')).toBeTruthy()
})

it('marks the tile when the last setup matches it', async () => {
  const { a, b } = await twoProfiles()
  await updateAppSettings({ lastGameSetup: { kind: 'capture', size: 9, blackProfileId: a.id, whiteProfileId: b.id,
    targets: { 1: 3, 2: 3 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true } } })
  renderSetup()
  expect((await screen.findByRole('button', { name: '9줄 · 3개' })).getAttribute('aria-pressed')).toBe('true')
})
