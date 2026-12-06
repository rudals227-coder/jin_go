import { Link, Navigate, useNavigate } from 'react-router-dom'
import { STAGES, stageProgress } from '../practice/puzzles'
import { solvedIds, useProgress } from '../practice/useProgress'
import { useCurrentProfile } from '../state/ProfileContext'

export default function PracticeHome() {
  const { profile, ready } = useCurrentProfile()
  const navigate = useNavigate()
  const progress = useProgress(profile?.id)
  if (!ready) return null
  if (!profile) return <Navigate to="/" replace />
  if (!progress) return null

  const done = solvedIds(progress)
  // The grid opens on the stage of the latest solve; stage 1 when nothing is solved yet.
  // Rows of puzzles no longer in the data are skipped.
  const stageOfId = (id: string) => STAGES.find(s => s.puzzles.some(p => p.id === id))?.stage
  const latest = [...progress.values()].filter(r => r.solvedAt !== null && stageOfId(r.puzzleId))
    .sort((a, b) => (b.solvedAt ?? 0) - (a.solvedAt ?? 0))[0]
  const latestStage = (latest && stageOfId(latest.puzzleId)) ?? 1

  return (
    <main className="screen practice">
      <header className="top">
        <Link to="/home" className="icon-btn" aria-label="홈">⌂</Link>
        <h1>연습</h1>
      </header>
      <ul className="stages">
        {STAGES.map(s => {
          const open = s.puzzles.length > 0
          const pr = stageProgress(s, done)
          const line = !open ? '곧 나와요'
            : pr.next === null ? `다 풀었어요 · ${pr.solved}/${pr.total}`
            : pr.solved === 0 ? `처음부터 · 0/${pr.total}`
            : `${pr.next}번부터 · ${pr.solved}/${pr.total}`
          const go = () => navigate(pr.next === null ? `/practice/${s.stage}` : `/practice/${s.stage}/${pr.next}`)
          return (
            <li key={s.stage}>
              <button type="button" className="stage-card" disabled={!open} onClick={go}
                aria-label={`${s.stage}단계 ${s.name}`} aria-describedby={`stage-line-${s.stage}`}>
                <span className="n" aria-hidden>{s.stage}</span>
                <span className="t" aria-hidden>{s.name}</span>
                <small id={`stage-line-${s.stage}`}>{line}</small>
                {open ? <span className="go" aria-hidden>▶</span> : null}
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="grid-link" onClick={() => navigate(`/practice/${latestStage}`)}>
        ▦ 문제 번호 보기
      </button>
    </main>
  )
}
