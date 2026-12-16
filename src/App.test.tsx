import { render, screen } from '@testing-library/react'
import App from './App'
import { db } from './lib/storage/db'

beforeEach(() => db.delete().then(() => db.open()))

it.each(['#/', '#/?edit=1'])('opening %s shows home', async hash => {
  window.location.hash = hash
  render(<App />)
  expect(await screen.findByRole('button', { name: '대국하기' })).toBeTruthy()
})
