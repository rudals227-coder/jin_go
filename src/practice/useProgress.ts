import { useEffect, useState } from 'react'
import type { Progress } from '../lib/storage/db'
import { listProgress } from '../lib/storage/repo'

/** This profile's puzzle progress by puzzle id; null while loading. */
export function useProgress(profileId: string | undefined): Map<string, Progress> | null {
  const [rows, setRows] = useState<{ id: string; map: Map<string, Progress> } | null>(null)
  useEffect(() => {
    if (!profileId) return
    let alive = true
    void listProgress(profileId).then(list => {
      if (alive) setRows({ id: profileId, map: new Map(list.map(r => [r.puzzleId, r])) })
    })
    return () => { alive = false }
  }, [profileId])
  return rows && rows.id === profileId ? rows.map : null
}

export const solvedIds = (m: Map<string, Progress>) =>
  new Set([...m.values()].filter(r => r.solved).map(r => r.puzzleId))
