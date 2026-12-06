import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { AppSettings, DisplayMode, ProfileSettings } from '../lib/storage/db'
import { getAppSettings, getProfileSettings, setProfileDisplay, updateAppSettings } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

export default function Settings() {
  const [s, setS] = useState<AppSettings | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { profile } = useCurrentProfile()
  const [ps, setPs] = useState<ProfileSettings | null>(null)
  useEffect(() => { void getAppSettings().then(setS) }, [])
  useEffect(() => {
    if (!profile) return
    let alive = true
    void getProfileSettings(profile.id).then(v => { if (alive) setPs(v) })
    return () => { alive = false }
  }, [profile])
  if (!s) return null

  const setMode = (key: 'atari' | 'liberties', mode: DisplayMode) => {
    if (!profile || !ps) return
    setPs({ ...ps, [key]: mode })
    void setProfileDisplay(profile.id, key, mode)
  }
  const modeRow = (key: 'atari' | 'liberties', icon: string, title: string) => (
    <div className="set-row mode-row">
      <span className="ic" aria-hidden>{icon}</span>
      <span className="set-text" id={`mode-${key}`}>{title}</span>
      <div className="seg" role="radiogroup" aria-labelledby={`mode-${key}`}>
        {([['auto', '자동'], ['on', '켬'], ['off', '끔']] as const).map(([m, label]) => (
          <button key={m} type="button" role="radio" aria-checked={ps?.[key] === m} onClick={() => setMode(key, m)}>{label}</button>
        ))}
      </div>
    </div>
  )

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
      {profile && ps && ps.profileId === profile.id ? (
        <section className="practice-display">
          <h2>{profile.avatar} {profile.name}의 연습 판 표시</h2>
          {modeRow('atari', '⚠', '단수 경고')}
          {modeRow('liberties', '•', '활로 표시')}
          <p className="hint">자동: 단수 경고 1~3단계, 활로 표시 1~2단계에서 켜짐</p>
        </section>
      ) : null}
      <Link className="set-row link" to="/?edit=1">
        <span className="ic" aria-hidden>👥</span>
        <span className="set-text">프로필 관리<small>이름·동물 바꾸기, 지우기</small></span>
        <span aria-hidden>›</span>
      </Link>
      <Link className="set-row link" to="/review">
        <span className="ic" aria-hidden>🔍</span>
        <span className="set-text">문제 확인 (어른용)<small>정답과 오답 수순 보기</small></span>
        <span aria-hidden>›</span>
      </Link>
    </main>
  )
}
