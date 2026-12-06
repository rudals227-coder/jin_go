import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { judgeMove, parsePoint, playMove, puzzleStart, type GameState, type Point, type Puzzle } from '@engine'
import { Board } from '../components/board/Board'
import { STAGES } from '../practice/puzzles'
import { REPLAY_HOLD_MS, REPLAY_STEP_MS } from '../practice/timing'
import { useCurrentProfile } from '../state/ProfileContext'

/** Adult-only check of every puzzle: answers, refutations and their replays. Records nothing. */
export default function PuzzleReview() {
  const { profile, ready } = useCurrentProfile()
  const open = STAGES.filter(s => s.puzzles.length > 0)
  const [stageNo, setStageNo] = useState(open[0].stage)
  const [idx, setIdx] = useState(0)
  const stage = open.find(s => s.stage === stageNo) ?? open[0]
  const p = stage.puzzles[idx]

  if (!ready) return null
  if (!profile) return <Navigate to="/" replace />

  return (
    <main className="screen puzzle review">
      <header className="top">
        <Link to="/settings" className="icon-btn" aria-label="설정">←</Link>
        <h1>문제 확인</h1>
      </header>
      <div className="review-nav">
        <div className="pills" role="radiogroup" aria-label="단계">
          {open.map(s => (
            <button key={s.stage} type="button" role="radio" className="pill" aria-checked={s.stage === stage.stage}
              onClick={() => { setStageNo(s.stage); setIdx(0) }}>{s.stage}단계</button>
          ))}
        </div>
        <span className="count">{idx + 1} / {stage.puzzles.length}</span>
      </div>
      <ReviewCard key={p.id} p={p} />
      <div className="actions">
        <button type="button" className="act" disabled={idx === 0} onClick={() => setIdx(i => i - 1)}>← 이전</button>
        <button type="button" className="act" disabled={idx === stage.puzzles.length - 1} onClick={() => setIdx(i => i + 1)}>다음 →</button>
      </div>
    </main>
  )
}

function ReviewCard({ p }: { p: Puzzle }) {
  const start = useRef(puzzleStart(p)).current
  const [shown, setShown] = useState<{ state: GameState; numbers: { point: Point; n: number }[] } | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const pt = (l: string) => parsePoint(l, p.size)

  const replay = (wrong: string, moves: string[]) => {
    if (p.type !== 'goal') return
    timers.current.forEach(clearTimeout)
    timers.current = []
    const j = judgeMove(p, wrong)
    if (j.kind === 'illegal') return
    let s = j.state
    const numbers = [{ point: pt(wrong), n: 1 }]
    setShown({ state: s, numbers: [...numbers] })
    moves.forEach((m, i) => timers.current.push(window.setTimeout(() => {
      const r = playMove(s, pt(m))
      if (!r.ok) return
      s = r.state
      numbers.push({ point: pt(m), n: i + 2 })
      setShown({ state: s, numbers: [...numbers] })
    }, REPLAY_STEP_MS * (i + 1))))
    timers.current.push(window.setTimeout(() => setShown(null), REPLAY_STEP_MS * moves.length + REPLAY_HOLD_MS))
  }

  const marks = shown || p.type !== 'goal' ? [] : [
    ...p.answers.map(l => ({ point: pt(l), kind: 'ok' as const })),
    ...Object.keys(p.refutations ?? {}).map(l => ({ point: pt(l), kind: 'x' as const })),
  ]
  const board = shown?.state ?? start

  return (
    <>
      <p className="mission">
        <span className={`stone-icon ${p.toPlay === 'black' ? 'b' : 'w'}`} aria-hidden />
        {p.mission}
      </p>
      <Board size={p.size} board={board.board} toPlay={start.toPlay} doubleTap={false} disabled
        onPlay={() => {}} marks={marks} numbers={shown?.numbers ?? []}
        focusStones={p.type === 'choice' ? p.hint.focus.map(pt) : []} />
      <div className="review-key">
        <p className="hint">{p.id}</p>
        {p.type === 'goal' ? (
          <>
            <p><b className="ok">○ 정답 {p.answers.join(', ')}</b> — {p.success}</p>
            {Object.entries(p.refutations ?? {}).map(([wrong, r]) => (
              <p key={wrong}>
                <b className="x">× 오답 {wrong}</b> → {r.say}{' '}
                <button type="button" className="small" aria-label={`▶ 재생 ${wrong}`}
                  onClick={() => replay(wrong, r.moves)}>▶ 재생</button>
              </p>
            ))}
          </>
        ) : (
          <p>보기 {p.options.join(' · ')} — 정답 <b className="ok">{p.options[p.answer]}</b></p>
        )}
      </div>
    </>
  )
}
