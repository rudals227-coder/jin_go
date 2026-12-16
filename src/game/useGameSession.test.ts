import { act, renderHook, waitFor } from '@testing-library/react';
import { parsePoint, replay } from '@engine';
import { db, type GameSetup } from '../lib/storage/db';
import { headToHead, loadCurrentGame } from '../lib/storage/repo';
import { useGameSession } from './useGameSession';

beforeEach(() => db.delete().then(() => db.open()));

const setup: GameSetup = {
  kind: 'capture', size: 5, blackProfileId: 'a', whiteProfileId: 'b',
  targets: { 1: 1, 2: 1 }, allowUndo: true, display: { atari: true, liberties: false, lastMove: true },
};
const pt = (label: string) => parsePoint(label, 5);

it('illegal move changes nothing', async () => {
  const { result } = renderHook(() => useGameSession(setup, ['a2', 'e5', 'b1']));
  const before = result.current.state;
  act(() => result.current.play(pt('a1')));
  expect(result.current.lastIllegal).toEqual({ point: pt('a1'), reason: 'suicide' });
  expect(result.current.moves).toEqual(['a2', 'e5', 'b1']);
  expect(result.current.state.toPlay).toBe(2);
  expect(result.current.state.captures).toEqual(before.captures);
  expect(await loadCurrentGame()).toBeUndefined();
});

it('saves each successful move and clears lastIllegal', async () => {
  const { result } = renderHook(() => useGameSession(setup, ['a2', 'e5', 'b1']));
  act(() => result.current.play(pt('a1')));
  act(() => result.current.play(pt('c3')));
  expect(result.current.lastIllegal).toBeNull();
  expect(result.current.moves).toEqual(['a2', 'e5', 'b1', 'c3']);
  await waitFor(async () => expect((await loadCurrentGame())?.moves).toEqual(['a2', 'e5', 'b1', 'c3']));
});

it('declares capture winner and locks', async () => {
  const { result } = renderHook(() => useGameSession(setup));
  act(() => result.current.play(pt('b1')));
  act(() => result.current.play(pt('a1')));
  act(() => result.current.play(pt('a2')));
  expect(result.current.winner).toBe(1);
  expect(result.current.endReason).toBe('capture');
  expect(result.current.lastCaptured).toEqual([pt('a1')]);

  act(() => result.current.play(pt('c3')));
  act(() => result.current.undo());
  expect(result.current.moves).toEqual(['b1', 'a1', 'a2']);

  await waitFor(async () => expect(await headToHead('a', 'b')).toEqual({ aWins: 1, bWins: 0 }));
  expect(await loadCurrentGame()).toBeUndefined();
});

it('resign gives the win to the other side and records it', async () => {
  const { result } = renderHook(() => useGameSession(setup, ['c3']));
  act(() => result.current.resign(2));
  expect(result.current.winner).toBe(1);
  expect(result.current.endReason).toBe('resign');
  act(() => result.current.play(pt('d4')));
  await waitFor(async () => expect(await db.games.count()).toBe(1));
  await waitFor(async () => expect(await headToHead('a', 'b')).toEqual({ aWins: 1, bWins: 0 }));
  expect(await loadCurrentGame()).toBeUndefined();
});

it('undo restores captured stones', async () => {
  const { result } = renderHook(() => useGameSession({ ...setup, targets: { 1: 2, 2: 2 } }));
  act(() => result.current.play(pt('b1')));
  act(() => result.current.play(pt('a1')));
  act(() => result.current.play(pt('a2')));
  expect(result.current.winner).toBeNull();
  expect(result.current.state.captures[1]).toBe(1);

  act(() => result.current.undo());
  const a1 = pt('a1');
  expect(result.current.state.board[a1.y][a1.x]).toBe(2);
  expect(result.current.state.captures[1]).toBe(0);
  expect(result.current.state.toPlay).toBe(1);
  expect(result.current.moves).toEqual(['b1', 'a1']);
  expect(result.current.lastCaptured).toEqual([]);
  await waitFor(async () => expect((await loadCurrentGame())?.moves).toEqual(['b1', 'a1']));
});

it('undo is ignored when allowUndo is false', () => {
  const { result } = renderHook(() => useGameSession({ ...setup, allowUndo: false }, ['c3', 'c2']));
  act(() => result.current.undo());
  expect(result.current.moves).toHaveLength(2);
});

it('undo with no moves is ignored', () => {
  const { result } = renderHook(() => useGameSession(setup));
  act(() => result.current.undo());
  expect(result.current.moves).toEqual([]);
  expect(result.current.state.toPlay).toBe(1);
});

it('restores from saved moves', () => {
  const { result } = renderHook(() => useGameSession(setup, ['c3', 'c2', 'b2']));
  const expected = replay(5, ['c3', 'c2', 'b2']);
  expect(result.current.state.board).toEqual(expected.board);
  expect(result.current.state.toPlay).toBe(2);
  expect(result.current.state.captures).toEqual(expected.captures);
  act(() => result.current.undo());
  expect(result.current.moves).toHaveLength(2);
});

it('fills atariGroups only when display.atari is on', () => {
  const on = renderHook(() => useGameSession(setup, ['b1', 'a1']));
  expect(on.result.current.atariGroups).toEqual([[pt('a1')]]);
  const off = renderHook(() =>
    useGameSession({ ...setup, display: { ...setup.display, atari: false } }, ['b1', 'a1']));
  expect(off.result.current.atariGroups).toEqual([]);
});

it('whenSaved resolves only after the end-of-game writes', async () => {
  const { result } = renderHook(() => useGameSession(setup, ['b1', 'a1']))
  act(() => result.current.play(pt('a2')))
  await result.current.whenSaved()
  expect(await loadCurrentGame()).toBeUndefined()
  expect(await headToHead('a', 'b')).toEqual({ aWins: 1, bWins: 0 })
})
