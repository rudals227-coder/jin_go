import type { GameSetup } from '../lib/storage/db'
import {
  defaultTarget, defaultTargets, fillEmpty, initialPicks, isHandicap, stepTarget, swapPicks, tapPlayer,
  type BoardSize, type Picks,
} from './setupRules'

const empty = (size: BoardSize = 5): Picks => ({ black: null, white: null, targets: defaultTargets(size) })
const pair = (targets = { 1: 1, 2: 1 }): Picks => ({ black: 'a', white: 'b', targets })
const last = (patch: Partial<GameSetup>): GameSetup => ({
  kind: 'capture', size: 5, blackProfileId: 'a', whiteProfileId: 'b', targets: { 1: 1, 2: 1 },
  allowUndo: true, display: { atari: true, liberties: false, lastMove: true }, ...patch,
})

it('defaults per board', () => {
  expect(defaultTarget(5)).toBe(1)
  expect(defaultTarget(7)).toBe(2)
  expect(defaultTarget(9)).toBe(3)
  expect(defaultTarget(13)).toBe(5)
})

it('isHandicap is true when either target differs from the board default', () => {
  expect(isHandicap(7, { 1: 2, 2: 2 })).toBe(false)
  expect(isHandicap(7, { 1: 1, 2: 2 })).toBe(true)
})

it('first tap is black, second is white', () => {
  expect(tapPlayer(tapPlayer(empty(), 'a', 5), 'b', 5)).toMatchObject({ black: 'a', white: 'b' })
})

it('tapping a picked player un-picks only them', () => {
  const p = tapPlayer(pair(), 'a', 5)
  expect(p).toMatchObject({ black: null, white: 'b' })
  expect(tapPlayer(p, 'c', 5)).toMatchObject({ black: 'c', white: 'b' })
})

it('a third player replaces white', () => {
  expect(tapPlayer(pair(), 'c', 5)).toMatchObject({ black: 'a', white: 'c' })
})

it('new or re-picked seat starts at the board default', () => {
  expect(tapPlayer(pair({ 1: 1, 2: 8 }), 'c', 5).targets).toEqual({ 1: 1, 2: 1 })
  const again = tapPlayer(tapPlayer(pair({ 1: 4, 2: 8 }), 'a', 5), 'a', 5)
  expect(again).toEqual({ black: 'a', white: 'b', targets: { 1: 1, 2: 8 } })
})

it('swap moves targets with the people', () => {
  expect(swapPicks(pair({ 1: 1, 2: 8 }))).toEqual({ black: 'b', white: 'a', targets: { 1: 8, 2: 1 } })
})

it('fillEmpty fills black first, then white, never replaces', () => {
  expect(fillEmpty(empty(), 'n', 5).black).toBe('n')
  expect(fillEmpty({ ...empty(), black: 'a' }, 'n', 5).white).toBe('n')
  expect(fillEmpty(pair(), 'n', 5)).toEqual(pair())
})

it('stepTarget stays within 1..10', () => {
  expect(stepTarget(pair({ 1: 1, 2: 1 }), 1, -1).targets[1]).toBe(1)
  expect(stepTarget(pair({ 1: 10, 2: 1 }), 1, 1).targets[1]).toBe(10)
  expect(stepTarget(pair({ 1: 1, 2: 3 }), 2, 1).targets[2]).toBe(4)
})

it('initialPicks keeps the last two players', () => {
  expect(initialPicks(last({ size: 9, targets: { 1: 1, 2: 5 } }), ['a', 'b', 'c']))
    .toEqual({ size: 9, picks: { black: 'a', white: 'b', targets: { 1: 1, 2: 5 } } })
})

it('initialPicks picks nobody when a player is gone, the game was solo, or there is no last setup', () => {
  expect(initialPicks(last({}), ['a']).picks).toMatchObject({ black: null, white: null })
  expect(initialPicks(last({ whiteProfileId: 'a' }), ['a', 'b']).picks).toMatchObject({ black: null, white: null })
  expect(initialPicks(null, ['a', 'b'])).toEqual({ size: 5, picks: { black: null, white: null, targets: { 1: 1, 2: 1 } } })
})

it('initialPicks clamps old targets', () => {
  expect(initialPicks(last({ size: 7, targets: { 1: 0, 2: 11 } }), ['a', 'b']).picks.targets).toEqual({ 1: 2, 2: 2 })
})
