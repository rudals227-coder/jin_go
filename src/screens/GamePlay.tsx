import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getGroup, samePoint, type Color, type Point } from '@engine'
import { Board } from '../components/board/Board'
import { illegalMessage, START_FAILED } from '../lib/messages'
import { playSound } from '../lib/sound'
import type { CurrentGame, GameSetup, Profile, ScreenTurn } from '../lib/storage/db'
import {
  clearCurrentGame, getAppSettings, headToHead, loadResumableGame, saveCurrentGame, updateAppSettings,
} from '../lib/storage/repo'
import { rotateScreen, shownTurn, toggleLock, useDeviceAngle } from '../game/screenTurn'
import { useGameSession } from '../game/useGameSession'
import { useProfiles } from '../state/ProfileContext'

interface Loaded {
  game: CurrentGame; record: { aWins: number; bWins: number }
  sound: boolean; doubleTap: boolean; screenTurn: ScreenTurn
}

export default function GamePlay() {
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let alive = true
    void (async () => {
      const { game, dropped } = await loadResumableGame()
      if (!alive) return
      if (!game) { navigate('/home', { replace: true, state: dropped ? { resumeFailed: true } : null }); return }
      const [record, settings] = await Promise.all([
        headToHead(game.setup.blackProfileId, game.setup.whiteProfileId), getAppSettings(),
      ])
      if (alive) {
        const { sound, doubleTap, screenTurn } = settings
        setLoaded({ game, record, sound, doubleTap, screenTurn })
      }
    })().catch(() => {
      // The saved game stays in the database; home says it could not be loaded.
      if (alive) navigate('/home', { replace: true, state: { resumeFailed: true } })
    })
    return () => { alive = false }
  }, [navigate, round])

  if (!loaded) return null
  const again = async () => {
    await clearCurrentGame()
    await saveCurrentGame(loaded.game.setup, [])
    setLoaded(null)
    setRound(r => r + 1)
  }
  return <Match key={round} {...loaded} onAgain={again} onHome={() => navigate('/home')} />
}

const ILLEGAL_MS = 1500

