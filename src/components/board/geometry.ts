import type { Point } from '@engine'

export function boardGeometry(size: number, width: number): { cell: number; offset: number } {
  const cell = width / (size + 0.2)
  return { cell, offset: cell * 0.6 }
}

export function pointFromPixel(px: number, py: number, size: number, width: number): Point | null {
  const { cell, offset } = boardGeometry(size, width)
  const x = Math.round((px - offset) / cell) + 0
  const y = Math.round((py - offset) / cell) + 0
  if (x < 0 || y < 0 || x >= size || y >= size) return null
  return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y }
}
