import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Profile } from '../lib/storage/db'
import { getAppSettings, listProfiles, updateAppSettings } from '../lib/storage/repo'

interface ProfileCtx {
  profile: Profile | null
  profiles: Profile[]
  ready: boolean
  select(id: string): Promise<void>
  refresh(): Promise<void>
}

const Ctx = createContext<ProfileCtx | null>(null)

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    const [list, settings] = await Promise.all([listProfiles(), getAppSettings()])
    const id = list.some(p => p.id === settings.lastProfileId) ? settings.lastProfileId : null
    setProfiles(list)
    setCurrentId(id)
    setReady(true)
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const select = useCallback(async (id: string) => {
    await updateAppSettings({ lastProfileId: id })
    setCurrentId(id)
  }, [])

  const value = useMemo<ProfileCtx>(() => ({
    profile: profiles.find(p => p.id === currentId) ?? null, profiles, ready, select, refresh,
  }), [profiles, currentId, ready, select, refresh])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCurrentProfile(): ProfileCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCurrentProfile must be used inside ProfileProvider')
  return v
}
