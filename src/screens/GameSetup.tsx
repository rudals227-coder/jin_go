import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Color } from '@engine'
import type { GameSetup as Setup } from '../lib/storage/db'
import { clearCurrentGame, getAppSettings, saveCurrentGame, updateAppSettings } from '../lib/storage/repo'
import { useCurrentProfile } from '../state/ProfileContext'

const SIZES = [5, 7, 9] as const
const COLOR_NAME: Record<Color, string> = { 1: '흑', 2: '백' }

export default function GameSetup() {
  const { profile, profiles, ready } = useCurrentProfile()
  const navigate = useNavigate()
  const [setup, setSetup] = useState<Setup | null>(null)

  useEffect(() => {
    if (!ready) return
    if (!profile) { navigate('/'); return }
    void getAppSettings().then(s => {
      const last = s.lastGameSetup
      const exists = (id: string) => profiles.some(p => p.id === id)
      const other = profiles.find(p => p.id !== profile.id)?.id ?? ''
      const keepPlayers = !!last && exists(last.blackProfileId) && exists(last.whiteProfileId)
        && last.blackProfileId !== last.whiteProfileId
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
  const setTarget = (c: Color, d: number) =>
    set({ targets: { ...setup.targets, [c]: Math.min(5, Math.max(1, setup.targets[c] + d)) } })
  const setDisplay = (k: keyof Setup['display']) => set({ display: { ...setup.display, [k]: !setup.display[k] } })
  const valid = !!setup.blackProfileId && !!setup.whiteProfileId && setup.blackProfileId !== setup.whiteProfileId

  const start = async () => {
    await updateAppSettings({ lastGameSetup: setup })
    await clearCurrentGame()
    await saveCurrentGame(setup, [])
    navigate('/game/play')
  }

  const playerSelect = (c: Color) => {
    const key = c === 1 ? 'blackProfileId' : 'whiteProfileId'
    return (
      <label className="field">{COLOR_NAME[c]}
        <select aria-label={`${COLOR_NAME[c]} 대국자`} value={setup[key]} onChange={e => set({ [key]: e.target.value })}>
          <option value="" disabled>선택</option>
          {profiles.map(p => <option key={p.id} value={p.id}>{p.avatar} {p.name}</option>)}
        </select>
      </label>
    )
  }
  const stepper = (c: Color) => (
    <div className="field">
      <span>{COLOR_NAME[c]} 목표 (따낼 돌)</span>
      <div className="stepper">
        <button aria-label={`${COLOR_NAME[c]} 목표 줄이기`} disabled={setup.targets[c] <= 1} onClick={() => setTarget(c, -1)}>−</button>
        <output data-testid={`target-${c}`}>{setup.targets[c]}</output>
        <button aria-label={`${COLOR_NAME[c]} 목표 늘리기`} disabled={setup.targets[c] >= 5} onClick={() => setTarget(c, 1)}>+</button>
      </div>
    </div>
  )
  const toggle = (label: string, on: boolean, flip: () => void) => (
    <label className="toggle"><input type="checkbox" checked={on} onChange={flip} /> {label}</label>
  )

  return (
    <main className="screen">
      <header className="top"><Link to="/home">← 홈</Link><h1>따내기 바둑</h1></header>
      <section>
        <h2>판 크기</h2>
        <div className="segment">
          {SIZES.map(s => (
            <button key={s} aria-pressed={setup.size === s} onClick={() => set({ size: s })}>{s}×{s}</button>
          ))}
        </div>
      </section>
      <section>
        <h2>대국자</h2>
        {playerSelect(1)}
        {playerSelect(2)}
        {profiles.length < 2 ? (
          <p className="hint">대국하려면 프로필이 2개 필요해요. <Link to="/">프로필 추가</Link></p>
        ) : !valid ? <p className="hint">흑과 백은 서로 다른 사람이어야 해요.</p> : null}
      </section>
      <section>
        <h2>목표</h2>
        {stepper(1)}
        {stepper(2)}
      </section>
      <section>
        <h2>규칙과 표시</h2>
        {toggle('무르기 허용', setup.allowUndo, () => set({ allowUndo: !setup.allowUndo }))}
        {toggle('단수 경고', setup.display.atari, () => setDisplay('atari'))}
        {toggle('활로 표시 (돌을 탭)', setup.display.liberties, () => setDisplay('liberties'))}
        {toggle('마지막 수 표시', setup.display.lastMove, () => setDisplay('lastMove'))}
      </section>
      <button className="primary big" disabled={!valid} onClick={start}>시작</button>
    </main>
  )
}
