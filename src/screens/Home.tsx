import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import InstallGuide from '../components/InstallGuide'
import { loadCurrentGame } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

export default function Home() {
  const { profile, ready } = useCurrentProfile()
  const navigate = useNavigate()
  const [hasGame, setHasGame] = useState(false)

  useEffect(() => { void loadCurrentGame().then(g => setHasGame(!!g)) }, [])

  if (!ready) return null
  if (!profile) return <Navigate to="/" replace />
  return (
    <main className="screen home">
      <InstallGuide />
      <Link to="/" className="current-profile" aria-label="프로필 바꾸기">
        <span className="avatar" aria-hidden>{profile.avatar}</span> {profile.name}
      </Link>
      <h1>바둑</h1>
      <nav className="menu">
        <button className="primary big" onClick={() => navigate('/game/new')}>대국</button>
        {hasGame ? <button className="big" onClick={() => navigate('/game/play')}>이어 두기</button> : null}
        <button className="big" disabled>연습 <small>준비 중</small></button>
        <button className="big" onClick={() => navigate('/settings')}>설정</button>
      </nav>
    </main>
  )
}