function Match({ game, record, sound, doubleTap, screenTurn, onAgain, onHome }:
  Loaded & { onAgain(): Promise<void>; onHome(): void }) {
  const setup: GameSetup = game.setup
  const session = useGameSession(setup, game.moves)
  // Leave only after queued saves land, so a late clear cannot wipe the next game.
  // `leaving` blocks a second tap (children double-tap) from running the action twice.
  const [leaving, setLeaving] = useState(false)
  const [againFailed, setAgainFailed] = useState(false)
  const after = (go: () => void | Promise<void>) => async () => {
    if (leaving) return
    setLeaving(true)
    await session.whenSaved()
    try {
      await go()
    } catch {
      setAgainFailed(true)
      setLeaving(false)
    }
  }
  const [held, setHeld] = useState(screenTurn)
  const deviceAngle = useDeviceAngle()
  const turn = shownTurn(held, deviceAngle)
  const changeTurn = (next: ScreenTurn) => {
    setHeld(next)
    void updateAppSettings({ screenTurn: next }).catch(() => {})
  }
  const { profiles } = useProfiles()
  const { state, winner } = session
  const [illegal, setIllegal] = useState<{ point: Point; text: string } | null>(null)
  const [libertyOf, setLibertyOf] = useState<Point | null>(null)

  const nameOf = (id: string): Profile | undefined => profiles.find(p => p.id === id)
  const black = nameOf(setup.blackProfileId)
  const white = nameOf(setup.whiteProfileId)
  const playerName = (c: Color) => (c === 1 ? black : white)?.name ?? (c === 1 ? '흑' : '백')

  useEffect(() => {
    const li = session.lastIllegal
    if (!li) return
    const text = illegalMessage(li.reason)
    if (!text) return
    setIllegal({ point: li.point, text })
    playSound('illegal', sound)
    const t = setTimeout(() => setIllegal(null), ILLEGAL_MS)
    return () => clearTimeout(t)
  }, [session.lastIllegal, sound])

  const movesLen = useRef(session.moves.length)
  useEffect(() => {
    const grew = session.moves.length > movesLen.current
    movesLen.current = session.moves.length
    if (!grew) return
    setIllegal(null)
    playSound(winner ? 'win' : session.lastCaptured.length ? 'capture' : 'place', sound)
  }, [session.moves, session.lastCaptured, winner, sound])

  const libertyPoints = setup.display.liberties && libertyOf
    ? getGroup(state.board, libertyOf)?.liberties ?? []
    : []
  const onStoneTap = (p: Point) => {
    if (!setup.display.liberties) return
    setLibertyOf(cur => (cur && (samePoint(cur, p) || getGroup(state.board, cur)?.stones.some(s => samePoint(s, p))) ? null : p))
  }

  const panel = (c: Color) => {
    const active = !winner && state.toPlay === c
    const p = c === 1 ? black : white
    return (
      <div data-testid={c === 1 ? 'player-black' : 'player-white'} aria-current={active ? 'true' : 'false'}
        className={`player${active ? ' active' : ''}${c === 2 ? ' flipped' : ''}`}>
        <span className={`stone-icon ${c === 1 ? 'b' : 'w'}`} aria-hidden />
        <span className="player-face" aria-hidden>{p?.avatar}</span>
        <span className="player-name">{playerName(c)}{active ? <small>둘 차례</small> : null}</span>
        <span className="cap-dots" role="img" aria-label={`따낸 돌 ${state.captures[c]} / ${setup.targets[c]}`}>
          {setup.targets[c] > 5 ? (
            <span data-testid="cap-count" className="cap-count" aria-hidden>{state.captures[c]} / {setup.targets[c]}</span>
          ) : Array.from({ length: setup.targets[c] }, (_, i) => (
            <span key={i} data-testid="cap-dot" data-filled={i < state.captures[c] ? 'true' : 'false'}
              className={`cap-dot ${c === 1 ? 'by-b' : 'by-w'}`} />
          ))}
        </span>
      </div>
    )
  }

  const lastMove = setup.display.lastMove && state.lastMove && state.lastMove !== 'pass' ? state.lastMove : null
  // Scoreboard is black-vs-white; add the just-finished game, whose write may still be pending.
  const wins = winner ? { b: record.aWins + (winner === 1 ? 1 : 0), w: record.bWins + (winner === 2 ? 1 : 0) } : null
  const goal = setup.targets[1] === setup.targets[2]
    ? `${setup.size}줄 · ${setup.targets[1]}개 따내면 승리`
    : `${setup.size}줄 · 흑 ${setup.targets[1]}개 / 백 ${setup.targets[2]}개`
  const reason = winner && `돌 ${state.captures[winner]}개를 따냈어요`

  const resultCard = (top: boolean) => wins ? (
    <div className={`result${top ? ' flipped' : ''}`} data-testid="result-card" aria-hidden={top || undefined}>
      <div className="result-face" aria-hidden>{(winner === 1 ? black : white)?.avatar}</div>
      <h2>{playerName(winner!)} 승리!</h2>
      <p className="why">{reason}</p>
      {setup.blackProfileId !== setup.whiteProfileId ? (
        <p className="scoreboard" data-testid={top ? undefined : 'scoreboard'}>
          <span aria-hidden>{black?.avatar}</span> {playerName(1)} <b>{wins.b}</b> : <b>{wins.w}</b> {playerName(2)} <span aria-hidden>{white?.avatar}</span>
        </p>
      ) : null}
      {top ? null : (
        <>
          {againFailed ? <p className="notice" role="alert">{START_FAILED}</p> : null}
          <button className="primary big" disabled={leaving} onClick={after(onAgain)}>한 판 더</button>
          <button className="big" disabled={leaving} onClick={after(onHome)}>홈으로</button>
        </>
      )}
    </div>
  ) : null

  return (
    <div data-testid="turn" data-turn={turn} className={`turn${turn ? ' turned' : ''}${turn % 180 ? ' quarter' : ''}`}
      style={turn ? { transform: `translate(-50%, -50%) rotate(${turn}deg)` } : undefined}>
      <div className="turn-scroll">
        <main className="screen game">
          <header className="game-top">
            <Link to="/home" className="icon-btn" aria-label="홈">⌂</Link>
            <button type="button" className="icon-btn" aria-label="화면 돌리기"
              onClick={() => changeTurn(rotateScreen(held))}>↻</button>
            <span className="goal">{goal}</span>
            <button type="button" className="icon-btn" aria-label="화면 고정" aria-pressed={held.locked}
              onClick={() => changeTurn(toggleLock(held, deviceAngle))}>{held.locked ? '🔒' : '🔓'}</button>
            <Link to="/settings" className="icon-btn" aria-label="설정">⚙</Link>
          </header>
          {panel(2)}
          <div className="board-area">
            {session.saveFailed ? <p className="notice save-failed" role="alert">저장하지 못했어요. 앱을 닫으면 이 판이 사라질 수 있어요</p> : null}
            {illegal ? <p className={`illegal-msg${state.toPlay === 2 ? ' flipped' : ''}`} role="status">{illegal.text}</p> : null}
            <Board size={setup.size} board={state.board} toPlay={state.toPlay} lastMove={lastMove}
              atariGroups={session.atariGroups} libertyPoints={libertyPoints} illegalAt={illegal?.point ?? null}
              doubleTap={doubleTap} turn={turn} disabled={!!winner} onPlay={session.play} onStoneTap={onStoneTap} />
          </div>
          {panel(1)}
          {winner && wins ? (
            <div className="overlay" role="dialog" aria-label="대국 결과">
              {/* Players sit across the iPad: the top card faces the top (white) player. */}
              {resultCard(true)}
              {resultCard(false)}
            </div>
          ) : null}
        </main>
      </div>
    </div>
  )
}
