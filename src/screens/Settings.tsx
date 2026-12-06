import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AppSettings } from '../lib/storage/db'
import { getAppSettings, updateAppSettings } from '../lib/storage/repo'

export default function Settings() {
  const [s, setS] = useState<AppSettings | null>(null)
  useEffect(() => { void getAppSettings().then(setS) }, [])
  if (!s) return null
  const flip = async (k: 'sound' | 'doubleTap') => setS(await updateAppSettings({ [k]: !s[k] }))
  return (
    <main className="screen">
      <header className="top"><Link to="/home">← 홈</Link><h1>설정</h1></header>
      <label className="toggle"><input type="checkbox" checked={s.sound} onChange={() => flip('sound')} /> 효과음</label>
      <label className="toggle"><input type="checkbox" checked={s.doubleTap} onChange={() => flip('doubleTap')} /> 두 번 탭해서 두기</label>
      <Link className="button-link" to="/">프로필 관리</Link>
    </main>
  )
}
