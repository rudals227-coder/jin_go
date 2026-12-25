import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { db, type GameSetup } from '../lib/storage/db'
import { addGameRecord, createProfile } from '../lib/storage/repo'
import { ProfileProvider } from '../state/ProfileContext'
import Records from './Records'

beforeEach(() => db.delete().then(() => db.open()))

const renderRecords = () => render(
  <ProfileProvider>
    <MemoryRouter initialEntries={['/records']}>
      <Routes><Route path="/records" element={<Records />} /></Routes>
    </MemoryRouter>
  </ProfileProvider>,
)
const setupOf = (black: string, white: string): GameSetup => ({
  kind: 'capture', size: 5, blackProfileId: black, whiteProfileId: white, targets: { 1: 1, 2: 1 },
  allowUndo: false, display: { atari: true, liberties: false, lastMove: true },
})
const win = (winnerId: string, loserId: string) =>
  addGameRecord({ setup: setupOf(winnerId, loserId), moves: [], winner: 1, reason: 'capture', playedAt: 1 })

async function family() {
  const kid = await createProfile('아이', '🐯')
  const dad = await createProfile('아빠', '🐻')
  return { kid, dad }
}

it('shows the head-to-head table from the row player\'s side', async () => {
  const { kid, dad } = await family()
  await win(dad.id, kid.id); await win(dad.id, kid.id); await win(kid.id, dad.id)
  renderRecords()
  expect(await screen.findByText('왼쪽 사람이 위쪽 사람을 상대로')).toBeTruthy()
  const dadVsKid = screen.getByTestId(`cell-${dad.id}-${kid.id}`)
  expect(dadVsKid.textContent).toBe('2:1')
  expect(dadVsKid.querySelector('.win')?.textContent).toBe('2')
  expect(dadVsKid.querySelector('.loss')?.textContent).toBe('1')
  expect(screen.getByTestId(`cell-${kid.id}-${dad.id}`).textContent).toBe('1:2')
  expect(screen.getByTestId(`cell-${kid.id}-${kid.id}`).textContent).toBe('—')
  expect(screen.getByRole('list').textContent).toContain('2승 1패')
})

it('a tie has no colour', async () => {
  const { kid, dad } = await family()
  await win(dad.id, kid.id); await win(kid.id, dad.id)
  renderRecords()
  const cell = await screen.findByTestId(`cell-${dad.id}-${kid.id}`)
  expect(cell.textContent).toBe('1:1')
  expect(cell.querySelector('.win, .loss')).toBeNull()
})

it('empty state', async () => {
  await family()
  renderRecords()
  expect(await screen.findByText('아직 끝난 대국이 없어요')).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
})

it('games of deleted players alone show the empty state', async () => {
  await family()
  await win('gone-1', 'gone-2')
  renderRecords()
  expect(await screen.findByText('아직 끝난 대국이 없어요')).toBeTruthy()
})

it('says so when the records cannot be read', async () => {
  await family()
  const read = vi.spyOn(db.games, 'toArray').mockRejectedValue(new Error('blocked'))
  renderRecords()
  expect((await screen.findByRole('alert')).textContent).toBe('전적을 불러오지 못했어요')
  expect(screen.getByRole('link', { name: /홈/ })).toBeTruthy()
  read.mockRestore()
})
