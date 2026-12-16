import type { Profile } from './storage/db'
import { rankProfiles } from './records'

const p = (id: string, createdAt: number): Profile => ({ id, name: id, avatar: '🐯', createdAt })
const t = (wins: number, losses: number) => ({ wins, losses })

it('ranks by wins, then fewer losses, then creation order', () => {
  const r = rankProfiles([p('x', 1), p('y', 2), p('z', 3)], { x: t(5, 2), y: t(5, 1), z: t(1, 0) })
  expect(r.map(e => [e.profile.id, e.rank])).toEqual([['y', 1], ['x', 2], ['z', 3]])
})

it('ties share a rank and skip the next', () => {
  const r = rankProfiles([p('x', 2), p('y', 1), p('z', 3)], { x: t(3, 1), y: t(3, 1), z: t(0, 0) })
  expect(r.map(e => [e.profile.id, e.rank])).toEqual([['y', 1], ['x', 1], ['z', 3]])
})

it('profiles with no games show 0승 0패 at the bottom', () => {
  const r = rankProfiles([p('x', 1), p('y', 2)], { y: t(1, 0) })
  expect(r.map(e => [e.profile.id, e.tally])).toEqual([['y', t(1, 0)], ['x', t(0, 0)]])
})
