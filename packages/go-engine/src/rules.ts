import { boardKey, createGame, getGroup } from './board';
import { parsePoint } from './coords';
import { opponent } from './types';
import type { GameState, Point } from './types';

export type IllegalReason = 'occupied' | 'suicide' | 'ko' | 'out-of-bounds';
export type MoveResult =
  | { ok: true; state: GameState; captured: Point[] }
  | { ok: false; reason: IllegalReason };

const DIRS: Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export function playMove(state: GameState, p: Point): MoveResult {
  const { size } = state;
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 0 || p.x >= size || p.y < 0 || p.y >= size) {
    return { ok: false, reason: 'out-of-bounds' };
  }
  if (state.board[p.y][p.x] !== 0) return { ok: false, reason: 'occupied' };

  const me = state.toPlay;
  const foe = opponent(me);
  const board = state.board.map(row => row.slice());
  board[p.y][p.x] = me;

  const captured: Point[] = [];
  for (const d of DIRS) {
    const n = { x: p.x + d.x, y: p.y + d.y };
    if (n.x < 0 || n.x >= size || n.y < 0 || n.y >= size || board[n.y][n.x] !== foe) continue;
    const grp = getGroup(board, n)!;
    if (grp.liberties.length === 0) {
      for (const s of grp.stones) {
        board[s.y][s.x] = 0;
        captured.push(s);
      }
    }
  }

  if (getGroup(board, p)!.liberties.length === 0) return { ok: false, reason: 'suicide' };
  if (boardKey(board) === state.prevBoardKey) return { ok: false, reason: 'ko' };

  return {
    ok: true,
    captured,
    state: {
      size,
      board,
      toPlay: foe,
      captures: { ...state.captures, [me]: state.captures[me] + captured.length },
      prevBoardKey: boardKey(state.board),
      lastMove: p,
      consecutivePasses: 0,
    },
  };
}

export function pass(state: GameState): GameState {
  return {
    ...state,
    board: state.board.map(row => row.slice()),
    captures: { ...state.captures },
    toPlay: opponent(state.toPlay),
    prevBoardKey: boardKey(state.board),
    lastMove: 'pass',
    consecutivePasses: state.consecutivePasses + 1,
  };
}

export function illegalReason(state: GameState, p: Point): IllegalReason | null {
  const r = playMove(state, p);
  return r.ok ? null : r.reason;
}

export function replay(size: number, moves: string[]): GameState {
  let state = createGame({ size });
  for (const m of moves) {
    if (m === 'pass') {
      state = pass(state);
      continue;
    }
    const r = playMove(state, parsePoint(m, size));
    if (!r.ok) throw new Error(`illegal move ${m}: ${r.reason}`);
    state = r.state;
  }
  return state;
}
