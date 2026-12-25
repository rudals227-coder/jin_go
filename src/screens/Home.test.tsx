import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db, type GameSetup } from '../lib/storage/db'
import { addGameRecord, createProfile, loadCurrentGame, saveCurrentGame } from '../lib/storage/repo'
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
        <Route path="/records" element={<p>RECORDS</p>} />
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
  return { kid, dad }
}

it('shows resume only with a current game', async () => {
  await family()
  renderHome()
  await screen.findByRole('button', { name: '대국하기' })
  expect(screen.queryByRole('button', { name: /이어 두기/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /연습/ })).toBeNull()
})

it('gear opens settings', async () => {
  const user = userEvent.setup()
  await family()
  renderHome()
  await user.click(await screen.findByRole('link', { name: '설정' }))
  await screen.findByText('SETTINGS')
})

it('tells once that the saved game could not be loaded', async () => {
  const { kid, dad } = await family()
  await saveCurrentGame(setupOf(kid.id, dad.id), ['c3', 'c3'])
  renderHome()
  expect((await screen.findByRole('status')).textContent).toBe('이어 둘 대국을 불러오지 못했어요')
  expect(screen.queryByRole('button', { name: /이어 두기/ })).toBeNull()
})

it('resume line names both players and the move', async () => {
  const user = userEvent.setup()
  const { kid, dad } = await family()
  await saveCurrentGame(setupOf(kid.id, dad.id), ['c3'])
  renderHome()
  const resume = await screen.findByRole('button', { name: /이어 두기/ })
  expect(resume.textContent).toContain('🐯 아이 vs 🐻 아빠 · 5줄 · 2수째')
  await user.click(resume)
  await screen.findByText('PLAY')
})

it('self-play resume says 혼자', async () => {
  const { kid } = await family()
  await saveCurrentGame(setupOf(kid.id, kid.id), [])
  renderHome()
  expect((await screen.findByRole('button', { name: /이어 두기/ })).textContent).toContain('🐯 혼자 · 5줄 · 1수째')
})

it('resume line survives a deleted player', async () => {
  const { kid } = await family()
  await saveCurrentGame(setupOf(kid.id, 'gone'), [])
  renderHome()
  expect((await screen.findByRole('button', { name: /이어 두기/ })).textContent).toContain('vs ?')
})

it('shows home with no profiles', async () => {
  const user = userEvent.setup()
  renderHome()
  expect(await screen.findByText('바둑 두자!')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: '대국하기' }))
  await screen.findByText('NEW')
})

it('shows the family ranking and opens records', async () => {
  const user = userEvent.setup()
  const { kid, dad } = await family()
  for (let i = 0; i < 2; i++) await addGameRecord({ setup: setupOf(dad.id, kid.id), moves: [], winner: 1, reason: 'capture', playedAt: i })
  renderHome()
  const card = await screen.findByRole('link', { name: /우리 집 순위/ })
  expect(card.textContent).toContain('🏆 우리 집 순위')
  expect(card.textContent).toMatch(/1.*🐻.*아빠.*2승 0패/)
  expect(card.textContent).toMatch(/2.*🐯.*아이.*0승 2패/)
  await user.click(card)
  await screen.findByText('RECORDS')
})

it('hides the ranking with no counted games', async () => {
  const { kid, dad } = await family()
  await addGameRecord({ setup: setupOf(dad.id, kid.id), moves: [], winner: 1, reason: 'resign', playedAt: 1 })
  renderHome()
  await screen.findByRole('button', { name: '대국하기' })
  expect(screen.queryByText(/우리 집 순위/)).toBeNull()
})

it('hides the ranking when only deleted players have games', async () => {
  await family()
  await addGameRecord({ setup: setupOf('gone-1', 'gone-2'), moves: [], winner: 1, reason: 'capture', playedAt: 1 })
  renderHome()
  await screen.findByRole('button', { name: '대국하기' })
  expect(screen.queryByText(/우리 집 순위/)).toBeNull()
})

it('the ranking is a link whose list screen readers can read', async () => {
  const { kid, dad } = await family()
  await addGameRecord({ setup: setupOf(dad.id, kid.id), moves: [], winner: 1, reason: 'capture', playedAt: 1 })
  renderHome()
  const link = await screen.findByRole('link', { name: /우리 집 순위/ })
  expect(within(link).getByRole('list').textContent).toContain('1승 0패')
})

it('✕ ends the game in progress without counting it', async () => {
  const user = userEvent.setup()
  const { kid, dad } = await family()
  await saveCurrentGame(setupOf(kid.id, dad.id), ['c3'])
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderHome()
  const end = await screen.findByRole('button', { name: '대국 끝내기' })
  await user.click(end)
  expect(await loadCurrentGame()).toBeTruthy()
  confirm.mockReturnValue(true)
  await user.click(end)
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: /이어 두기/ })).toBeNull())
  expect(screen.queryByRole('button', { name: '대국 끝내기' })).toBeNull()
  expect(await loadCurrentGame()).toBeUndefined()
  expect(await db.games.count()).toBe(0)
  confirm.mockRestore()
})
