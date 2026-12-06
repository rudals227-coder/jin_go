import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Color } from '@engine'
import { DotPicker, FacePicker, Pill } from '../components/pickers'
import type { GameSetup as Setup } from '../lib/storage/db'
import { clearCurrentGame, getAppSettings, saveCurrentGame, updateAppSettings } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

/** Board tiles: picking one also sets both capture targets. */
const BOARDS = [
  { size: 5, target: 1 },
  { size: 7, target: 2 },
  { size: 9, target: 3 },
] as const

export default function GameSetup() {
  const { profile, profiles, ready } = useCurrentProfile()
  const navigate = useNavigate()
  const [setup, setSetup] = useState<Setup | null>(null)
  const [more, setMore] = useState(false)

  useEffect(() => {
    if (!ready) return
    if (!profile) { navigate('/'); return }
    void getAppSettings().then(s => {
      const last = s.lastGameSetup
      const exists = (id: string) => profiles.some(p => p.id === id)
      const other = profiles.find(p => p.id !== profile.id)?.id ?? profile.id
      const keepPlayers = !!last && exists(last.blackProfileId) && exists(last.whiteProfileId)
        && (last.blackProfileId === profile.id || last.whiteProfileId === profile.id)
      setSetup({
        kind: 'capture', size: last?.size ?? 5,
        blackProfileId: keepPlayers ? last!.blackProfileId : profile.id,
        whiteProfileId: keepPlayers ? last!.whiteProfileId : other,
        targets: last ? { ...last.targets } : { 1: 1, 2: 1 },
        allowUndo: last?.allowUndo ?? true,
        display: last ? { ...last.display } : { atari: true, liberties: false, lastMove: true },
      })
    })
  }, [ready, profile, profiles, navigate])

  if (!setup) return null
  const set = (patch: Partial<Setup>) => setSetup({ ...setup, ...patch })
  const setTarget = (c: Color, n: number) => set({ targets: { ...setup.targets, [c]: n } })
  const flip = (k: keyof Setup['display']) => set({ display: { ...setup.display, [k]: !setup.display[k] } })

  const start = async () => {
    await updateAppSettings({ lastGameSetup: setup })
    await clearCurrentGame()
    await saveCurrentGame(setup, [])
    navigate('/game/play')
  }

  return (
    <main className="screen setup">
      <header className="top"><Link to="/home" className="back">← 홈</Link><h1>따내기 바둑</h1></header>

      <section>
        <h2><span className="stone-icon b" aria-hidden /> 흑 · 먼저 둘 사람</h2>
        <FacePicker label="흑" profiles={profiles} value={setup.blackProfileId}
          onChange={id => set({ blackProfileId: id })} />
        <button type="button" className="swap"
          onClick={() => set({ blackProfileId: setup.whiteProfileId, whiteProfileId: setup.blackProfileId })}>
          ⇅ 흑백 바꾸기
        </button>
        <h2><span className="stone-icon w" aria-hidden /> 백</h2>
        <FacePicker label="백" profiles={profiles} value={setup.whiteProfileId}
          onChange={id => set({ whiteProfileId: id })} />
        {setup.blackProfileId === setup.whiteProfileId ? (
          <p className="hint">혼자 흑과 백을 모두 둬요. 전적에는 남지 않아요.</p>
        ) : null}
      </section>

      <section>
        <h2>판</h2>
        <div className="board-tiles">
          {BOARDS.map(b => (
            // Marked only when this tile is exactly what will be played (custom targets mark none).
            <button key={b.size} type="button" className="board-tile"
              aria-pressed={setup.size === b.size && setup.targets[1] === b.target && setup.targets[2] === b.target}
              aria-label={`${b.size}줄 · ${b.target}개`}
              onClick={() => set({ size: b.size, targets: { 1: b.target, 2: b.target } })}>
              <span className={`mini-grid g${b.size}`} aria-hidden />
              <span>{b.size}줄 · {b.target}개</span>
            </button>
          ))}
        </div>
        {BOARDS.some(b => b.size === setup.size && setup.targets[1] === b.target && setup.targets[2] === b.target) ? (
          <p className="hint">판을 고르면 이기는 데 필요한 따낸 돌 수도 같이 정해져요</p>
        ) : (
          <p className="hint now">
            {setup.targets[1] === setup.targets[2]
              ? `지금 목표: ${setup.size}줄 · ${setup.targets[1]}개`
              : `지금 목표: ${setup.size}줄 · 흑 ${setup.targets[1]}개 / 백 ${setup.targets[2]}개`}
          </p>
        )}
      </section>

      <button type="button" className="more" aria-expanded={more} onClick={() => setMore(m => !m)}>
        ⚙ 자세히 {more ? '▾' : '▸'}
      </button>
      {more ? (
        <section className="more-panel">
          <h2>몇 개 따내면 이길까요?</h2>
          <div className="target-row"><span className="stone-icon b" aria-hidden />
            <DotPicker label="흑 목표" value={setup.targets[1]} onChange={n => setTarget(1, n)} /></div>
          <div className="target-row"><span className="stone-icon w" aria-hidden />
            <DotPicker label="백 목표" value={setup.targets[2]} onChange={n => setTarget(2, n)} /></div>
          <h2>도움</h2>
          <div className="pills">
            <Pill on={setup.allowUndo} onToggle={() => set({ allowUndo: !setup.allowUndo })}>↩ 무르기</Pill>
            <Pill on={setup.display.atari} onToggle={() => flip('atari')}>⚠ 단수 경고</Pill>
            <Pill on={setup.display.liberties} onToggle={() => flip('liberties')}>• 활로 표시</Pill>
            <Pill on={setup.display.lastMove} onToggle={() => flip('lastMove')}>◎ 마지막 수</Pill>
          </div>
        </section>
      ) : null}

      <button type="button" className="primary big start" onClick={start}>시작</button>
    </main>
  )
}
