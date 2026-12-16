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

  const refresh = useCallback(async () => {
    setProfiles(await listProfiles())
    setReady(true)
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const value = useMemo<ProfileCtx>(() => ({ profiles, ready, refresh }), [profiles, ready, refresh])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCurrentProfile(): ProfileCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCurrentProfile must be used inside ProfileProvider')
  return v
}
