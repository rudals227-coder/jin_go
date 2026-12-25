import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { getAppSettings } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import Settings from './Settings'

beforeEach(() => db.delete().then(() => db.open()))

function Where() {
  const l = useLocation()
  return <p>AT {l.pathname}{l.search}</p>
}
const renderSettings = (entries = ['/settings']) => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  </ProfileProvider>,
)

it('toggles sound and double tap', async () => {
  const user = userEvent.setup()
  renderSettings()
  const sound = await screen.findByRole('button', { name: /효과음/ })
  expect(sound.getAttribute('aria-pressed')).toBe('true')
  await user.click(sound)
  expect(sound.getAttribute('aria-pressed')).toBe('false')
  await user.click(screen.getByRole('button', { name: /두 번 탭해서 두기/ }))
  await vi.waitFor(async () => expect(await getAppSettings()).toMatchObject({ sound: false, doubleTap: true }))
})

it('profile management opens /profiles', async () => {
  const user = userEvent.setup()
  renderSettings()
  await user.click(await screen.findByRole('link', { name: /프로필 관리/ }))
  expect(await screen.findByText('AT /profiles')).toBeTruthy()
})

it('back returns to where settings was opened from', async () => {
  const user = userEvent.setup()
  renderSettings(['/game/play', '/settings'])
  await user.click(await screen.findByRole('button', { name: /돌아가기/ }))
  expect(await screen.findByText('AT /game/play')).toBeTruthy()
})

it('back goes home when settings was the first page', async () => {
  const user = userEvent.setup()
  renderSettings()
  await user.click(await screen.findByRole('button', { name: /돌아가기/ }))
  expect(await screen.findByText('AT /home')).toBeTruthy()
})

it('opens with defaults when the saved settings cannot be read', async () => {
  const read = vi.spyOn(db.appSettings, 'get').mockRejectedValue(new Error('blocked'))
  renderSettings()
  expect((await screen.findByRole('button', { name: /효과음/ })).getAttribute('aria-pressed')).toBe('true')
  read.mockRestore()
})
