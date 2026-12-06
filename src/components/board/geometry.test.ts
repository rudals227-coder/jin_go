import { boardGeometry, pointFromPixel } from './geometry'

describe('geometry', () => {
  it('computes cell and offset', () => {
    const g = boardGeometry(5, 520)
    expect(g.cell).toBeCloseTo(100)
    expect(g.offset).toBeCloseTo(60)
  })
  it('maps pixels to nearest intersection', () => {
    expect(pointFromPixel(60, 60, 5, 520)).toEqual({ x: 0, y: 0 })
    expect(pointFromPixel(160, 260, 5, 520)).toEqual({ x: 1, y: 2 })
    expect(pointFromPixel(15, 15, 5, 520)).toEqual({ x: 0, y: 0 })
    expect(pointFromPixel(105, 60, 5, 520)).toEqual({ x: 0, y: 0 })
  })
  it('ignores taps beyond half a cell outside the board', () => {
    expect(pointFromPixel(5, 5, 5, 520)).toBeNull()
    expect(pointFromPixel(515, 260, 5, 520)).toBeNull()
  })
})
