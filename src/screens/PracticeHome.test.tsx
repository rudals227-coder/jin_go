import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { db } from '../lib/storage/db'
import { ids, kid, renderAt, solve } from '../test/practiceRender'
import PracticeHome from './PracticeHome'

beforeEach(() => db.delete().then(() => db.open()))

const show = () => renderAt('/practice', <Route path="/practice" element={<PracticeHome />} />)
const stageBtn = (n: number) => screen.findByRole('button', { name: new RegExp(`^${n}단계`) })

it('lists five stages and starts stage 1 from the first puzzle', async () => {
  await kid()
  show()
  await stageBtn(1)
  expect(screen.getAllByRole('button', { name: /단계/ })).toHaveLength(5)
  expect(screen.getByText('처음부터 · 0/15')).toBeTruthy()
  expect(screen.getByText('처음부터 · 0/12')).toBeTruthy()
  await userEvent.click(await stageBtn(1))
  expect(screen.getByText('PUZZLE 1-1')).toBeTruthy()
})

it('continues from the first unsolved puzzle', async () => {
  const p = await kid()
  await solve(p.id, ids(1, 1, 5))
  show()
  expect(await screen.findByText('6번부터 · 5/15')).toBeTruthy()
  await userEvent.click(await stageBtn(1))
  expect(screen.getByText('PUZZLE 1-6')).toBeTruthy()
})

it('opens the number grid when a stage is finished', async () => {
  const p = await kid()
  await solve(p.id, ids(1, 1, 15))
  show()
  expect(await screen.findByText('다 풀었어요 · 15/15')).toBeTruthy()
  await userEvent.click(await stageBtn(1))
  expect(screen.getByText('GRID 1')).toBeTruthy()
})

it('shows stages 3-5 as coming soon and not pressable', async () => {
  await kid()
  show()
  for (const n of [3, 4, 5]) expect((await stageBtn(n)).hasAttribute('disabled')).toBe(true)
  expect(screen.getAllByText('곧 나와요')).toHaveLength(3)
})

it('opens the grid of the stage solved most recently', async () => {
  const p = await kid()
  await solve(p.id, ['s1-01'])
  await new Promise(r => setTimeout(r, 5))
  await solve(p.id, ['s2-01'])
  show()
  await userEvent.click(await screen.findByRole('button', { name: /문제 번호 보기/ }))
  expect(screen.getByText('GRID 2')).toBeTruthy()
})

it('ignores a removed puzzle when picking the grid stage', async () => {
  const p = await kid()
  await solve(p.id, ['s2-01'])
  await new Promise(r => setTimeout(r, 5))
  await solve(p.id, ['s9-99'])
  show()
  await userEvent.click(await screen.findByRole('button', { name: /문제 번호 보기/ }))
  expect(screen.getByText('GRID 2')).toBeTruthy()
})

it('opens stage 1 grid when nothing is solved', async () => {
  await kid()
  show()
  await userEvent.click(await screen.findByRole('button', { name: /문제 번호 보기/ }))
  expect(screen.getByText('GRID 1')).toBeTruthy()
})

it('counts only the current profile', async () => {
  const p = await kid()
  await solve('someone-else', ids(1, 1, 3))
  await solve(p.id, ['s1-01'])
  show()
  expect(await screen.findByText('2번부터 · 1/15')).toBeTruthy()
})

it('goes to the profile picker without a profile', async () => {
  show()
  expect(await screen.findByText('PICKER')).toBeTruthy()
})

it('has a home button', async () => {
  await kid()
  show()
  await userEvent.click(await screen.findByRole('link', { name: '홈' }))
  expect(screen.getByText('HOME')).toBeTruthy()
})
