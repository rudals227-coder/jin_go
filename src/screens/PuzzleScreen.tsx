import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { getAllGroups, getGroup, parsePoint, pointToLabel, type Goal, type Point, type Puzzle } from '@engine'
import { Board } from '../components/board/Board'
import { getAppSettings, getProfileSettings } from '../lib/storage/repo'
import { resolveDisplay } from '../practice/display'
import { stageOf, type StageInfo } from '../practice/puzzles'
import { usePuzzleSession } from '../practice/usePuzzleSession'
import { useCurrentProfile } from '../state/ProfileContext'

const HINT_LINE: Record<Goal['kind'], string> = {
  capture: '여기에 두면 잡을 수 있어요',
  escape: '여기로 도망가요',
  connect: '여기를 이어요',
  cut: '여기를 끊어요',
}

interface Prefs { atari: boolean; liberties: boolean; sound: boolean; doubleTap: boolean }

export default function PuzzleScreen() {
  const { stage: sp, n: np } = useParams()
  const { profile, ready } = useCurrentProfile()
  const [prefs, setPrefs] = useState<{ id: string; stage: number; v: Prefs } | null>(null)
  const [round, setRound] = useState(0)
  const stage = stageOf(Number(sp))
  const n = Number(np)
  const puzzle = stage && Number.isInteger(n) ? stage.puzzles[n - 1] : undefined

  useEffect(() => {
    if (!profile || !stage) return
    let alive = true
    void Promise.all([getProfileSettings(profile.id), getAppSettings()]).then(([ps, app]) => {
      if (alive) setPrefs({ id: profile.id, stage: stage.stage, v: { ...resolveDisplay(ps, stage.stage), sound: app.sound, doubleTap: app.doubleTap } })
    })
    return () => { alive = false }
  }, [profile, stage])

  if (!stage || !puzzle || n < 1) return <Navigate to="/practice" replace />
  if (!ready) return null
  if (!profile) return <Navigate to="/" replace />
  if (!prefs || prefs.id !== profile.id || prefs.stage !== stage.stage) return null
  return (
    <PuzzleView key={`${puzzle.id}-${round}`} stage={stage} n={n} puzzle={puzzle} profileId={profile.id}
      prefs={prefs.v} onAgain={() => setRound(r => r + 1)} />
  )
}

