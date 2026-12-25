import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Profile } from '../lib/storage/db'
import { listProfiles } from '../lib/storage/repo'

interface ProfileCtx {
  profiles: Profile[]
  ready: boolean
  refresh(): Promise<void>
}

const Ctx = createContext<ProfileCtx | null>(null)

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    setProfiles(await listProfiles())
    setReady(true)
  }, [])

  const load = useCallback(() => {
    setFailed(false)
    refresh().catch(() => setFailed(true))
  }, [refresh])
  useEffect(load, [load])

  const value = useMemo<ProfileCtx>(() => ({ profiles, ready, refresh }), [profiles, ready, refresh])

  // Every screen needs the profiles, so without them say so here instead of leaving a blank screen.
  if (failed) {
    return (
      <main className="screen">
        <p className="notice" role="alert">저장된 프로필을 불러오지 못했어요. 계속 안 되면 앱을 껐다가 다시 열어 주세요</p>
        <button type="button" className="primary big" onClick={load}>다시 시도</button>
      </main>
    )
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useProfiles(): ProfileCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useProfiles must be used inside ProfileProvider')
  return v
}
