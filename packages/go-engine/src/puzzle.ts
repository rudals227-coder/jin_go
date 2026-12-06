import { createGame, getGroup } from './board';
import { parsePoint, pointToLabel } from './coords';
import { pass, playMove, type IllegalReason } from './rules';
import { opponent, type Color, type GameState, type Point } from './types';

export type PuzzleColor = 'black' | 'white';

export interface PuzzleBase {
  id: string;
  size: 5 | 7;
  toPlay: PuzzleColor;
  setup: { black: string[]; white: string[] };
  mission: string;
  hint: { focus: string[] };
}

export type Goal =
  | { kind: 'capture'; stones: string[] }
  | { kind: 'escape'; stones: string[]; minLiberties: number }
  | { kind: 'connect'; stones: string[] }
  | { kind: 'cut'; stones: string[] };

export interface GoalPuzzle extends PuzzleBase {
  type: 'goal';
  goal: Goal;
  answers: string[];
  success: string;
  refutations?: Record<string, { moves: string[]; say: string }>;
}

export interface ChoicePuzzle extends PuzzleBase {
  type: 'choice';
  options: string[];
  answer: number;
  verify?: { kind: 'liberties'; stone: string };
}

export type Puzzle = GoalPuzzle | ChoicePuzzle;

export type MoveJudgement =
  | { kind: 'illegal'; reason: IllegalReason }
  | { kind: 'correct'; state: GameState }
  | { kind: 'wrong'; state: GameState };

const colorOf = (c: PuzzleColor): Color => (c === 'black' ? 1 : 2);

export function puzzleStart(p: Puzzle): GameState {
  return createGame({ size: p.size, black: p.setup.black, white: p.setup.white, toPlay: colorOf(p.toPlay) });
}

const at = (s: GameState, q: Point) => s.board[q.y][q.x];

function emptyPoints(s: GameState): Point[] {
  const out: Point[] = [];
  for (let y = 0; y < s.size; y++) for (let x = 0; x < s.size; x++) if (s.board[y][x] === 0) out.push({ x, y });
  return out;
}

/** Every position reachable by one move of the side to play, passing included. */
function nextStates(s: GameState): { move: Point | null; state: GameState }[] {
  const out: { move: Point | null; state: GameState }[] = [{ move: null, state: pass(s) }];
  for (const q of emptyPoints(s)) {
    const r = playMove(s, q);
    if (r.ok) out.push({ move: q, state: r.state });
  }
  return out;
}

/** True if every listed stone is on the board and they form one group. */
function oneGroup(s: GameState, pts: Point[]): boolean {
  const g = getGroup(s.board, pts[0]);
  if (!g) return false;
  return pts.every(q => at(s, q) === g.color && g.stones.some(t => t.x === q.x && t.y === q.y));
}

/**
 * The listed stones (the defender's) cannot be separated by one attacker move: they already form
 * one group, or after any attacker move the defender can join them into one group or capture the
 * stone just played (a hanging connection). `state.toPlay` is the attacker.
 */
export function isConnected(state: GameState, stones: string[]): boolean {
  const pts = stones.map(l => parsePoint(l, state.size));
  if (oneGroup(state, pts)) return true;
  return nextStates(state).every(({ move: a, state: s1 }) =>
    nextStates(s1).some(({ move: d, state: s2 }) =>
      d !== null && (oneGroup(s2, pts) || (a !== null && at(s2, a) === 0))));
}

/**
 * The listed stones (the side to play) stay split after any one move of theirs, and the cutting
 * stone survives it. `state.toPlay` is the side that was cut.
 */
export function isCut(state: GameState, stones: string[], cutter: Point): boolean {
  const pts = stones.map(l => parsePoint(l, state.size));
  const mine = opponent(state.toPlay);
  return nextStates(state).every(({ state: s1 }) => !oneGroup(s1, pts) && at(s1, cutter) === mine);
}

export function libertyCount(state: GameState, label: string): number {
  return getGroup(state.board, parsePoint(label, state.size))?.liberties.length ?? 0;
}

function reached(p: GoalPuzzle, before: GameState, after: GameState, move: Point): boolean {
  const g = p.goal;
  const pts = g.stones.map(l => parsePoint(l, p.size));
  switch (g.kind) {
    case 'capture':
      return pts.some(q => at(before, q) !== 0 && at(after, q) === 0);
    case 'escape': {
      const grp = getGroup(after.board, pts[0]);
      return !!grp && grp.color === before.toPlay && grp.liberties.length >= g.minLiberties;
    }
    case 'connect':
      return isConnected(after, g.stones);
    case 'cut':
      return isCut(after, g.stones, move);
  }
}

export function judgeMove(p: GoalPuzzle, label: string): MoveJudgement {
  const start = puzzleStart(p);
  const move = parsePoint(label, p.size);
  const r = playMove(start, move);
  if (!r.ok) return { kind: 'illegal', reason: r.reason };
  return { kind: reached(p, start, r.state, move) ? 'correct' : 'wrong', state: r.state };
}

/** Every point where the side to play reaches the goal, as sorted labels. */
export function correctPoints(p: GoalPuzzle): string[] {
  const start = puzzleStart(p);
  return emptyPoints(start)
    .map(q => pointToLabel(q, p.size))
    .filter(l => judgeMove(p, l).kind === 'correct')
    .sort();
}
