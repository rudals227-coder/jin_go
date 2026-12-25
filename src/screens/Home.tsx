import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import InstallGuide from '../components/InstallGuide'
import { RankList } from '../components/RankList'
import { rankProfiles } from '../lib/records'
import type { CurrentGame } from '../lib/storage/db'
import { clearCurrentGame, familyRecords, loadResumableGame, type Tally } from '../lib/storage/repo'
import { useProfiles } from '../state/ProfileContext'

export default function Home() {
  const { profiles, ready } = useProfiles()
  const navigate = useNavigate()
  const location = useLocation()
  const [game, setGame] = useState<CurrentGame | null>(null)
  const [totals, setTotals] = useState<Record<string, Tally>>({})
  // Set when the saved game was unreadable — here or on the game screen, which sends us back with
  // { resumeFailed } in history state. The state is cleared so a reload does not repeat the notice.
  const [resumeFailed, setResumeFailed] = useState(
    () => (location.state as { resumeFailed?: boolean } | null)?.resumeFailed === true)

  useEffect(() => {
    if (resumeFailed) navigate('/home', { replace: true, state: null })
    void loadResumableGame().then(r => { setGame(r.game); if (r.dropped) setResumeFailed(true) })
    void familyRecords().then(r => setTotals(r.totals))
    // Runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!ready) return null

  const ranked = rankProfiles(profiles, totals)

  const resumeLine = (g: CurrentGame) => {
    const { blackProfileId: b, whiteProfileId: w, size } = g.setup
    const where = `${size}줄 · ${g.moves.length + 1}수째`
    const who = (id: string) => {
      const p = profiles.find(x => x.id === id)
      return p ? `${p.avatar} ${p.name}` : '?'
    }
    if (b === w) return `${profiles.find(x => x.id === b)?.avatar ?? '?'} 혼자 · ${where}`
    return `${who(b)} vs ${who(w)} · ${where}`
  }

  // Only the unfinished game goes; nothing is added to the records.
  const endGame = async () => {
    if (!window.confirm('이 대국을 끝낼까요? 다시 이어 둘 수 없고, 승패에는 들어가지 않아요')) return
    await clearCurrentGame()
    setGame(null)
  }

  return (
    <main className="screen home">
      <InstallGuide />
      <header className="home-top">
        <span className="app-name">바둑</span>
        <Link to="/settings" className="icon-btn" aria-label="설정">⚙</Link>
      </header>
      {resumeFailed ? <p role="status" className="notice">이어 둘 대국을 불러오지 못했어요</p> : null}
      <div className="hero" aria-hidden>
        <span className="hero-board">
          <span className="hero-stone b" style={{ left: '12.5%', top: '12.5%' }} />
          <span className="hero-stone w" style={{ left: '37.5%', top: '12.5%' }} />
          <span className="hero-stone b" style={{ left: '37.5%', top: '37.5%' }} />
          <span className="hero-stone w" style={{ left: '62.5%', top: '62.5%' }} />
        </span>
      </div>
      <p className="hero-title">바둑 두자!</p>
      {ranked.some(r => r.tally.wins > 0) ? (
        <Link to="/records" className="rank-card">
          <span className="rank-title">🏆 우리 집 순위 <span aria-hidden>›</span></span>
          <RankList rows={ranked} />
        </Link>
      ) : null}
      <nav className="menu">
        {game ? (
          <div className="resume-row">
            <button className="mbtn resume" onClick={() => navigate('/game/play')}>
              <span className="ic" aria-hidden>▶</span>
              <span>이어 두기<small>{resumeLine(game)}</small></span>
            </button>
            <button type="button" className="end-game" aria-label="대국 끝내기" onClick={endGame}>✕</button>
          </div>
        ) : null}
        <button className="mbtn main" onClick={() => navigate('/game/new')}>대국하기</button>
      </nav>
    </main>
  )
}
