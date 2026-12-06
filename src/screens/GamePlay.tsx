import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getGroup, samePoint, type Color, type Point } from '@engine'
import { Board } from '../components/board/Board'
import { illegalMessage } from '../lib/messages'
import { playSound } from '../lib/sound'
import type { CurrentGame, GameSetup, Profile } from '../lib/storage/db'
import { clearCurrentGame, getAppSettings, headToHead, loadCurrentGame, saveCurrentGame } from '../lib/storage/repo'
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
      const game = await loadCurrentGame()
      if (!alive) return
      if (!game) { navigate('/home', { replace: true }); return }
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
  const after = (go: () => void) => async () => { await session.whenSaved(); go() }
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
        <span className="player-name">{p?.avatar} {playerName(c)}</span>
        <span className="captures">따낸 돌 {state.captures[c]} / {setup.targets[c]}</span>
      </div>
    )
  }

  const lastMove = setup.display.lastMove && state.lastMove && state.lastMove !== 'pass' ? state.lastMove : null
  // Record line is from black's point of view; add the just-finished game, whose write may still be pending.
  const wins = winner ? { b: record.aWins + (winner === 1 ? 1 : 0), w: record.bWins + (winner === 2 ? 1 : 0) } : null

  return (
    <main className="screen game">
      {panel(2)}
      <div className="board-area">
        <p className="illegal-msg" role="status">{illegal?.text ?? ''}</p>
        <Board size={setup.size} board={state.board} toPlay={state.toPlay} lastMove={lastMove}
          atariGroups={session.atariGroups} libertyPoints={libertyPoints} illegalAt={illegal?.point ?? null}
          doubleTap={doubleTap} disabled={!!winner} onPlay={session.play} onStoneTap={onStoneTap} />
      </div>
      {panel(1)}
      <div className="row actions">
        {setup.allowUndo ? (
          <button onClick={session.undo} disabled={!!winner || session.moves.length === 0}>무르기</button>
        ) : null}
        <button className="danger" onClick={resign} disabled={!!winner}>기권</button>
        <button onClick={after(onHome)}>홈</button>
      </div>
      {winner && wins ? (
        <div className="overlay" role="dialog" aria-label="대국 결과">
          <div className="result">
            <h2>{playerName(winner)} 승리!</h2>
            <p>{session.endReason === 'resign' ? '기권' : '따내기'}</p>
            {setup.blackProfileId !== setup.whiteProfileId ? <p>{playerName(1)} {wins.b}승 {wins.w}패</p> : null}
            <div className="row">
              <button className="primary" onClick={after(onAgain)}>한 판 더</button>
              <button onClick={after(onHome)}>홈</button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}
