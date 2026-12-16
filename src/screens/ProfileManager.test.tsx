import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { createProfile, listProfiles } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import ProfileManager from './ProfileManager'

beforeEach(() => db.delete().then(() => db.open()))

function Where() {
  const l = useLocation()
  return <p>AT {l.pathname}</p>
}
const renderManager = (entries = ['/profiles']) => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/profiles" element={<ProfileManager />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  </ProfileProvider>,
)

it('hides the add card at 5 profiles', async () => {
  for (let i = 0; i < 5; i++) await createProfile(`p${i}`, '🐯')
  renderManager()
  await screen.findByRole('button', { name: 'p4' })
  expect(screen.queryByRole('button', { name: /추가/ })).toBeNull()
})

it('creates a profile and stays on the screen', async () => {
  const user = userEvent.setup()
  renderManager()
  expect(await screen.findByRole('heading', { name: '프로필 관리' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: /추가/ }))
  await user.type(screen.getByLabelText('이름'), '아이')
  await user.click(within(screen.getByRole('radiogroup', { name: '동물' })).getByRole('radio', { name: '🐻' }))
  await user.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByRole('button', { name: '아이' })).toBeTruthy()
  expect(screen.queryByText(/^AT /)).toBeNull()
  const [p] = await listProfiles()
  expect(p.avatar).toBe('🐻')
})

it('deletes a profile after confirmation', async () => {
  const user = userEvent.setup()
  await createProfile('아빠', '🐻')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderManager()
  await user.click(await screen.findByRole('button', { name: '아빠 지우기' }))
  expect(confirm).toHaveBeenCalledWith('"아빠" 프로필과 기록을 지울까요?')
  await vi.waitFor(async () => expect(await listProfiles()).toHaveLength(0))
  confirm.mockRestore()
})

it('renames via edit', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderManager()
  await user.click(await screen.findByRole('button', { name: '아이 바꾸기' }))
  const name = screen.getByLabelText('이름')
  await user.clear(name)
  await user.type(name, '준호')
  await user.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByRole('button', { name: '준호' })).toBeTruthy()
})

it('tapping a card opens its editor', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderManager()
  await user.click(await screen.findByRole('button', { name: '아이' }))
  expect((screen.getByLabelText('이름') as HTMLInputElement).value).toBe('아이')
})

it('back goes home when opened directly', async () => {
  const user = userEvent.setup()
  renderManager()
  await user.click(await screen.findByRole('button', { name: /돌아가기/ }))
  expect(await screen.findByText('AT /home')).toBeTruthy()
})

it('back returns to settings', async () => {
  const user = userEvent.setup()
  renderManager(['/settings', '/profiles'])
  await user.click(await screen.findByRole('button', { name: /돌아가기/ }))
  expect(await screen.findByText('AT /settings')).toBeTruthy()
})

it('a new profile starts with an animal nobody uses yet', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderManager()
  await user.click(await screen.findByRole('button', { name: /추가/ }))
  const animals = screen.getByRole('radiogroup', { name: '동물' })
  expect(within(animals).getByRole('radio', { name: '🐻' }).getAttribute('aria-checked')).toBe('true')
})

it('editing does not pop the keyboard and a backdrop tap keeps unsaved changes', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderManager()
  await user.click(await screen.findByRole('button', { name: '아이 바꾸기' }))
  expect(document.activeElement).not.toBe(screen.getByLabelText('이름'))
  await user.click(within(screen.getByRole('radiogroup', { name: '동물' })).getByRole('radio', { name: '🦊' }))
  await user.click(screen.getByTestId('sheet-backdrop'))
  expect(screen.getByRole('button', { name: '저장' })).toBeTruthy()
})

it('a backdrop tap closes an untouched editor', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderManager()
  await user.click(await screen.findByRole('button', { name: '아이 바꾸기' }))
  await user.click(screen.getByTestId('sheet-backdrop'))
  expect(screen.queryByRole('button', { name: '저장' })).toBeNull()
})

it('a double tap on 저장 creates one profile', async () => {
  const user = userEvent.setup()
  renderManager()
  await user.click(await screen.findByRole('button', { name: /추가/ }))
  await user.type(screen.getByLabelText('이름'), '아이')
  await user.dblClick(screen.getByRole('button', { name: '저장' }))
  await screen.findByRole('button', { name: '아이' })
  await vi.waitFor(async () => expect(await listProfiles()).toHaveLength(1))
  expect(await listProfiles()).toHaveLength(1)
})
