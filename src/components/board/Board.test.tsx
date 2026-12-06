import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import type { Cell } from '@engine'
import { Board, type BoardProps } from './Board'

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

describe('Board practice overlays', () => {
  it('draws focus rings, the hint stone, marks and move numbers', () => {
    const b = empty(5)
    b[2][2] = 1
    b[3][3] = 2
    setup({
      board: b,
      focusStones: [{ x: 2, y: 2 }, { x: 3, y: 3 }],
      hintAt: { x: 1, y: 1 },
      marks: [{ point: { x: 0, y: 0 }, kind: 'ok' }, { point: { x: 4, y: 4 }, kind: 'x' }, { point: { x: 4, y: 0 }, kind: 'x' }],
      numbers: [{ point: { x: 2, y: 2 }, n: 1 }, { point: { x: 3, y: 3 }, n: 2 }],
    })
    expect(screen.getAllByTestId('focus-ring')).toHaveLength(2)
    expect(screen.getAllByTestId('hint-ghost')).toHaveLength(1)
    expect(screen.getAllByTestId('mark-ok')).toHaveLength(1)
    expect(screen.getAllByTestId('mark-x')).toHaveLength(2)
    expect(screen.getAllByTestId('move-number').map(n => n.textContent)).toEqual(['1', '2'])
  })
  it('draws none of them by default', () => {
    setup()
    for (const id of ['focus-ring', 'hint-ghost', 'mark-ok', 'mark-x', 'move-number']) {
      expect(screen.queryAllByTestId(id)).toHaveLength(0)
    }
  })
})
