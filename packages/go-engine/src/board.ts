import { parsePoint } from './coords';
import type { Cell, Color, GameState, Group, Point } from './types';

export function createGame(opts: { size: number; black?: string[]; white?: string[]; toPlay?: Color }): GameState {
  const { size } = opts;
  const board: Cell[][] = Array.from({ length: size }, () => Array<Cell>(size).fill(0));
  const place = (labels: string[] | undefined, color: Color) => {
    for (const label of labels ?? []) {
      const p = parsePoint(label, size);
      board[p.y][p.x] = color;
    }
  };
  place(opts.black, 1);
  place(opts.white, 2);
  return {
    size,
    board,
    toPlay: opts.toPlay ?? 1,
    captures: { 1: 0, 2: 0 },
    prevBoardKey: null,
    lastMove: null,
    consecutivePasses: 0,
  };
}

export function boardKey(board: Cell[][]): string {
  return board.map(row => row.join('')).join('/');
}

const DIRS: Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export function getGroup(board: Cell[][], p: Point): Group | null {
  const size = board.length;
  const color = board[p.y]?.[p.x];
  if (!color) return null;
  const seen = new Set<number>([p.y * size + p.x]);
  const libSeen = new Set<number>();
  const stones: Point[] = [];
  const liberties: Point[] = [];
  const queue: Point[] = [p];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    stones.push(cur);
    for (const d of DIRS) {
      const n = { x: cur.x + d.x, y: cur.y + d.y };
      if (n.x < 0 || n.x >= size || n.y < 0 || n.y >= size) continue;
      const key = n.y * size + n.x;
      const cell = board[n.y][n.x];
      if (cell === 0) {
        if (!libSeen.has(key)) {
          libSeen.add(key);
          liberties.push(n);
        }
      } else if (cell === color && !seen.has(key)) {
        seen.add(key);
        queue.push(n);
      }
    }
  }
  return { color, stones, liberties };
}

export function getAllGroups(board: Cell[][]): Group[] {
  const size = board.length;
  const visited = new Set<number>();
  const groups: Group[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (visited.has(y * size + x)) continue;
      const g = getGroup(board, { x, y });
      if (!g) continue;
      for (const s of g.stones) visited.add(s.y * size + s.x);
      groups.push(g);
    }
  }
  return groups;
}
