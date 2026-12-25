import Dexie, { type Table } from 'dexie';
import type { Color } from '@engine';

export type DisplayMode = 'auto' | 'on' | 'off';
export interface Profile { id: string; name: string; avatar: string; createdAt: number }
export interface ProfileSettings { profileId: string; atari: DisplayMode; liberties: DisplayMode }
export interface GameSetup {
  kind: 'capture'; size: 5 | 7 | 9 | 13; blackProfileId: string; whiteProfileId: string;
  targets: Record<Color, number>; allowUndo: boolean;
  display: { atari: boolean; liberties: boolean; lastMove: boolean };
}
/** How the game screen is turned; see src/game/screenTurn.ts. */
export interface ScreenTurn { turn: number; locked: boolean }
export interface AppSettings {
  id: 'app'; sound: boolean; doubleTap: boolean; installGuideDismissed: boolean;
  lastProfileId: string | null; lastGameSetup: GameSetup | null;
  screenTurn: ScreenTurn;
}
export interface CurrentGame { id: 'current'; setup: GameSetup; moves: string[]; updatedAt: number }
export interface GameRecord {
  id?: number; setup: GameSetup; moves: string[]; winner: Color;
  reason: 'capture' | 'resign'; playedAt: number;
}
// The practice feature was removed. profileSettings, progress and attempts stay in the schema so
// existing databases open without a migration; only deleteProfile still touches them (cleanup).
/** One row per profile and puzzle, made at the first wrong move, hint or solve. */
export interface Progress {
  profileId: string; puzzleId: string; solved: boolean;
  /** Solved with the very first move (or choice) on this puzzle, without a hint. Never changes once set. */
  firstTryCorrect: boolean; solvedAt: number | null;
}
/** One row per solve; wrong moves are counted, not logged. */
export interface Attempt {
  id?: number; profileId: string; puzzleId: string; correct: true;
  wrongTries: number; usedHint: boolean; timeMs: number; playedAt: number;
}

class BadukDB extends Dexie {
  profiles!: Table<Profile, string>;
  profileSettings!: Table<ProfileSettings, string>;
  appSettings!: Table<AppSettings, 'app'>;
  currentGame!: Table<CurrentGame, 'current'>;
  games!: Table<GameRecord, number>;
  progress!: Table<Progress, [string, string]>;
  attempts!: Table<Attempt, number>;

  constructor() {
    super('baduk');
    this.version(1).stores({
      profiles: 'id',
      profileSettings: 'profileId',
      appSettings: 'id',
      currentGame: 'id',
      games: '++id, playedAt, setup.blackProfileId, setup.whiteProfileId',
      progress: '[profileId+puzzleId], profileId',
      attempts: '++id, profileId, puzzleId',
    });
  }
}

export const db = new BadukDB();
