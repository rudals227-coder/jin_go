import type { Point } from '@engine'

export function boardGeometry(size: number, width: number): { cell: number; offset: number } {
  const cell = width / (size + 0.2)
  return { cell, offset: cell * 0.6 }
}

/** Undoes a clockwise turn (0, 90, 180, 270) of a square of this width about its centre. */
export function unturnPixel(px: number, py: number, width: number, turn: number): [number, number] {
  if (turn === 90) return [py, width - px]
  if (turn === 180) return [width - px, width - py]
  if (turn === 270) return [width - py, px]
  return [px, py]
}

export function pointFromPixel(px: number, py: number, size: number, width: number): Point | null {
  const { cell, offset } = boardGeometry(size, width)
  const x = Math.round((px - offset) / cell) + 0
  const y = Math.round((py - offset) / cell) + 0
  if (x < 0 || y < 0 || x >= size || y >= size) return null
  return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y }
}