function PuzzleView({ stage, n, puzzle: p, profileId, prefs, onAgain }: {
  stage: StageInfo; n: number; puzzle: Puzzle; profileId: string; prefs: Prefs; onAgain(): void
}) {
  const navigate = useNavigate()
  const s = usePuzzleSession(p, profileId, prefs.sound)
  // The toggles start from the profile's settings and change only this screen.
  const [atari, setAtari] = useState(prefs.atari)
  const [liberties, setLiberties] = useState(prefs.liberties)
  const [tapped, setTapped] = useState<Point | null>(null)

  const total = stage.puzzles.length
  const pt = (l: string) => parsePoint(l, p.size)
  const focus = p.hint.focus.map(pt)
  const isGoal = p.type === 'goal'
  // Hint marks belong to the question; during a replay or once solved they would sit on played stones.
  const showHints = s.phase === 'play'

  const atariGroups = isGoal && atari
    ? getAllGroups(s.state.board).filter(g => g.liberties.length === 1).map(g => g.stones) : []
  const libertyOf = (q: Point | null) => (q ? getGroup(s.state.board, q)?.liberties ?? [] : [])
  const libertyPoints = !isGoal ? (s.hintLevel >= 1 ? libertyOf(focus[0]) : [])
    : liberties ? libertyOf(tapped) : []

  const pill = s.illegal?.message ?? s.message
    ?? (isGoal && s.hintLevel === 2 && s.phase === 'play' ? HINT_LINE[p.goal.kind] : null)
  const hintLabel = s.hintLevel === 0 ? '💡 힌트' : `💡 힌트 ${s.hintLevel}/2`

  const last = n === total
  const nextStage = stageOf(stage.stage + 1)
  const toPlayBlack = p.toPlay === 'black'

  return (
    <main className="screen puzzle">
      <header className="game-top">
        <Link to="/practice" className="icon-btn" aria-label="연습 목록">←</Link>
        <span className="goal">{stage.stage}단계 · {n}/{total}</span>
        <Link to={`/practice/${stage.stage}`} className="icon-btn" aria-label="문제 번호">▦</Link>
      </header>
      <p className="mission">
        <span className={`stone-icon ${toPlayBlack ? 'b' : 'w'}`} aria-hidden />
        {p.mission}
      </p>
      {isGoal ? (
        <div className="pills">
          <button type="button" className="pill" aria-pressed={atari} onClick={() => setAtari(v => !v)}>단수 경고</button>
          <button type="button" className="pill" aria-pressed={liberties}
            onClick={() => { setLiberties(v => !v); setTapped(null) }}>활로 표시</button>
        </div>
      ) : null}
      <div className="board-area">
        {pill ? <p className="illegal-msg" role="status">{pill}</p> : null}
        <Board size={p.size} board={s.state.board} toPlay={s.state.toPlay}
          lastMove={s.numbers.length === 0 && s.state.lastMove && s.state.lastMove !== 'pass' ? s.state.lastMove : null}
          atariGroups={atariGroups} libertyPoints={libertyPoints} illegalAt={s.illegal?.point ?? null}
          doubleTap={prefs.doubleTap} disabled={!isGoal || s.phase !== 'play'}
          onPlay={q => s.play(pointToLabel(q, p.size))}
          onStoneTap={q => setTapped(t => (t && t.x === q.x && t.y === q.y ? null : q))}
          focusStones={showHints && (!isGoal || s.hintLevel >= 1) ? focus : []}
          hintAt={showHints && isGoal && s.hintLevel === 2 ? pt(p.answers[0]) : null}
          numbers={s.numbers} />
      </div>
      {!isGoal ? (
        <div className="choices">
          {p.options.map((o, i) => (
            <button key={o} type="button" aria-label={o}
              className={`choice${s.wrongChoice === i ? ' wrong' : ''}${s.hintLevel === 2 && i === p.answer ? ' hinted' : ''}`}
              onClick={() => s.choose(i)}>{o}</button>
          ))}
        </div>
      ) : null}
      <div className="actions">
        <button type="button" className={`act${s.hintLevel > 0 ? ' on' : ''}`} aria-label={hintLabel}
          onClick={s.hint}>{hintLabel}</button>
        {isGoal ? <button type="button" className="act" aria-label="↺ 처음부터" onClick={s.restart}>↺ 처음부터</button> : null}
      </div>
      {s.phase === 'solved' ? (
        <div className="sheet-backdrop solved" role="dialog" aria-label="정답">
          <div className="sheet">
            <h2>정답!{s.firstTryCorrect ? ' ★' : ''}</h2>
            <p>{isGoal ? p.success : `정답은 ${p.options[p.answer]}이에요`}</p>
            {last ? <p className="stage-end">{stage.stage}단계 끝!</p> : null}
            {!last ? (
              <button type="button" className="primary big" onClick={() => navigate(`/practice/${stage.stage}/${n + 1}`)}>다음 문제 →</button>
            ) : nextStage && nextStage.puzzles.length > 0 ? (
              <button type="button" className="primary big" onClick={() => navigate(`/practice/${nextStage.stage}/1`)}>{nextStage.stage}단계로 →</button>
            ) : (
              <button type="button" className="primary big" onClick={() => navigate('/practice')}>연습 목록으로</button>
            )}
            <button type="button" className="big" onClick={onAgain}>한 번 더 풀기</button>
          </div>
        </div>
      ) : null}
    </main>
  )
}
