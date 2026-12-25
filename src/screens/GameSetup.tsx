import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Color } from '@engine'
import { Pill } from '../components/pickers'
import { ProfileEditor } from '../components/ProfileEditor'
import { josa } from '../lib/korean'
import { START_FAILED } from '../lib/messages'
import type { Profile, GameSetup as Setup } from '../lib/storage/db'
import { clearCurrentGame, getAppSettings, MAX_PROFILES, saveCurrentGame, updateAppSettings } from '../lib/storage/repo'
import {
  defaultTargets, fillEmpty, HANDICAP_MAX, HANDICAP_MIN, initialPicks, isHandicap, stepTarget, swapPicks, tapPlayer,
  type BoardSize, type Picks,
} from '../game/setupRules'
import { useProfiles } from '../state/ProfileContext'

const SIZES: BoardSize[] = [5, 7, 9, 13]

interface Form {
  size: BoardSize; picks: Picks; handicap: boolean
  display: Setup['display']
}

export default function GameSetup() {
  const { profiles: listed, ready, refresh } = useProfiles()
  // Profiles made on this screen, kept here too so a failed list reload cannot hide a new player.
  const [made, setMade] = useState<Profile[]>([])
  const profiles = [...listed, ...made.filter(m => !listed.some(p => p.id === m.id))]
  const navigate = useNavigate()
  const [form, setForm] = useState<Form | null>(null)
  const [adding, setAdding] = useState(false)
  // Blocks a second tap (children double-tap) from saving and navigating twice.
  const [starting, setStarting] = useState(false)
  const [startFailed, setStartFailed] = useState(false)

  useEffect(() => {
    if (!ready || form) return
    // If the saved settings cannot be read, open with the defaults rather than a blank screen.
    void getAppSettings().catch(() => null).then(s => {
      const last = s?.lastGameSetup ?? null
      const { size, picks } = initialPicks(last, listed.map(p => p.id))
      setForm({
        size, picks, handicap: isHandicap(size, picks.targets),
        display: last ? { ...last.display } : { atari: true, liberties: false, lastMove: true },
      })
    })
  }, [ready, listed, form])

  if (!form) return null
  const { size, picks, handicap } = form
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch })
  const setPicks = (p: Picks) => set({ picks: p })
  const flip = (k: keyof Setup['display']) => set({ display: { ...form.display, [k]: !form.display[k] } })
  const byId = (id: string | null) => profiles.find(p => p.id === id)
  const black = byId(picks.black)
  const white = byId(picks.white)
  const both = !!black && !!white

  const toggleHandicap = () => set(handicap
    ? { handicap: false, picks: { ...picks, targets: defaultTargets(size) } }
    : { handicap: true })

  const start = async () => {
    if (!black || !white || starting) return
    setStarting(true)
    const setup: Setup = {
      kind: 'capture', size, blackProfileId: black.id, whiteProfileId: white.id,
      targets: { ...picks.targets }, allowUndo: false, display: form.display,
    }
    try {
      await updateAppSettings({ lastGameSetup: setup })
      await clearCurrentGame()
      await saveCurrentGame(setup, [])
    } catch {
      setStartFailed(true)
      setStarting(false)
      return
    }
    navigate('/game/play')
  }

  const seatOf = (id: string) => (picks.black === id ? 'b' : picks.white === id ? 'w' : null)

  const stepperRow = (c: Color) => {
    const colour = c === 1 ? '흑' : '백'
    const p = c === 1 ? black : white
    const n = picks.targets[c]
    return (
      <div className="hc-row" role="group" aria-label={`${colour} 따낼 돌`}>
        <span className="hc-label">
          <span className={`stone-icon ${c === 1 ? 'b' : 'w'}`} aria-hidden />
          {p ? <span aria-hidden>{p.avatar}</span> : null} {josa(p?.name ?? colour, '이', '가')} 따낼 돌
        </span>
        <span className="stepper">
          <button type="button" aria-label="줄이기" disabled={n <= HANDICAP_MIN}
            onClick={() => setPicks(stepTarget(picks, c, -1))}>−</button>
          <span className="n">{n}</span>
          <button type="button" aria-label="늘리기" disabled={n >= HANDICAP_MAX}
            onClick={() => setPicks(stepTarget(picks, c, 1))}>+</button>
        </span>
      </div>
    )
  }

  return (
    <main className="screen setup">
      <header className="top"><Link to="/home" className="back">← 홈</Link><h1>대국 준비</h1></header>

      <section>
        <h2>누가 둘까요? 2명을 눌러요</h2>
        <div className="player-grid">
          {profiles.map(p => {
            const s = seatOf(p.id)
            return (
              <button key={p.id} type="button" className={`player-btn${s ? ` seat-${s}` : ''}`} aria-pressed={!!s}
                aria-label={s ? `${p.name} ${s === 'b' ? '흑' : '백'}` : p.name}
                onClick={() => setPicks(tapPlayer(picks, p.id, size))}>
                <span className="face" aria-hidden>{p.avatar}</span>
                <span className="face-name">{p.name}</span>
                {s ? <span className={`seat-badge ${s}`} aria-hidden>{s === 'b' ? '흑' : '백'}</span> : null}
              </button>
            )
          })}
          {profiles.length < MAX_PROFILES ? (
            <button type="button" className="player-btn add" onClick={() => setAdding(true)}>
              <span className="face" aria-hidden>＋</span>
              <span className="face-name">새 프로필</span>
            </button>
          ) : null}
        </div>
        {both ? (
          <div className="versus">
            <span><span className="stone-icon b" aria-hidden /> <span aria-hidden>{black.avatar}</span> {black.name}</span>
            <span className="vs">vs</span>
            <span><span className="stone-icon w" aria-hidden /> <span aria-hidden>{white.avatar}</span> {white.name}</span>
            <button type="button" className="swap" onClick={() => setPicks(swapPicks(picks))}>⇄ 바꾸기</button>
          </div>
        ) : null}
      </section>

      <section>
        <h2>판</h2>
        <div className="board-tiles">
          {SIZES.map(n => (
            <button key={n} type="button" className="board-tile" aria-pressed={size === n} aria-label={`${n}줄`}
              onClick={() => set({ size: n, picks: { ...picks, targets: defaultTargets(n) } })}>
              <span className={`mini-grid g${n}`} aria-hidden />
              <span>{n}줄</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>옵션</h2>
        <div className="pills">
          <Pill on={form.display.atari} onToggle={() => flip('atari')}>⚠ 단수 경고</Pill>
          <Pill on={form.display.liberties} onToggle={() => flip('liberties')}>• 활로 표시</Pill>
          <Pill on={form.display.lastMove} onToggle={() => flip('lastMove')}>◎ 마지막 수</Pill>
          <Pill on={handicap} onToggle={toggleHandicap}>⚖ 핸디캡</Pill>
        </div>
        {handicap ? <div className="handicap">{stepperRow(1)}{stepperRow(2)}</div> : null}
      </section>

      {both ? null : <p className="hint center">2명을 골라 주세요</p>}
      {startFailed ? <p className="notice" role="alert">{START_FAILED}</p> : null}
      <button type="button" className="primary big start" disabled={!both || starting} onClick={start}>시작</button>

      {adding ? (
        <ProfileEditor editor={{ kind: 'add' }} used={profiles.map(p => p.avatar)} onClose={() => setAdding(false)}
          onSaved={async created => {
            setAdding(false)
            if (created) {
              setMade(m => [...m, created])
              setPicks(fillEmpty(picks, created.id, size))
            }
            await refresh().catch(() => {})
          }} />
      ) : null}
    </main>
  )
}
