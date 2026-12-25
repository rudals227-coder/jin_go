import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { db } from './lib/storage/db'

beforeEach(() => db.delete().then(() => db.open()))

it.each(['#/', '#/?edit=1'])('opening %s shows home', async hash => {
  window.location.hash = hash
  render(<App />)
  expect(await screen.findByRole('button', { name: '대국하기' })).toBeTruthy()
})

it('says so when the profiles cannot be read, and opens home on retry', async () => {
  const user = userEvent.setup()
  window.location.hash = '#/'
  const read = vi.spyOn(db.profiles, 'toArray').mockRejectedValue(new Error('blocked'))
  render(<App />)
  expect((await screen.findByRole('alert')).textContent).toContain('불러오지 못했어요')
  expect(screen.queryByRole('button', { name: '대국하기' })).toBeNull()
  read.mockRestore()
  await user.click(screen.getByRole('button', { name: '다시 시도' }))
  expect(await screen.findByRole('button', { name: '대국하기' })).toBeTruthy()
})
