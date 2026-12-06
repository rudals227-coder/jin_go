import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db, type GameSetup } from '../lib/storage/db'
import { createProfile, saveCurrentGame, updateAppSettings } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import Home from './Home'

beforeEach(() => db.delete().then(() => db.open()))

const renderHome = () => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={['/home']}>
      <Routes>
        <Route path="/home" element={<Home />} />
        <Route path="/" element={<p>PICKER</p>} />
        <Route path="/settings" element={<p>SETTINGS</p>} />
        <Route path="/game/new" element={<p>NEW</p>} />
        <Route path="/game/play" element={<p>PLAY</p>} />
      </Routes>
    </MemoryRouter>
  </ProfileProvider>,
)

const setupOf = (black: string, white: string, size: 5 | 7 | 9 = 5): GameSetup => ({
  kind: 'capture', size, blackProfileId: black, whiteProfileId: white, targets: { 1: 1, 2: 1 },
  allowUndo: true, display: { atari: true, liberties: false, lastMove: true },
})

async function family() {
  const kid = await createProfile('아이', '🐯')
  const dad = await createProfile('아빠', '🐻')
  await updateAppSettings({ lastProfileId: kid.id })
  return { kid, dad }
}

it('shows resume only with a current game', async () => {
  await family()
  renderHome()
  await screen.findByRole('button', { name: /대국/ })
  expect(screen.queryByRole('button', { name: /이어 두기/ })).toBeNull()
})

it('resume card names the opponent and the move number', async () => {
  const user = userEvent.setup()
  const { kid, dad } = await family()
  await saveCurrentGame(setupOf(dad.id, kid.id, 7), ['c3', 'c4', 'd4', 'd5', 'e4'])
  renderHome()
  const resume = await screen.findByRole('button', { name: /이어 두기/ })
  expect(resume.textContent).toContain('아빠와 7줄 · 6수째')
  await user.click(resume)
  await screen.findByText('PLAY')
})

it('self-play resume says 혼자', async () => {
  const { kid } = await family()
  await saveCurrentGame(setupOf(kid.id, kid.id), [])
  renderHome()
  expect((await screen.findByRole('button', { name: /이어 두기/ })).textContent).toContain('혼자 5줄 · 1수째')
})

it('gear opens settings', async () => {
  const user = userEvent.setup()
  await family()
  renderHome()
  await user.click(await screen.findByRole('link', { name: '설정' }))
  await screen.findByText('SETTINGS')
})

it('profile chip goes to picker', async () => {
  const user = userEvent.setup()
  await family()
  renderHome()
  await user.click(await screen.findByRole('link', { name: /아이/ }))
  await screen.findByText('PICKER')
})

it('tells once that the saved game could not be loaded', async () => {
  const { kid, dad } = await family()
  await saveCurrentGame(setupOf(kid.id, dad.id), ['c3', 'c3'])
  renderHome()
  expect((await screen.findByRole('status')).textContent).toBe('이어 둘 대국을 불러오지 못했어요')
  expect(screen.queryByRole('button', { name: /이어 두기/ })).toBeNull()
})

it('opens practice', async () => {
  await family()
  render(
    <ProfileProvider>
      <MemoryRouter initialEntries={['/home']}>
        <Routes>
          <Route path="/home" element={<Home />} />
          <Route path="/practice" element={<p>PRACTICE</p>} />
        </Routes>
      </MemoryRouter>
    </ProfileProvider>,
  )
  const btn = await screen.findByRole('button', { name: /연습/ })
  expect(btn.hasAttribute('disabled')).toBe(false)
  expect(btn.textContent).toContain('1~2단계')
  await userEvent.click(btn)
  expect(screen.getByText('PRACTICE')).toBeTruthy()
})
