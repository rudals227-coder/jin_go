import type { Puzzle } from '@engine'
import stage1 from '../../data/puzzles/stage1.json'
import stage2 from '../../data/puzzles/stage2.json'

export interface StageInfo {
  stage: 1 | 2 | 3 | 4 | 5
  name: string
  blurb: string
  puzzles: Puzzle[]
}

// JSON literals widen to string; src/practice/puzzles.test.ts checks every puzzle against the engine.
export const STAGES: StageInfo[] = [
  { stage: 1, name: '단수', blurb: '한 수로 잡기 · 도망치기', puzzles: stage1 as Puzzle[] },
  { stage: 2, name: '연결과 끊기', blurb: '잇기 · 끊기', puzzles: stage2 as Puzzle[] },
  { stage: 3, name: '축과 장문', blurb: '도망가는 돌 잡기', puzzles: [] },
  { stage: 4, name: '사활', blurb: '살리기 · 죽이기', puzzles: [] },
  { stage: 5, name: '9줄 실전', blurb: '큰 자리 · 집 세기', puzzles: [] },
]

export function stageOf(n: number): StageInfo | undefined {
  return STAGES.find(s => s.stage === n)
}

/** Solved count over this stage's puzzles only, and the first unsolved puzzle number (1-based). */
export function stageProgress(stage: StageInfo, done: Set<string>): { solved: number; total: number; next: number | null } {
  const idx = stage.puzzles.findIndex(p => !done.has(p.id))
  return {
    solved: stage.puzzles.filter(p => done.has(p.id)).length,
    total: stage.puzzles.length,
    next: idx < 0 ? null : idx + 1,
  }
}
