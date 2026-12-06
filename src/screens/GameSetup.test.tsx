import { render, screen } from '@testing-library/react'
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

it('starts a game with chosen size and per-color targets', async () => {
  const user = userEvent.setup()
  const { a, b } = await twoProfiles()
  await saveCurrentGame({ kind: 'capture', size: 9, blackProfileId: b.id, whiteProfileId: a.id,
    targets: { 1: 1, 2: 1 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true } }, ['c3'])
  renderSetup()
  await user.click(await screen.findByRole('button', { name: '7×7' }))
  await user.click(screen.getByRole('button', { name: '흑 목표 늘리기' }))
  await user.click(screen.getByRole('button', { name: '흑 목표 늘리기' }))
  await user.click(screen.getByRole('button', { name: '시작' }))
  await screen.findByText('PLAY')
  const cur = await loadCurrentGame()
  expect(cur?.setup).toMatchObject({ size: 7, targets: { 1: 3, 2: 1 }, blackProfileId: a.id, whiteProfileId: b.id })
  expect(cur?.moves).toEqual([])
  expect((await getAppSettings()).lastGameSetup?.size).toBe(7)
})

it('defaults to the last game setup', async () => {
  const { a, b } = await twoProfiles()
  const last: Setup = { kind: 'capture', size: 9, blackProfileId: a.id, whiteProfileId: b.id,
    targets: { 1: 2, 2: 4 }, allowUndo: false, display: { atari: false, liberties: true, lastMove: true } }
  await updateAppSettings({ lastGameSetup: last })
  renderSetup()
  expect((await screen.findByRole('button', { name: '9×9' })).getAttribute('aria-pressed')).toBe('true')
  expect((screen.getByRole('button', { name: '5×5' })).getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByTestId('target-1').textContent).toBe('2')
  expect(screen.getByTestId('target-2').textContent).toBe('4')
})

it('caps targets at 1..5', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  const up = await screen.findByRole('button', { name: '백 목표 늘리기' })
  for (let i = 0; i < 7; i++) await user.click(up)
  expect(screen.getByTestId('target-2').textContent).toBe('5')
  const down = screen.getByRole('button', { name: '백 목표 줄이기' })
  for (let i = 0; i < 7; i++) await user.click(down)
  expect(screen.getByTestId('target-2').textContent).toBe('1')
})

it('lets one profile play both colours', async () => {
  const user = userEvent.setup()
  const solo = await createProfile('아이', '🐯')
  await updateAppSettings({ lastProfileId: solo.id })
  renderSetup()
  await user.click(await screen.findByRole('button', { name: '시작' }))
  await screen.findByText('PLAY')
  expect((await loadCurrentGame())?.setup).toMatchObject({ blackProfileId: solo.id, whiteProfileId: solo.id })
})
