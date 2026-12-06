import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { markTried } from '../lib/storage/repo'
import { ids, kid, renderAt, solve } from '../test/practiceRender'
import PuzzleGrid from './PuzzleGrid'

beforeEach(() => db.delete().then(() => db.open()))

const show = (path = '/practice/1') => renderAt(path, <Route path="/practice/:stage" element={<PuzzleGrid />} />)
const tile = (n: number) => screen.getByRole('button', { name: new RegExp(`^${n}번`) })

it('shows one tile per puzzle with solved, star and next marks', async () => {
  const p = await kid()
  await solve(p.id, ['s1-01', 's1-02'])
  await markTried(p.id, 's1-03')
  await solve(p.id, ['s1-03'])
  show()
  await screen.findByRole('button', { name: /^1번/ })
  const grid = screen.getByRole('list', { name: '문제 번호' })
  expect(within(grid).getAllByRole('button')).toHaveLength(15)
  expect(tile(1).textContent).toContain('★')
  expect(tile(3).textContent).toContain('✓')
  expect(tile(3).textContent).not.toContain('★')
  expect(tile(4).getAttribute('aria-current')).toBe('true')
  expect(tile(5).getAttribute('aria-current')).toBeNull()
})

it('continues from the next puzzle and opens any number', async () => {
  const p = await kid()
  await solve(p.id, ids(1, 1, 5))
  show()
  await userEvent.click(await screen.findByRole('button', { name: /이어서 풀기/ }))
  expect(screen.getByText('PUZZLE 1-6')).toBeTruthy()
})

it('opens a chosen number', async () => {
  await kid()
  show()
  await screen.findByRole('button', { name: /^1번/ })
  await userEvent.click(tile(9))
  expect(screen.getByText('PUZZLE 1-9')).toBeTruthy()
})

it('hides continue when the stage is finished', async () => {
  const p = await kid()
  await solve(p.id, ids(1, 1, 15))
  show()
  await screen.findByRole('button', { name: /^1번/ })
  expect(screen.queryByRole('button', { name: /이어서 풀기/ })).toBeNull()
})

it('switches between stages with radios', async () => {
  await kid()
  show()
  const stage2 = await screen.findByRole('radio', { name: '2단계' })
  expect(screen.getByRole('radio', { name: '1단계' }).getAttribute('aria-checked')).toBe('true')
  await userEvent.click(stage2)
  expect(screen.getByTestId('where').textContent).toBe('/practice/2')
})

it('shows 12 tiles for stage 2', async () => {
  await kid()
  show('/practice/2')
  await screen.findByRole('button', { name: /^1번/ })
  expect(within(screen.getByRole('list', { name: '문제 번호' })).getAllByRole('button')).toHaveLength(12)
})

for (const bad of ['/practice/9', '/practice/3', '/practice/x']) {
  it(`sends ${bad} back to the stage list`, async () => {
    await kid()
    show(bad)
    expect(await screen.findByText('PRACTICE')).toBeTruthy()
  })
}

it('goes to the profile picker without a profile', async () => {
  show()
  expect(await screen.findByText('PICKER')).toBeTruthy()
})
