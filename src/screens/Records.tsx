import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RankList } from '../components/RankList'
import { rankProfiles } from '../lib/records'
import { familyRecords, type FamilyRecords, type Tally } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

const NONE: Tally = { wins: 0, losses: 0 }

export default function Records() {
  const { profiles, ready } = useCurrentProfile()
  const [rec, setRec] = useState<FamilyRecords | null>(null)
  useEffect(() => { void familyRecords().then(setRec) }, [])
  if (!ready || !rec) return null

  const anyGame = Object.values(rec.totals).some(t => t.wins > 0)
  // Rows and columns in ranking order, so the strongest player reads first.
  const ranked = rankProfiles(profiles, rec.totals)
  const people = ranked.map(r => r.profile)

  const cell = (t: Tally) => {
    const cls = (mine: number, theirs: number) => (mine > theirs ? 'win' : mine < theirs ? 'loss' : undefined)
    return <><span className={cls(t.wins, t.losses)}>{t.wins}</span>:<span className={cls(t.losses, t.wins)}>{t.losses}</span></>
  }

  return (
    <main className="screen records">
      <header className="top"><Link to="/home" className="back">← 홈</Link><h1>가족 전적</h1></header>
      {anyGame ? (
        <>
          <section className="rec-card">
            <h2>왼쪽 사람이 위쪽 사람을 상대로</h2>
            <table className="vs-table">
              <thead>
                <tr>
                  <th />
                  {people.map(p => <th key={p.id} scope="col" aria-label={p.name}>{p.avatar}</th>)}
                </tr>
              </thead>
              <tbody>
                {people.map(row => (
                  <tr key={row.id}>
                    <th scope="row" aria-label={row.name}>{row.avatar}</th>
                    {people.map(col => (
                      <td key={col.id} data-testid={`cell-${row.id}-${col.id}`} className={row.id === col.id ? 'self' : undefined}>
                        {row.id === col.id ? '—' : cell(rec.vs[row.id]?.[col.id] ?? NONE)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="rec-card">
            <h2>전체</h2>
            <RankList rows={ranked} />
          </section>
        </>
      ) : <p className="hint center">아직 끝난 대국이 없어요</p>}
    </main>
  )
}
