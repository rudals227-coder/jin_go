import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { createProfile, getAppSettings, listProfiles } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import ProfilePicker from './ProfilePicker'

beforeEach(() => db.delete().then(() => db.open()))

const renderPicker = (entry = '/') => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/" element={<ProfilePicker />} />
        <Route path="/home" element={<p>HOME</p>} />
      </Routes>
    </MemoryRouter>
  </ProfileProvider>,
)

it('hides the add card at 5 profiles', async () => {
  for (let i = 0; i < 5; i++) await createProfile(`p${i}`, '🐯')
  renderPicker()
  await screen.findByRole('button', { name: 'p4' })
  expect(screen.queryByRole('button', { name: /추가/ })).toBeNull()
})

it('creates a profile and selecting it goes home and remembers it', async () => {
  const user = userEvent.setup()
  renderPicker()
  await user.click(await screen.findByRole('button', { name: /추가/ }))
  await user.type(screen.getByLabelText('이름'), '아이')
  await user.click(within(screen.getByRole('radiogroup', { name: '동물' })).getByRole('radio', { name: '🐻' }))
  await user.click(screen.getByRole('button', { name: '저장' }))
  await user.click(await screen.findByRole('button', { name: '아이' }))
  await screen.findByText('HOME')
  const [p] = await listProfiles()
  expect(p.avatar).toBe('🐻')
  expect((await getAppSettings()).lastProfileId).toBe(p.id)
})

it('deletes a profile after confirmation in edit mode', async () => {
  const user = userEvent.setup()
  await createProfile('아빠', '🐻')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderPicker()
  expect(screen.queryByRole('button', { name: '아빠 지우기' })).toBeNull()
  await user.click(await screen.findByRole('button', { name: /편집/ }))
  await user.click(screen.getByRole('button', { name: '아빠 지우기' }))
  expect(confirm).toHaveBeenCalledWith('"아빠" 프로필과 기록을 지울까요?')
  await vi.waitFor(async () => expect(await listProfiles()).toHaveLength(0))
  confirm.mockRestore()
})

it('edit mode does not select', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderPicker()
  await user.click(await screen.findByRole('button', { name: /편집/ }))
  await user.click(screen.getByRole('button', { name: '아이' }))
  expect(screen.queryByText('HOME')).toBeNull()
  expect((await getAppSettings()).lastProfileId).toBeNull()
})

it('renames via edit', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderPicker()
  await user.click(await screen.findByRole('button', { name: /편집/ }))
  await user.click(screen.getByRole('button', { name: '아이 바꾸기' }))
  const name = screen.getByLabelText('이름')
  await user.clear(name)
  await user.type(name, '준호')
  await user.click(screen.getByRole('button', { name: '저장' }))
  await user.click(await screen.findByRole('button', { name: '완료' }))
  expect(await screen.findByRole('button', { name: '준호' })).toBeTruthy()
})

it('edit button hidden with no profiles', async () => {
  renderPicker()
  await screen.findByRole('button', { name: /추가/ })
  expect(screen.queryByRole('button', { name: /편집/ })).toBeNull()
})

it('opens in edit mode from ?edit=1', async () => {
  await createProfile('아빠', '🐻')
  renderPicker('/?edit=1')
  expect(await screen.findByRole('button', { name: '아빠 지우기' })).toBeTruthy()
})

it('a new profile starts with an animal nobody uses yet', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderPicker()
  await user.click(await screen.findByRole('button', { name: /추가/ }))
  const animals = screen.getByRole('radiogroup', { name: '동물' })
  expect(within(animals).getByRole('radio', { name: '🐻' }).getAttribute('aria-checked')).toBe('true')
})

it('editing does not pop the keyboard and a backdrop tap keeps unsaved changes', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderPicker()
  await user.click(await screen.findByRole('button', { name: /편집/ }))
  await user.click(screen.getByRole('button', { name: '아이 바꾸기' }))
  expect(document.activeElement).not.toBe(screen.getByLabelText('이름'))
  await user.click(within(screen.getByRole('radiogroup', { name: '동물' })).getByRole('radio', { name: '🦊' }))
  await user.click(screen.getByTestId('sheet-backdrop'))
  expect(screen.getByRole('button', { name: '저장' })).toBeTruthy()
})

it('a backdrop tap closes an untouched editor', async () => {
  const user = userEvent.setup()
  await createProfile('아이', '🐯')
  renderPicker()
  await user.click(await screen.findByRole('button', { name: /편집/ }))
  await user.click(screen.getByRole('button', { name: '아이 바꾸기' }))
  await user.click(screen.getByTestId('sheet-backdrop'))
  expect(screen.queryByRole('button', { name: '저장' })).toBeNull()
})
