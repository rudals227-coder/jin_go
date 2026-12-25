import type { Point } from './types';

const COLUMNS = 'abcdefghijklm';

function assertSize(size: number): void {
  if (!Number.isInteger(size) || size < 1 || size > COLUMNS.length) {
    throw new Error(`Unsupported board size: ${size}`);
  }
}

export function parsePoint(label: string, size: number): Point {
  assertSize(size);
  const m = /^([a-z])(\d+)$/.exec(label);
  if (!m) throw new Error(`Invalid point label: ${label}`);
  const x = COLUMNS.indexOf(m[1]);
  const row = Number(m[2]);
  if (x < 0 || x >= size || row < 1 || row > size) {
    throw new Error(`Point out of range: ${label}`);
  }
  return { x, y: size - row };
}

export function pointToLabel(p: Point, size: number): string {
  assertSize(size);
  if (p.x < 0 || p.x >= size || p.y < 0 || p.y >= size) {
    throw new Error(`Point out of range: ${p.x},${p.y}`);
  }
  return `${COLUMNS[p.x]}${size - p.y}`;
}

export function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}
