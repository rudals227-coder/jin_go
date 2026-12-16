import type { Ranked } from '../lib/records'

/** One row per person: rank, animal, name and "N승 M패". */
export function RankList({ rows }: { rows: Ranked[] }) {
  return (
    <ol className="rank-list">
      {rows.map(r => (
        <li key={r.profile.id} className="rank-row">
          <span className="rank-n">{r.rank}</span>
          <span className="rank-face" aria-hidden>{r.profile.avatar}</span>
          <span className="rank-name">{r.profile.name}</span>
          <span className="rank-tally">{r.tally.wins}승 <small>{r.tally.losses}패</small></span>
        </li>
      ))}
    </ol>
  )
}
