import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getGroup, opponent, samePoint, type Color, type Point } from '@engine'
import { Board } from '../components/board/Board'
import { josa } from '../lib/korean'
import { illegalMessage } from '../lib/messages'
import { playSound } from '../lib/sound'
import type { CurrentGame, GameSetup, Profile } from '../lib/storage/db'
import { clearCurrentGame, getAppSettings, headToHead, loadResumableGame, saveCurrentGame } from '../lib/storage/repo'
import { useGameSession } from '../game/useGameSession'
import { useCurrentProfile } from '../state/ProfileContext'

interface Loaded { game: CurrentGame; record: { aWins: number; bWins: number }; sound: boolean; doubleTap: boolean }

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
      if (alive) setLoaded({ game, record, sound: settings.sound, doubleTap: settings.doubleTap })
    })()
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

function Match({ game, record, sound, doubleTap, onAgain, onHome }:
  Loaded & { onAgain(): void; onHome(): void }) {
  const setup: GameSetup = game.setup
  const session = useGameSession(setup, game.moves)
  // Leave only after queued saves land, so a late clear cannot wipe the next game.
  // `leaving` blocks a second tap (children double-tap) from running the action twice.
  const [leaving, setLeaving] = useState(false)
  const after = (go: () => void) => async () => {
    if (leaving) return
    setLeaving(true)
    await session.whenSaved()
    go()
  }
  const { profiles } = useCurrentProfile()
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

  const resign = () => {
    const loser = state.toPlay
    if (window.confirm(`${playerName(loser)}(${loser === 1 ? '흑' : '백'}) 기권할까요?`)) session.resign(loser)
  }

  const panel = (c: Color) => {
    const active = !winner && state.toPlay === c
    const p = c === 1 ? black : white
    return (
      <div data-testid={c === 1 ? 'player-black' : 'player-white'} aria-current={active ? 'true' : 'false'}
        className={`player${active ? ' active' : ''}`}>
        <span className={`stone-icon ${c === 1 ? 'b' : 'w'}`} aria-hidden />
        <span className="player-face" aria-hidden>{p?.avatar}</span>
        <span className="player-name">{playerName(c)}{active ? <small>둘 차례</small> : null}</span>
        <span className="cap-dots" aria-label={`따낸 돌 ${state.captures[c]} / ${setup.targets[c]}`}>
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
  const reason = winner && (session.endReason === 'resign'
    ? `${josa(playerName(opponent(winner)), '이', '가')} 기권했어요`
    : `돌 ${state.captures[winner]}개를 따냈어요`)

  return (
    <main className="screen game">
      <header className="game-top">
        <Link to="/home" className="icon-btn" aria-label="홈">⌂</Link>
        <span className="goal">{goal}</span>
        <Link to="/settings" className="icon-btn" aria-label="설정">⚙</Link>
      </header>
      {panel(2)}
      <div className="board-area">
        {illegal ? <p className="illegal-msg" role="status">{illegal.text}</p> : null}
        <Board size={setup.size} board={state.board} toPlay={state.toPlay} lastMove={lastMove}
          atariGroups={session.atariGroups} libertyPoints={libertyPoints} illegalAt={illegal?.point ?? null}
          doubleTap={doubleTap} disabled={!!winner} onPlay={session.play} onStoneTap={onStoneTap} />
      </div>
      {panel(1)}
      <div className="actions">
        {setup.allowUndo ? (
          <button className="act" onClick={session.undo} disabled={!!winner || session.moves.length === 0}>↩ 무르기</button>
        ) : null}
        <button className="act danger" onClick={resign} disabled={!!winner}>🏳 기권</button>
      </div>
      {winner && wins ? (
        <div className="overlay" role="dialog" aria-label="대국 결과">
          <div className="result">
            <div className="result-face" aria-hidden>{(winner === 1 ? black : white)?.avatar}</div>
            <h2>{playerName(winner)} 승리!</h2>
            <p className="why">{reason}</p>
            {setup.blackProfileId !== setup.whiteProfileId ? (
              <p className="scoreboard" data-testid="scoreboard">
                <span aria-hidden>{black?.avatar}</span> {playerName(1)} <b>{wins.b}</b> : <b>{wins.w}</b> {playerName(2)} <span aria-hidden>{white?.avatar}</span>
              </p>
            ) : null}
            <button className="primary big" disabled={leaving} onClick={after(onAgain)}>한 판 더</button>
            <button className="big" disabled={leaving} onClick={after(onHome)}>홈으로</button>
          </div>
        </div>
      ) : null}
    </main>
  )
}
