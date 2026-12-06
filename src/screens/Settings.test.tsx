import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { createProfile, getAppSettings, getProfileSettings, updateAppSettings } from '../lib/storage/repo'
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

it('profile management opens the picker in edit mode', async () => {
  const user = userEvent.setup()
  renderSettings()
  await user.click(await screen.findByRole('link', { name: /프로필 관리/ }))
  expect(await screen.findByText('AT /?edit=1')).toBeTruthy()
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

it('sets the current profile\'s practice display with three buttons', async () => {
  const user = userEvent.setup()
  const kid = await createProfile('아이', '🐯')
  await updateAppSettings({ lastProfileId: kid.id })
  renderSettings()
  expect(await screen.findByText('🐯 아이의 연습 판 표시')).toBeTruthy()
  const atari = screen.getByRole('radiogroup', { name: '단수 경고' })
  const libs = screen.getByRole('radiogroup', { name: '활로 표시' })
  expect(within(atari).getByRole('radio', { name: '자동' }).getAttribute('aria-checked')).toBe('true')
  await user.click(within(atari).getByRole('radio', { name: '켬' }))
  await user.click(within(libs).getByRole('radio', { name: '끔' }))
  expect(within(atari).getByRole('radio', { name: '켬' }).getAttribute('aria-checked')).toBe('true')
  await vi.waitFor(async () => expect(await getProfileSettings(kid.id)).toMatchObject({ atari: 'on', liberties: 'off' }))
  expect(screen.getByText('자동: 단수 경고 1~3단계, 활로 표시 1~2단계에서 켜짐')).toBeTruthy()
})

it('hides practice display without a profile', async () => {
  renderSettings()
  await screen.findByRole('button', { name: /효과음/ })
  expect(screen.queryByRole('radiogroup', { name: '단수 경고' })).toBeNull()
})

it('links to the adult puzzle review', async () => {
  const user = userEvent.setup()
  renderSettings()
  await user.click(await screen.findByRole('link', { name: /문제 확인/ }))
  expect(await screen.findByText('AT /review')).toBeTruthy()
})
