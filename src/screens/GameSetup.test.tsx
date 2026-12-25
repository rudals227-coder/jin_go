import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { db, type GameSetup as Setup } from '../lib/storage/db'
import { createProfile, getAppSettings, loadCurrentGame, updateAppSettings } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import GameSetup from './GameSetup'

beforeEach(() => db.delete().then(() => db.open()))

function Play() {
  const navigate = useNavigate()
  return <><p>PLAY</p><button type="button" onClick={() => navigate(-1)}>BACK</button></>
}

const renderSetup = () => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={['/game/new']}>
      <Routes>
        <Route path="/game/new" element={<GameSetup />} />
        <Route path="/game/play" element={<Play />} />
      </Routes>
    </MemoryRouter>
  </ProfileProvider>,
)

async function twoProfiles() {
  const a = await createProfile('아이', '🐯')
  const b = await createProfile('아빠', '🐻')
  return { a, b }
}
const lastSetup = (patch: Partial<Setup>): Setup => ({
  kind: 'capture', size: 5, blackProfileId: '', whiteProfileId: '', targets: { 1: 1, 2: 1 },
  allowUndo: true, display: { atari: true, liberties: false, lastMove: true }, ...patch,
})
const start = () => screen.getByRole('button', { name: '시작' })
const startAndLoad = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(start())
  await screen.findByText('PLAY')
  return (await loadCurrentGame())!
}
const pickBoth = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: /^아이/ }))
  await user.click(screen.getByRole('button', { name: /^아빠/ }))
}
const stepper = (c: '흑' | '백') => within(screen.getByRole('group', { name: `${c} 따낼 돌` }))
const times = async (n: number, f: () => Promise<void>) => { for (let i = 0; i < n; i++) await f() }

it('starts only after two players are picked', async () => {
  const user = userEvent.setup()
  const { a, b } = await twoProfiles()
  renderSetup()
  await screen.findByRole('button', { name: /^아이/ })
  expect(start().hasAttribute('disabled')).toBe(true)
  expect(screen.getByText('2명을 골라 주세요')).toBeTruthy()
  await pickBoth(user)
  expect(screen.queryByText('2명을 골라 주세요')).toBeNull()
  const cur = await startAndLoad(user)
  expect(cur.setup).toMatchObject({ size: 5, blackProfileId: a.id, whiteProfileId: b.id, targets: { 1: 1, 2: 1 }, allowUndo: false })
  expect(cur.moves).toEqual([])
  expect((await getAppSettings()).lastGameSetup?.blackProfileId).toBe(a.id)
})

it('badges show who is black and white', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await pickBoth(user)
  expect(screen.getByRole('button', { name: '아이 흑' }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: '아빠 백' }).getAttribute('aria-pressed')).toBe('true')
})

it('swap exchanges players and their handicap', async () => {
  const user = userEvent.setup()
  const { a, b } = await twoProfiles()
  renderSetup()
  await pickBoth(user)
  await user.click(screen.getByRole('button', { name: /핸디캡/ }))
  await times(7, () => user.click(stepper('백').getByRole('button', { name: '늘리기' })))
  await user.click(screen.getByRole('button', { name: /바꾸기/ }))
  expect((await startAndLoad(user)).setup).toMatchObject({ blackProfileId: b.id, whiteProfileId: a.id, targets: { 1: 8, 2: 1 } })
})

it('board tile resets targets', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await pickBoth(user)
  await user.click(screen.getByRole('button', { name: /핸디캡/ }))
  await times(2, () => user.click(stepper('흑').getByRole('button', { name: '늘리기' })))
  await user.click(screen.getByRole('button', { name: '9줄' }))
  expect((await startAndLoad(user)).setup).toMatchObject({ size: 9, targets: { 1: 3, 2: 3 } })
})

it('handicap off restores defaults', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await pickBoth(user)
  const hc = screen.getByRole('button', { name: /핸디캡/ })
  await user.click(hc)
  await user.click(stepper('흑').getByRole('button', { name: '늘리기' }))
  await user.click(hc)
  expect(screen.queryByRole('group', { name: '흑 따낼 돌' })).toBeNull()
  expect((await startAndLoad(user)).setup.targets).toEqual({ 1: 1, 2: 1 })
})

