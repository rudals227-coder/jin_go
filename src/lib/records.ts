import type { Profile } from './storage/db'
import type { Tally } from './storage/repo'

export interface Ranked { profile: Profile; tally: Tally; rank: number }

/** More wins first, then fewer losses, then who was created first. Equal records share a rank (1, 1, 3). */
export function rankProfiles(profiles: Profile[], totals: Record<string, Tally>): Ranked[] {
  const rows = profiles
    .map(profile => ({ profile, tally: totals[profile.id] ?? { wins: 0, losses: 0 } }))
    .sort((x, y) => y.tally.wins - x.tally.wins || x.tally.losses - y.tally.losses
      || x.profile.createdAt - y.profile.createdAt)
  return rows.map((r, i) => {
    const first = rows.findIndex(o => o.tally.wins === r.tally.wins && o.tally.losses === r.tally.losses)
    return { ...r, rank: (first === -1 ? i : first) + 1 }
  })
}
