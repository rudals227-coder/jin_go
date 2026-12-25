import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { AppSettings } from '../lib/storage/db'
import { DEFAULT_SETTINGS, getAppSettings, updateAppSettings } from '../lib/storage/repo'

export default function Settings() {
  const [s, setS] = useState<AppSettings | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => { void getAppSettings().catch(() => DEFAULT_SETTINGS).then(setS) }, [])
  if (!s) return null

  // Show the new state at once; the write follows.
  const flip = (k: 'sound' | 'doubleTap') => {
    setS({ ...s, [k]: !s[k] })
    void updateAppSettings({ [k]: !s[k] })
  }
  // 'default' means settings was the first page of this history (opened directly or after a reload).
  const back = () => (location.key === 'default' ? navigate('/home') : navigate(-1))

  const row = (k: 'sound' | 'doubleTap', icon: string, title: string, sub: string) => (
    <button type="button" className="set-row" aria-pressed={s[k]} onClick={() => flip(k)}>
      <span className="ic" aria-hidden>{icon}</span>
      <span className="set-text">{title}<small>{sub}</small></span>
      <span className="switch" aria-hidden />
    </button>
  )

  return (
    <main className="screen settings">
      <header className="top">
        <button type="button" className="back-btn" onClick={back}>← 돌아가기</button>
        <h1>설정</h1>
      </header>
      {row('sound', '🔊', '효과음', '돌 놓기·따내기 소리')}
      {row('doubleTap', '👆', '두 번 탭해서 두기', '실수로 놓는 걸 막아요')}
      <Link className="set-row link" to="/profiles">
        <span className="ic" aria-hidden>👥</span>
        <span className="set-text">프로필 관리<small>이름·동물 바꾸기, 지우기</small></span>
        <span aria-hidden>›</span>
      </Link>
    </main>
  )
}
