import {
  correctPoints, getAllGroups, getGroup, judgeMove, libertyCount, parsePoint, pass, playMove, puzzleStart,
  type GameState, type Point, type Puzzle,
} from '@engine'
import { STAGES, stageOf, stageProgress } from './puzzles'

const all: Puzzle[] = STAGES.flatMap(s => s.puzzles)

/** Every position one move away for the side to play, passing included. */
function replies(s: GameState): GameState[] {
  const out = [pass(s)]
  for (let y = 0; y < s.size; y++) for (let x = 0; x < s.size; x++) {
    const r = playMove(s, { x, y })
    if (r.ok) out.push(r.state)
  }
  return out
}

/**
 * The group on `at` (owned by the side not to play) still gets to 3+ liberties after any chasing move.
 * This is one move deeper than the judge reads: it catches "escapes" that die on the edge two moves
 * later, which a child would learn as a real escape.
 */
function holdsUnderChase(s: GameState, at: Point): boolean {
  const owner = s.board[at.y][at.x]
  return replies(s).every(c => c.board[at.y][at.x] === owner &&
    replies(c).some(d => {
      const g = getGroup(d.board, at)
      return !!g && g.color === owner && g.liberties.length >= 3
    }))
}

describe('stages', () => {
  it('has 15 puzzles in stage 1, 12 in stage 2 and none in 3-5', () => {
    expect(STAGES.map(s => s.puzzles.length)).toEqual([15, 12, 0, 0, 0])
    expect(STAGES.map(s => s.stage)).toEqual([1, 2, 3, 4, 5])
  })
  it('uses unique ids that follow s<stage>-<nn>', () => {
    expect(new Set(all.map(p => p.id)).size).toBe(all.length)
    for (const s of STAGES) s.puzzles.forEach((p, i) =>
      expect(p.id).toBe(`s${s.stage}-${String(i + 1).padStart(2, '0')}`))
  })
  it('finds a stage by number', () => {
    expect(stageOf(2)?.name).toBe('연결과 끊기')
    expect(stageOf(9)).toBeUndefined()
  })
})

describe('stageProgress', () => {
  const s1 = STAGES[0]
  it('counts only this stage\'s ids and finds the first unsolved', () => {
    const done = new Set(['s1-01', 's1-02', 's1-03', 's1-04', 's1-05', 's1-99', 's2-01'])
    expect(stageProgress(s1, done)).toEqual({ solved: 5, total: 15, next: 6 })
  })
  it('skips solved puzzles out of order', () => {
    expect(stageProgress(s1, new Set(['s1-01', 's1-03'])).next).toBe(2)
  })
  it('has no next puzzle when all are solved', () => {
    expect(stageProgress(s1, new Set(s1.puzzles.map(p => p.id)))).toEqual({ solved: 15, total: 15, next: null })
  })
})

for (const p of all) {
  describe(p.id, () => {
    const start = puzzleStart(p)
    const on = (l: string) => { const q = parsePoint(l, p.size); return start.board[q.y][q.x] }

    it('places stones on the board without overlap or dead groups', () => {
      const labels = [...p.setup.black, ...p.setup.white]
      expect(new Set(labels).size).toBe(labels.length)
      labels.forEach(l => expect(() => parsePoint(l, p.size)).not.toThrow())
      expect(getAllGroups(start.board).every(g => g.liberties.length > 0)).toBe(true)
      expect(p.mission.length).toBeGreaterThan(0)
    })

    it('points hints at stones', () => {
      expect(p.hint.focus.length).toBeGreaterThan(0)
      p.hint.focus.forEach(l => expect(on(l)).not.toBe(0))
    })

    if (p.type === 'goal') {
      it('lists exactly the points the engine accepts', () => {
        expect(p.answers.length).toBeGreaterThan(0)
        expect(correctPoints(p)).toEqual([...p.answers].sort())
        expect(p.success.length).toBeGreaterThan(0)
      })
      if (p.goal.kind === 'escape' || p.goal.kind === 'cut') {
        it('leaves the escaped or cutting stone alive after one more chase', () => {
          for (const a of p.answers) {
            const j = judgeMove(p, a)
            if (j.kind !== 'correct') continue
            const at = p.goal.kind === 'escape' ? parsePoint(p.goal.stones[0], p.size) : parsePoint(a, p.size)
            expect(holdsUnderChase(j.state, at), a).toBe(true)
          }
        })
      }
      it('only says a stone escaped when it really did', () => {
        for (const [wrong, r] of Object.entries(p.refutations ?? {})) {
          if (!r.say.includes('도망')) continue
          const j = judgeMove(p, wrong)
          if (j.kind !== 'wrong') continue
          let st = j.state
          for (const m of r.moves) { const res = playMove(st, parsePoint(m, p.size)); if (res.ok) st = res.state }
          expect(holdsUnderChase(st, parsePoint(r.moves[r.moves.length - 1], p.size)), `${wrong}: ${r.say}`).toBe(true)
        }
      })
      it('refutes only wrong moves, with legal follow-ups', () => {
        for (const [wrong, r] of Object.entries(p.refutations ?? {})) {
          const j = judgeMove(p, wrong)
          expect(j.kind).toBe('wrong')
          if (j.kind !== 'wrong') continue
          let s = j.state
          for (const m of r.moves) {
            const res = playMove(s, parsePoint(m, p.size))
            expect(res.ok, `${wrong} → ${m}`).toBe(true)
            if (res.ok) s = res.state
          }
          expect(r.moves.length).toBeGreaterThan(0)
          expect(r.say.length).toBeGreaterThan(0)
        }
      })
    } else {
      it('has a valid answer among at most 4 options', () => {
        expect(p.options.length).toBeGreaterThanOrEqual(2)
        expect(p.options.length).toBeLessThanOrEqual(4)
        expect(p.answer).toBeGreaterThanOrEqual(0)
        expect(p.answer).toBeLessThan(p.options.length)
        if (p.verify) expect(p.options[p.answer]).toBe(String(libertyCount(start, p.verify.stone)))
      })
    }
  })
}

it('gives at least half of the goal puzzles a refutation', () => {
  const goals = all.filter(p => p.type === 'goal')
  expect(goals.filter(p => Object.keys(p.refutations ?? {}).length > 0).length * 2).toBeGreaterThanOrEqual(goals.length)
})
