import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { createProfile, getAppSettings, listProfiles } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import ProfilePicker from './ProfilePicker'

beforeEach(() => db.delete().then(() => db.open()))

const renderPicker = () => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<ProfilePicker />} />
        <Route path="/home" element={<p>HOME</p>} />
      </Routes>
    </MemoryRouter>
  </ProfileProvider>,
)

it('hides add button at 5 profiles', async () => {
  for (let i = 0; i < 5; i++) await createProfile(`p${i}`, '🐯')
  renderPicker()
  await screen.findByText('p4')
  expect(screen.queryByText('+ 프로필 추가')).toBeNull()
})

it('creates a profile and selecting it goes home and remembers it', async () => {
  const user = userEvent.setup()
  renderPicker()
  await user.click(await screen.findByText('+ 프로필 추가'))
  await user.type(screen.getByLabelText('이름'), '아이')
  await user.click(screen.getByRole('button', { name: '만들기' }))
  await user.click(await screen.findByRole('button', { name: '아이' }))
  await screen.findByText('HOME')
  const [p] = await listProfiles()
  expect((await getAppSettings()).lastProfileId).toBe(p.id)
})

it('deletes a profile after confirmation', async () => {
  const user = userEvent.setup()
  await createProfile('아빠', '🐻')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderPicker()
  await user.click(await screen.findByRole('button', { name: '아빠 삭제' }))
  expect(confirm).toHaveBeenCalledWith('"아빠" 프로필과 기록을 지울까요?')
  await vi.waitFor(async () => expect(await listProfiles()).toHaveLength(0))
  confirm.mockRestore()
})
