import { createGame, parsePoint, pointToLabel, playMove, pass, replay, illegalReason } from '@engine';
import type { GameState, Point } from '@engine';

const L = (s: GameState, pts: Point[]) => pts.map(p => pointToLabel(p, s.size)).sort();

describe('rules', () => {
  it('captures a stone with no liberties left', () => {
    const g = createGame({ size: 5, black: ['a2'], white: ['a1'] });
    const r = playMove(g, parsePoint('b1', 5));
    if (!r.ok) throw new Error(r.reason);
    expect(L(r.state, r.captured)).toEqual(['a1']);
    expect(r.state.captures[1]).toBe(1);
    expect(r.state.board[4][0]).toBe(0);
    expect(r.state.toPlay).toBe(2);
  });
  it('rejects suicide', () => {
    const g = createGame({ size: 5, white: ['a2', 'b1'] });
    expect(playMove(g, parsePoint('a1', 5))).toEqual({ ok: false, reason: 'suicide' });
  });
  it('allows a move with no liberties when it captures', () => {
    const g = createGame({ size: 5, black: ['a3', 'b2', 'c1'], white: ['a2', 'b1'] });
    const r = playMove(g, parsePoint('a1', 5));
    if (!r.ok) throw new Error(r.reason);
    expect(L(r.state, r.captured)).toEqual(['a2', 'b1']);
  });
  it('rejects occupied points', () => {
    const g = createGame({ size: 5, black: ['c3'] });
    expect(playMove(g, parsePoint('c3', 5))).toEqual({ ok: false, reason: 'occupied' });
  });
  it('rejects out-of-bounds points', () => {
    const g = createGame({ size: 5 });
    expect(playMove(g, { x: 5, y: 0 })).toEqual({ ok: false, reason: 'out-of-bounds' });
    expect(playMove(g, { x: 0, y: -1 })).toEqual({ ok: false, reason: 'out-of-bounds' });
  });
  it('forbids immediate ko recapture but allows it after a move elsewhere', () => {
    const g = createGame({ size: 5, black: ['b3', 'a2', 'b1'], white: ['c3', 'b2', 'd2', 'c1'] });
    const r1 = playMove(g, parsePoint('c2', 5)); if (!r1.ok) throw 0;
    expect(L(r1.state, r1.captured)).toEqual(['b2']);
    expect(playMove(r1.state, parsePoint('b2', 5))).toEqual({ ok: false, reason: 'ko' });
    expect(illegalReason(r1.state, parsePoint('b2', 5))).toBe('ko');
    const r2 = playMove(r1.state, parsePoint('e5', 5)); if (!r2.ok) throw 0;
    const r3 = playMove(r2.state, parsePoint('a5', 5)); if (!r3.ok) throw 0;
    const r4 = playMove(r3.state, parsePoint('b2', 5));
    expect(r4.ok).toBe(true);
  });
  it('does not mutate the input state', () => {
    const g = createGame({ size: 5 });
    playMove(g, parsePoint('c3', 5));
    expect(g.board[2][2]).toBe(0);
  });
  it('illegalReason returns null for a legal move', () => {
    expect(illegalReason(createGame({ size: 5 }), parsePoint('c3', 5))).toBeNull();
  });
  it('pass flips toPlay and records state', () => {
    const g = createGame({ size: 5, black: ['c3'] });
    const s = pass(g);
    expect(s.toPlay).toBe(2);
    expect(s.consecutivePasses).toBe(1);
    expect(s.lastMove).toBe('pass');
    expect(pass(s).consecutivePasses).toBe(2);
    expect(g.consecutivePasses).toBe(0);
  });
  it('replays a move list including passes', () => {
    const s = replay(5, ['c3', 'pass', 'd3']);
    expect(s.board[2][2]).toBe(1);
    expect(s.board[2][3]).toBe(1);
    expect(s.toPlay).toBe(2);
  });
  it('replay throws on an illegal move', () => { expect(() => replay(5, ['c3', 'c3'])).toThrow(); });
});
