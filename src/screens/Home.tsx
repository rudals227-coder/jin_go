import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import InstallGuide from '../components/InstallGuide'
import { josa } from '../lib/korean'
import type { CurrentGame } from '../lib/storage/db'
import { loadCurrentGame } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

export default function Home() {
  const { profile, profiles, ready } = useCurrentProfile()
  const navigate = useNavigate()
  const [game, setGame] = useState<CurrentGame | null>(null)

  useEffect(() => { void loadCurrentGame().then(g => setGame(g ?? null)) }, [])

  if (!ready) return null
  if (!profile) return <Navigate to="/" replace />

  const resumeLine = (g: CurrentGame) => {
    const { blackProfileId: b, whiteProfileId: w, size } = g.setup
    const where = `${size}줄 · ${g.moves.length + 1}수째`
    if (b === w) return `혼자 ${where}`
    const otherId = b === profile.id ? w : w === profile.id ? b : null
    const names = [b, w].map(id => profiles.find(p => p.id === id)?.name ?? '?')
    return otherId ? `${josa(profiles.find(p => p.id === otherId)?.name ?? '?', '과', '와')} ${where}` : `${names[0]} · ${names[1]} ${where}`
  }

  return (
    <main className="screen home">
      <InstallGuide />
      <header className="home-top">
        <Link to="/" className="who" aria-label={`${profile.name} (프로필 바꾸기)`}>
          <span className="face" aria-hidden>{profile.avatar}</span> {profile.name} <span aria-hidden>▾</span>
        </Link>
        <Link to="/settings" className="icon-btn" aria-label="설정">⚙</Link>
      </header>
      <nav className="menu">
        {game ? (
          <button className="mbtn resume" onClick={() => navigate('/game/play')}>
            <span className="ic" aria-hidden>▶</span>
            <span>이어 두기<small>{resumeLine(game)}</small></span>
          </button>
        ) : null}
        <button className="mbtn main" onClick={() => navigate('/game/new')}>
          <span className="ic" aria-hidden>⚫</span>
          <span>대국<small>따내기 바둑</small></span>
        </button>
        <button className="mbtn" disabled>
          <span className="ic" aria-hidden>🧩</span>
          <span>연습<small>준비 중</small></span>
        </button>
      </nav>
    </main>
  )
}
