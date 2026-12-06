export type Color = 1 | 2; // 1 흑, 2 백
export type Cell = 0 | Color;
export interface Point { x: number; y: number } // x: 왼→오, y: 위→아래

export interface GameState {
  size: number;
  board: Cell[][]; // board[y][x]
  toPlay: Color;
  captures: Record<Color, number>; // 그 색이 따낸 돌 수
  prevBoardKey: string | null; // 직전 수 이전의 판 키(단순 패 판정)
  lastMove: Point | 'pass' | null;
  consecutivePasses: number;
}

export interface Group { color: Color; stones: Point[]; liberties: Point[] }

export const opponent = (c: Color): Color => (c === 1 ? 2 : 1);