it('handicap buttons stop at 1 and 10', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await pickBoth(user)
  await user.click(screen.getByRole('button', { name: /핸디캡/ }))
  expect(stepper('흑').getByRole('button', { name: '줄이기' }).hasAttribute('disabled')).toBe(true)
  await times(9, () => user.click(stepper('흑').getByRole('button', { name: '늘리기' })))
  expect(stepper('흑').getByText('10')).toBeTruthy()
  expect(stepper('흑').getByRole('button', { name: '늘리기' }).hasAttribute('disabled')).toBe(true)
})

it('defaults to the last game setup', async () => {
  const { a, b } = await twoProfiles()
  await updateAppSettings({ lastGameSetup: lastSetup({
    size: 7, blackProfileId: b.id, whiteProfileId: a.id, targets: { 1: 2, 2: 5 }, allowUndo: false }) })
  renderSetup()
  expect((await screen.findByRole('button', { name: '아빠 흑' })).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: '아이 백' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '7줄' }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: /핸디캡/ }).getAttribute('aria-pressed')).toBe('true')
  expect(stepper('백').getByText('5')).toBeTruthy()
})

it('opens with nobody picked when a last player was deleted', async () => {
  const { a } = await twoProfiles()
  await updateAppSettings({ lastGameSetup: lastSetup({ blackProfileId: a.id, whiteProfileId: 'gone' }) })
  renderSetup()
  expect((await screen.findByRole('button', { name: '아이' })).getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByRole('button', { name: '아빠' }).getAttribute('aria-pressed')).toBe('false')
  expect(start().hasAttribute('disabled')).toBe(true)
})

it('a new profile fills the empty seat', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderSetup()
  await user.click(await screen.findByRole('button', { name: '아이' }))
  await user.click(screen.getByRole('button', { name: /새 프로필/ }))
  await user.type(screen.getByLabelText('이름'), '엄마')
  await user.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByRole('button', { name: '엄마 백' })).toBeTruthy()
  expect(start().hasAttribute('disabled')).toBe(false)
})

it('hides the add button at five profiles', async () => {
  for (const n of ['아이', '아빠', '엄마', '형', '누나']) await createProfile(n, '🐯')
  renderSetup()
  await screen.findByRole('button', { name: '누나' })
  expect(screen.queryByRole('button', { name: /새 프로필/ })).toBeNull()
})

it('has no dropdowns', async () => {
  await twoProfiles()
  const { container } = renderSetup()
  await screen.findByRole('button', { name: '시작' })
  expect(container.querySelector('select')).toBeNull()
})

it('a double tap on 시작 starts the game once', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await pickBoth(user)
  await user.dblClick(start())
  await screen.findByText('PLAY')
  await user.click(screen.getByRole('button', { name: 'BACK' }))
  expect(await screen.findByRole('heading', { name: '대국 준비' })).toBeTruthy()
})

it('has no undo option', async () => {
  await twoProfiles()
  renderSetup()
  await screen.findByRole('button', { name: '시작' })
  expect(screen.queryByRole('button', { name: /무르기/ })).toBeNull()
})

it('still opens with defaults when the saved settings cannot be read', async () => {
  await twoProfiles()
  vi.spyOn(db.appSettings, 'get').mockRejectedValue(new Error('blocked'))
  renderSetup()
  expect(await screen.findByRole('button', { name: '5줄' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '아이' }).getAttribute('aria-pressed')).toBe('false')
  vi.restoreAllMocks()
})

it('a new profile is seated even if the profile list cannot be reloaded', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderSetup()
  await user.click(await screen.findByRole('button', { name: '아이' }))
  await user.click(screen.getByRole('button', { name: /새 프로필/ }))
  await user.type(screen.getByLabelText('이름'), '엄마')
  vi.spyOn(db.profiles, 'toArray').mockRejectedValue(new Error('blocked'))
  await user.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByRole('button', { name: '엄마 백' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: '저장' })).toBeNull()
  vi.restoreAllMocks()
})

it('starts a 13-line game with a goal of 5', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await pickBoth(user)
  await user.click(screen.getByRole('button', { name: '13줄' }))
  expect((await startAndLoad(user)).setup).toMatchObject({ size: 13, targets: { 1: 5, 2: 5 } })
})

it('start can be tapped again after the game could not be saved', async () => {
  const user = userEvent.setup()
  await twoProfiles()
  renderSetup()
  await pickBoth(user)
  const write = vi.spyOn(db.currentGame, 'put').mockRejectedValue(new Error('full'))
  await user.click(start())
  expect((await screen.findByRole('alert')).textContent).toBe('시작하지 못했어요. 다시 눌러 주세요')
  write.mockRestore()
  await startAndLoad(user)
})
