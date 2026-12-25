import { useLayoutEffect, useRef, useState } from 'react'
import type { Cell, Color, Point } from '@engine'
import { boardGeometry, pointFromPixel, unturnPixel } from './geometry'
import {
  initialInteraction, onPointerCancel, onPointerMove, onPointerUp, type InteractionState,
} from './interaction'

export interface BoardProps {
  size: number; board: Cell[][]; toPlay: Color
  lastMove?: Point | null
  atariGroups?: Point[][]
  libertyPoints?: Point[]
  illegalAt?: Point | null
  doubleTap: boolean; disabled?: boolean
  /** Clockwise degrees the board is shown turned by its surroundings. */
  turn?: number
  onPlay(p: Point): void
  onStoneTap?(p: Point): void
}

const HOSHI: Record<number, Point[]> = {
  13: [{ x: 3, y: 3 }, { x: 9, y: 3 }, { x: 6, y: 6 }, { x: 3, y: 9 }, { x: 9, y: 9 }],
  9: [{ x: 2, y: 2 }, { x: 6, y: 2 }, { x: 4, y: 4 }, { x: 2, y: 6 }, { x: 6, y: 6 }],
  7: [{ x: 3, y: 3 }],
}

export function Board(props: BoardProps) {
  const { size, board, toPlay, lastMove, atariGroups = [], libertyPoints = [], illegalAt, doubleTap, disabled, turn = 0 } = props
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [width, setWidth] = useState(520)
  const [inter, setInter] = useState<InteractionState>(initialInteraction)

  // Measure before the first paint; a later ResizeObserver report would let an early tap land on a
  // board drawn at the wrong size.
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    // Seen from the page, a board turned a quarter has its width along the vertical.
    const now = turn % 180 ? rect.height : rect.width
    if (now) setWidth(now)
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w) setWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
    // Later size changes, turns included, come through the observer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { cell, offset } = boardGeometry(size, width)
  const px = (i: number) => offset + i * cell
  const r = cell * 0.46

  const pointOf = (e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect()
    const [x, y] = unturnPixel(e.clientX - rect.left, e.clientY - rect.top, width, turn)
    return pointFromPixel(x, y, size, width)
  }
  const isEmpty = (p: Point | null) => !!p && board[p.y][p.x] === 0

  // Only one finger plays. A second finger (palm, resting hand) aborts the gesture, and nothing is
  // placed until every finger has lifted.
  const fingers = useRef(new Set<number>())
  const active = useRef<number | null>(null)
  const aborted = useRef(false)
  const release = (id: number) => {
    fingers.current.delete(id)
    if (id === active.current) active.current = null
    if (fingers.current.size === 0) aborted.current = false
  }

  const handleDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return
    fingers.current.add(e.pointerId)
    if (fingers.current.size > 1 || aborted.current) {
      aborted.current = true
      active.current = null
      setInter((s) => ({ ...onPointerCancel(s), pending: null }))
      return
    }
    active.current = e.pointerId
    svgRef.current?.setPointerCapture?.(e.pointerId)
    setInter((s) => onPointerMove(s, pointOf(e)))
  }
  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled || e.pointerId !== active.current) return
    setInter((s) => onPointerMove(s, pointOf(e)))
  }
  const handleUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const isActive = e.pointerId === active.current
    release(e.pointerId)
    if (disabled || !isActive) return
    const p = pointOf(e)
    const stoneTapped = !!p && !isEmpty(p)
    // stone taps never go through the double-tap confirmation
    const { state, commit } = onPointerUp(inter, p, stoneTapped ? false : doubleTap)
    setInter(state)
    if (!commit) return
    if (isEmpty(commit)) props.onPlay(commit)
    else props.onStoneTap?.(commit)
  }
  const handleCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    release(e.pointerId)
    setInter((s) => onPointerCancel(s))
  }

  const ghost = isEmpty(inter.pending) ? inter.pending : isEmpty(inter.hover) ? inter.hover : null
  const ghostFill = toPlay === 1 ? '#111' : '#fff'

  const stones: React.ReactNode[] = []
  board.forEach((row, y) => row.forEach((c, x) => {
    if (c === 0) return
    stones.push(
      <circle key={`s${x}-${y}`} data-testid={c === 1 ? 'stone-b' : 'stone-w'}
        cx={px(x)} cy={px(y)} r={r} fill={c === 1 ? '#111' : '#fff'} stroke="#222" strokeWidth={1} />,
    )
  }))

  return (
    <div ref={wrapRef} className="board-wrap">
      <svg ref={svgRef} data-testid="board" className="board-svg" width={width} height={width}
        viewBox={`0 0 ${width} ${width}`}
        style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
        onPointerDown={handleDown} onPointerMove={handleMove} onPointerUp={handleUp}
        onPointerCancel={handleCancel}>
        <rect className="board-bg" width={width} height={width} />
        {Array.from({ length: size }, (_, i) => (
          <g key={i}>
            <line className="board-line" x1={px(0)} y1={px(i)} x2={px(size - 1)} y2={px(i)} />
            <line className="board-line" x1={px(i)} y1={px(0)} x2={px(i)} y2={px(size - 1)} />
          </g>
        ))}
        {(HOSHI[size] ?? []).map((p) => (
          <circle key={`h${p.x}-${p.y}`} cx={px(p.x)} cy={px(p.y)} r={cell * 0.09} fill="#4a3412" />
        ))}
        {stones}
        {lastMove && board[lastMove.y]?.[lastMove.x] ? (
          <circle data-testid="last-move" cx={px(lastMove.x)} cy={px(lastMove.y)} r={r * 0.4} fill="none"
            stroke={board[lastMove.y][lastMove.x] === 1 ? '#fff' : '#111'} strokeWidth={2} />
        ) : null}
        {atariGroups.flatMap((g, gi) => g.map((p) => (
          <circle key={`a${gi}-${p.x}-${p.y}`} data-testid="atari-ring" className="atari-ring"
            cx={px(p.x)} cy={px(p.y)} r={r} />
        )))}
        {libertyPoints.map((p) => (
          <circle key={`l${p.x}-${p.y}`} data-testid="liberty-dot" cx={px(p.x)} cy={px(p.y)} r={cell * 0.12}
            fill="#2563eb" opacity={0.85} />
        ))}
        {illegalAt ? (
          <path data-testid="illegal-x" stroke="#e11d1d" strokeWidth={4} strokeLinecap="round"
            d={`M${px(illegalAt.x) - r * 0.6} ${px(illegalAt.y) - r * 0.6}L${px(illegalAt.x) + r * 0.6} ${px(illegalAt.y) + r * 0.6}M${px(illegalAt.x) + r * 0.6} ${px(illegalAt.y) - r * 0.6}L${px(illegalAt.x) - r * 0.6} ${px(illegalAt.y) + r * 0.6}`} />
        ) : null}
        {ghost ? (
          <circle data-testid="ghost-stone" cx={px(ghost.x)} cy={px(ghost.y)} r={r} fill={ghostFill}
            opacity={0.5} stroke="#222" strokeWidth={1} pointerEvents="none" />
        ) : null}
      </svg>
    </div>
  )
}
