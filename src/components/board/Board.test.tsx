import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import type { Cell } from '@engine'
import { Board, type BoardProps } from './Board'
import { boardGeometry } from './geometry'

const empty = (n: number): Cell[][] => Array.from({ length: n }, () => Array<Cell>(n).fill(0))

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) { this.cb = cb }
    observe(el: Element) {
      this.cb([{ target: el, contentRect: { width: 520 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver)
    }
    disconnect() {}
    unobserve() {}
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    { left: 10, top: 20, width: 520, height: 520, right: 530, bottom: 540, x: 10, y: 20, toJSON() {} } as DOMRect,
  )
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

function setup(over: Partial<BoardProps> = {}) {
  const board = empty(5)
  board[2][2] = 1
  const props: BoardProps = {
    size: 5, board, toPlay: 2, doubleTap: false, onPlay: vi.fn(), onStoneTap: vi.fn(), ...over,
  }
  render(<Board {...props} />)
  return { props, svg: screen.getByTestId('board') }
}
const tap = (svg: Element, x: number, y: number) => {
  fireEvent.pointerDown(svg, { clientX: x + 10, clientY: y + 20, pointerId: 1 })
  fireEvent.pointerUp(svg, { clientX: x + 10, clientY: y + 20, pointerId: 1 })
}

describe('Board', () => {
  it('draws at the container width on the very first render', () => {
    // Real ResizeObserver reports later than the first paint, so the board must not wait for it.
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} })
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(
      { left: 0, top: 0, width: 390, height: 390, right: 390, bottom: 390, x: 0, y: 0, toJSON() {} } as DOMRect,
    )
    const { svg } = setup()
    expect(svg.getAttribute('width')).toBe('390')
  })

  it('calls onPlay for an empty point and onStoneTap for a stone', () => {
    const { props, svg } = setup()
    tap(svg, 260, 260)
    expect(props.onStoneTap).toHaveBeenCalledWith({ x: 2, y: 2 })
    expect(props.onPlay).not.toHaveBeenCalled()
    tap(svg, 60, 60)
    expect(props.onPlay).toHaveBeenCalledWith({ x: 0, y: 0 })
  })
  it('renders stones by test id', () => {
    setup()
    expect(screen.getAllByTestId('stone-b')).toHaveLength(1)
    expect(screen.queryAllByTestId('stone-w')).toHaveLength(0)
  })
  it('renders an X at illegalAt and a ring per atari group', () => {
    setup({ illegalAt: { x: 1, y: 1 }, atariGroups: [[{ x: 2, y: 2 }], [{ x: 0, y: 0 }]], libertyPoints: [{ x: 3, y: 2 }] })
    expect(screen.getAllByTestId('atari-ring')).toHaveLength(2)
    expect(screen.getByTestId('illegal-x')).toBeTruthy()
    expect(screen.getAllByTestId('liberty-dot')).toHaveLength(1)
  })
  it('ignores input when disabled', () => {
    const { props, svg } = setup({ disabled: true })
    tap(svg, 60, 60)
    expect(props.onPlay).not.toHaveBeenCalled()
  })
  it('keeps a ghost stone at the pending point in double tap mode', () => {
    const { props, svg } = setup({ doubleTap: true })
    tap(svg, 60, 60)
    expect(props.onPlay).not.toHaveBeenCalled()
    expect(screen.getByTestId('ghost-stone')).toBeTruthy()
    tap(svg, 60, 60)
    expect(props.onPlay).toHaveBeenCalledWith({ x: 0, y: 0 })
  })
  it('a second finger landing mid-tap cancels the tap and places nothing', () => {
    const { props, svg } = setup()
    const at = (x: number, y: number, id: number) => ({ clientX: x + 10, clientY: y + 20, pointerId: id })
    fireEvent.pointerDown(svg, at(60, 60, 1))
    fireEvent.pointerDown(svg, at(400, 400, 2))
    fireEvent.pointerUp(svg, at(400, 400, 2))
    fireEvent.pointerUp(svg, at(60, 60, 1))
    expect(props.onPlay).not.toHaveBeenCalled()
  })
  it('a second finger cannot confirm a pending double-tap stone', () => {
    const { props, svg } = setup({ doubleTap: true })
    const at = (id: number) => ({ clientX: 70, clientY: 80, pointerId: id })
    tap(svg, 60, 60)
    fireEvent.pointerDown(svg, at(1))
    fireEvent.pointerDown(svg, at(2))
    fireEvent.pointerUp(svg, at(2))
    fireEvent.pointerUp(svg, at(1))
    expect(props.onPlay).not.toHaveBeenCalled()
  })
  it('accepts the next tap after a multi-finger touch ends', () => {
    const { props, svg } = setup()
    fireEvent.pointerDown(svg, { clientX: 70, clientY: 80, pointerId: 1 })
    fireEvent.pointerDown(svg, { clientX: 410, clientY: 420, pointerId: 2 })
    fireEvent.pointerUp(svg, { clientX: 70, clientY: 80, pointerId: 1 })
    fireEvent.pointerUp(svg, { clientX: 410, clientY: 420, pointerId: 2 })
    fireEvent.pointerDown(svg, { clientX: 70, clientY: 80, pointerId: 3 })
    fireEvent.pointerUp(svg, { clientX: 70, clientY: 80, pointerId: 3 })
    expect(props.onPlay).toHaveBeenCalledTimes(1)
    expect(props.onPlay).toHaveBeenCalledWith({ x: 0, y: 0 })
  })
})

it('draws the five star points of a 13-line board', () => {
  const { svg } = setup({ size: 13, board: empty(13) })
  const { cell, offset } = boardGeometry(13, 520)
  const at = Array.from(svg.querySelectorAll('circle'), c =>
    [c.getAttribute('cx'), c.getAttribute('cy')].map(v => Math.round((Number(v) - offset) / cell)))
  expect(at).toEqual([[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]])
})

it.each([[90, 'landscape-secondary'], [270, 'landscape-primary']])('a tap lands on the point under the finger when turned %i degrees', (turn, type) => {
  vi.stubGlobal('navigator', { userAgent: 'Macintosh', maxTouchPoints: 5 })
  vi.stubGlobal('screen', { orientation: { type } })
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1080)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(810)
  const { props, svg } = setup()
  const { cell, offset } = boardGeometry(5, 520)
  // Where the point (3, 0) is seen once the board is turned clockwise about its centre.
  const dx = offset + 3 * cell - 260
  const dy = offset - 260
  const rad = turn * Math.PI / 180
  tap(svg, 260 + dx * Math.cos(rad) - dy * Math.sin(rad), 260 + dx * Math.sin(rad) + dy * Math.cos(rad))
  expect(props.onPlay).toHaveBeenCalledWith({ x: 3, y: 0 })
})
