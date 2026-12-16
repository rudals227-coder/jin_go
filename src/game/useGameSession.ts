import { useCallback, useMemo, useRef, useState } from 'react';
import {
  captureWinner, getAllGroups, playMove, pointToLabel, replay,
  type Color, type GameState, type IllegalReason, type Point,
} from '@engine';
import type { GameSetup } from '../lib/storage/db';
import { addGameRecord, clearCurrentGame, saveCurrentGame } from '../lib/storage/repo';

export interface GameSession {
  state: GameState; moves: string[];
  winner: Color | null; endReason: 'capture' | null;
  lastIllegal: { point: Point; reason: IllegalReason } | null;
  lastCaptured: Point[];                      // 직전 수로 따낸 돌(효과음·연출용)
  atariGroups: Point[][];                     // setup.display.atari가 켜졌을 때만 채움
  play(p: Point): void;
  saveFailed: boolean;                        // 마지막 저장이 실패했으면 true, 다음 저장이 성공하면 false
  whenSaved(): Promise<void>;                 // 대기 중인 저장이 모두 끝나면 resolve
}

interface SessionData {
  moves: string[];
  winner: Color | null;
  endReason: 'capture' | null;
  lastIllegal: GameSession['lastIllegal'];
  lastCaptured: Point[];
}

export function useGameSession(setup: GameSetup, initialMoves: string[] = []): GameSession {
  const [data, setData] = useState<SessionData>(() => ({
    moves: initialMoves, winner: null, endReason: null, lastIllegal: null, lastCaptured: [],
  }));
  // The ref mirrors the latest data so several calls inside one render see each other's effects.
  const dataRef = useRef(data);
  const setupRef = useRef(setup);
  setupRef.current = setup;
  // Writes run in order, so a save queued before the game ended cannot land after the clear.
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const [saveFailed, setSaveFailed] = useState(false);

  const commit = (next: SessionData) => {
    dataRef.current = next;
    setData(next);
  };
  const enqueue = (op: () => Promise<unknown>) => {
    writes.current = writes.current.then(op).then(
      () => setSaveFailed(false),
      err => { console.error('game save failed', err); setSaveFailed(true); },
    );
  };
  const finish = (moves: string[], winner: Color) => {
    const s = setupRef.current;
    enqueue(async () => {
      await addGameRecord({ setup: s, moves, winner, reason: 'capture', playedAt: Date.now() });
      await clearCurrentGame();
    });
  };

  const state = useMemo(() => replay(setup.size, data.moves), [setup.size, data.moves]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const play = useCallback((p: Point) => {
    const cur = dataRef.current;
    if (cur.winner) return;
    const r = playMove(stateRef.current, p);
    if (!r.ok) {
      commit({ ...cur, lastIllegal: { point: p, reason: r.reason } });
      return;
    }
    const s = setupRef.current;
    const moves = [...cur.moves, pointToLabel(p, s.size)];
    stateRef.current = r.state;
    const winner = captureWinner(r.state, s.targets);
    commit({
      moves, lastIllegal: null, lastCaptured: r.captured,
      winner, endReason: winner ? 'capture' : null,
    });
    if (winner) finish(moves, winner);
    else enqueue(() => saveCurrentGame(s, moves));
  }, []);

  const atariGroups = useMemo(
    () => (setup.display.atari
      ? getAllGroups(state.board).filter(g => g.liberties.length === 1).map(g => g.stones)
      : []),
    [setup.display.atari, state.board],
  );

  const whenSaved = useCallback(() => writes.current.then(() => undefined), []);

  return { state, ...data, atariGroups, play, saveFailed, whenSaved };
}
