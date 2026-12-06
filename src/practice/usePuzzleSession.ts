import { useCallback, useEffect, useRef, useState } from 'react'
import { judgeMove, parsePoint, playMove, puzzleStart, type GameState, type Point, type Puzzle } from '@engine'
import { illegalMessage } from '../lib/messages'
import { playSound } from '../lib/sound'
import { markTried, recordSolve } from '../lib/storage/repo'
import { ILLEGAL_MS, REPLAY_HOLD_MS, REPLAY_STEP_MS, WRONG_HOLD_MS } from './timing'

export const TRY_AGAIN = '아쉬워요, 다시 해 볼까요?'

export type PuzzlePhase = 'play' | 'replay' | 'solved'

export interface PuzzleSession {
  state: GameState
  phase: PuzzlePhase
  /** Pill over the board: the refutation's line or "try again". */
  message: string | null
  hintLevel: 0 | 1 | 2
  numbers: { point: Point; n: number }[]
  illegal: { point: Point; message: string | null } | null
  wrongChoice: number | null
  /** Known once the solve is saved; null before. */
  firstTryCorrect: boolean | null
  play(label: string): void
  choose(i: number): void
  hint(): void
  restart(): void
}

/**
 * One attempt at a puzzle: from entering the screen until it is solved. Wrong moves and hints are
 * counted across restarts; the first of either marks the puzzle as tried (no star).
 */
export function usePuzzleSession(p: Puzzle, profileId: string, sound: boolean): PuzzleSession {
  const [start] = useState(() => puzzleStart(p))
  const [state, setState] = useState(start)
  const [phase, setPhase] = useState<PuzzlePhase>('play')
  const [message, setMessage] = useState<string | null>(null)
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0)
  const [numbers, setNumbers] = useState<{ point: Point; n: number }[]>([])
  const [illegal, setIllegal] = useState<PuzzleSession['illegal']>(null)
  const [wrongChoice, setWrongChoice] = useState<number | null>(null)
  const [firstTryCorrect, setFirstTryCorrect] = useState<boolean | null>(null)

  // Refs carry what event handlers must see immediately (a second tap in the same frame).
  const phaseRef = useRef<PuzzlePhase>('play')
  const wrongTries = useRef(0)
  const usedHint = useRef(false)
  const tried = useRef(false)
  const startedAt = useRef(Date.now())
  const timers = useRef<number[]>([])
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    const list = timers.current
    return () => { alive.current = false; list.forEach(clearTimeout) }
  }, [])

  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(() => { if (alive.current) fn() }, ms))
  }
  // Empty the array in place: the unmount cleanup holds this same array.
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current.length = 0 }
  const toPhase = (ph: PuzzlePhase) => { phaseRef.current = ph; setPhase(ph) }
  const markOnce = () => {
    if (tried.current) return
    tried.current = true
    void markTried(profileId, p.id).catch(err => console.error('progress save failed', err))
  }
  const reset = () => {
    setState(start); setNumbers([]); setMessage(null); setWrongChoice(null); toPhase('play')
  }
  const solved = () => {
    clearTimers()
    toPhase('solved'); setMessage(null); setIllegal(null); setWrongChoice(null)
    playSound('win', sound)
    void recordSolve(profileId, p.id, {
      wrongTries: wrongTries.current, usedHint: usedHint.current, timeMs: Date.now() - startedAt.current,
    }).then(r => {
      // The stored ★ never changes; the sheet shows it only when this solve was clean too.
      if (alive.current) setFirstTryCorrect(r.firstTryCorrect && wrongTries.current === 0 && !usedHint.current)
    })
      .catch(err => console.error('progress save failed', err))
  }
  const wrong = () => {
    wrongTries.current += 1
    markOnce()
    playSound('illegal', sound)
  }

  const play = useCallback((label: string) => {
    if (phaseRef.current !== 'play' || p.type !== 'goal') return
    const j = judgeMove(p, label)
    const point = parsePoint(label, p.size)
    if (j.kind === 'illegal') {
      clearTimers()
      setIllegal({ point, message: illegalMessage(j.reason) })
      later(ILLEGAL_MS, () => setIllegal(null))
      return
    }
    setIllegal(null)
    setState(j.state)
    if (j.kind === 'correct') { setNumbers([]); solved(); return }

    wrong()
    toPhase('replay')
    setNumbers([{ point, n: 1 }])
    const ref = p.refutations?.[label]
    if (!ref) {
      setMessage(TRY_AGAIN)
      later(WRONG_HOLD_MS, reset)
      return
    }
    let s = j.state
    ref.moves.forEach((m, i) => later(REPLAY_STEP_MS * (i + 1), () => {
      const q = parsePoint(m, p.size)
      const r = playMove(s, q)
      if (!r.ok) return
      s = r.state
      setState(s)
      setNumbers(ns => [...ns, { point: q, n: i + 2 }])
      if (i === ref.moves.length - 1) setMessage(ref.say)
    }))
    later(REPLAY_STEP_MS * ref.moves.length + REPLAY_HOLD_MS, reset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, profileId, sound])

  const choose = useCallback((i: number) => {
    if (phaseRef.current !== 'play' || p.type !== 'choice') return
    if (i === p.answer) { solved(); return }
    wrong()
    clearTimers()
    setWrongChoice(i)
    setMessage(TRY_AGAIN)
    later(WRONG_HOLD_MS, () => { setWrongChoice(null); setMessage(null) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, profileId, sound])

  const hint = useCallback(() => {
    if (phaseRef.current === 'solved') return
    usedHint.current = true
    markOnce()
    setHintLevel(h => (h === 0 ? 1 : 2))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, profileId])

  const restart = useCallback(() => {
    if (phaseRef.current === 'solved') return
    clearTimers()
    reset()
    setIllegal(null)
    setHintLevel(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { state, phase, message, hintLevel, numbers, illegal, wrongChoice, firstTryCorrect, play, choose, hint, restart }
}
