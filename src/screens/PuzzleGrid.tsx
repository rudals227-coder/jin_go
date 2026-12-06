import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { STAGES, stageOf, stageProgress } from '../practice/puzzles'
import { solvedIds, useProgress } from '../practice/useProgress'
import { useCurrentProfile } from '../state/ProfileContext'

export default function PuzzleGrid() {
  const { stage: param } = useParams()
  const { profile, ready } = useCurrentProfile()
  const navigate = useNavigate()
  const progress = useProgress(profile?.id)
  const stage = stageOf(Number(param))

  if (!stage || stage.puzzles.length === 0) return <Navigate to="/practice" replace />
  if (!ready) return null
  if (!profile) return <Navigate to="/" replace />
  if (!progress) return null

  const pr = stageProgress(stage, solvedIds(progress))
  const open = STAGES.filter(s => s.puzzles.length > 0)

  return (
    <main className="screen practice">
      <header className="top">
        <Link to="/practice" className="icon-btn" aria-label="연습 목록">←</Link>
        <h1>{stage.stage}단계 · {stage.name}</h1>
      </header>
      <div className="pills" role="radiogroup" aria-label="단계">
        {open.map(s => (
          <button key={s.stage} type="button" role="radio" className="pill" aria-checked={s.stage === stage.stage}
            onClick={() => navigate(`/practice/${s.stage}`, { replace: true })}>{s.stage}단계</button>
        ))}
      </div>
      {pr.next !== null ? (
        <button type="button" className="primary big continue" onClick={() => navigate(`/practice/${stage.stage}/${pr.next}`)}>
          ▶ 이어서 풀기<small>{pr.next}번부터</small>
        </button>
      ) : null}
      <ul className="puzzle-grid" aria-label="문제 번호">
        {stage.puzzles.map((p, i) => {
          const r = progress.get(p.id)
          const solved = !!r?.solved
          const star = solved && r.firstTryCorrect
          const n = i + 1
          return (
            <li key={p.id}>
              <button type="button" className={`pz${solved ? ' done' : ''}`}
                aria-current={n === pr.next ? 'true' : undefined}
                aria-label={`${n}번${star ? ' 첫 시도 정답' : solved ? ' 풀었음' : ''}`}
                onClick={() => navigate(`/practice/${stage.stage}/${n}`)}>
                {n}{solved ? <small aria-hidden>{star ? '★' : '✓'}</small> : null}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="hint">★ 첫 시도에 정답 · ✓ 풀었음</p>
    </main>
  )
}
