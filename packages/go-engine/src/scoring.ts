import type { Cell, Color, GameState, Point } from './types';

export interface SideScore { territory: number; captures: number; dead: number; komi: number; total: number }
export interface ScoreResult { black: SideScore; white: SideScore; winner: Color | 0; margin: number }

const DIRS: Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

function withoutDead(board: Cell[][], dead: Point[]): Cell[][] {
  const copy = board.map(row => [...row]);
  for (const p of dead) copy[p.y][p.x] = 0;
  return copy;
}

/** Owner of each empty point after removing dead stones; 0 for stones and neutral points. */
export function territoryMap(board: Cell[][], dead: Point[]): (Color | 0)[][] {
  const b = withoutDead(board, dead);
  const size = b.length;
  const result: (Color | 0)[][] = b.map(row => row.map(() => 0 as Color | 0));
  const seen = b.map(row => row.map(() => false));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (b[y][x] !== 0 || seen[y][x]) continue;
      const region: Point[] = [{ x, y }];
      seen[y][x] = true;
      const touching = new Set<Color>();
      for (let i = 0; i < region.length; i++) {
        for (const d of DIRS) {
          const nx = region[i].x + d.x;
          const ny = region[i].y + d.y;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const c = b[ny][nx];
          if (c !== 0) touching.add(c);
          else if (!seen[ny][nx]) {
            seen[ny][nx] = true;
            region.push({ x: nx, y: ny });
          }
        }
      }
      if (touching.size === 1) {
        const owner = [...touching][0];
        for (const p of region) result[p.y][p.x] = owner;
      }
    }
  }
  return result;
}

export function scoreKorean(state: GameState, dead: Point[], komi: number): ScoreResult {
  const map = territoryMap(state.board, dead);
  let blackTerritory = 0;
  let whiteTerritory = 0;
  for (const row of map) for (const o of row) {
    if (o === 1) blackTerritory++;
    else if (o === 2) whiteTerritory++;
  }
  // Count distinct dead points by the color of stone actually there.
  const seen = new Set<string>();
  let deadWhite = 0;
  let deadBlack = 0;
  for (const p of dead) {
    const key = `${p.x},${p.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const c = state.board[p.y]?.[p.x];
    if (c === 2) deadWhite++;
    else if (c === 1) deadBlack++;
  }
  const black: SideScore = {
    territory: blackTerritory, captures: state.captures[1], dead: deadWhite, komi: 0,
    total: blackTerritory + state.captures[1] + deadWhite,
  };
  const white: SideScore = {
    territory: whiteTerritory, captures: state.captures[2], dead: deadBlack, komi,
    total: whiteTerritory + state.captures[2] + deadBlack + komi,
  };
  const diff = black.total - white.total;
  return { black, white, winner: diff > 0 ? 1 : diff < 0 ? 2 : 0, margin: Math.abs(diff) };
}
