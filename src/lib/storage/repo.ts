import { replay } from '@engine';
import {
  db, type AppSettings, type CurrentGame, type GameRecord, type GameSetup, type Profile,
} from './db';

export const MAX_PROFILES = 5;

/** UUID v4. crypto.randomUUID exists only in secure contexts, so plain http (LAN testing) falls back. */
function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export class ProfileError extends Error {
  code: 'limit' | 'empty-name';
  constructor(code: 'limit' | 'empty-name') {
    super(code === 'limit' ? `At most ${MAX_PROFILES} profiles` : 'Name must not be empty');
    this.name = 'ProfileError';
    this.code = code;
  }
}

export async function listProfiles(): Promise<Profile[]> {
  const all = await db.profiles.toArray();
  return all.sort((x, y) => x.createdAt - y.createdAt);
}

export async function createProfile(name: string, avatar: string): Promise<Profile> {
  const trimmed = name.trim();
  if (!trimmed) throw new ProfileError('empty-name');
  return db.transaction('rw', db.profiles, async () => {
    if ((await db.profiles.count()) >= MAX_PROFILES) throw new ProfileError('limit');
    const profile: Profile = { id: newId(), name: trimmed, avatar, createdAt: Date.now() };
    await db.profiles.add(profile);
    return profile;
  });
}

export async function renameProfile(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new ProfileError('empty-name');
  await db.profiles.update(id, { name: trimmed });
}

export async function setProfileAvatar(id: string, avatar: string): Promise<void> {
  await db.profiles.update(id, { avatar });
}

export async function deleteProfile(id: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.profiles, db.profileSettings, db.progress, db.attempts, db.games, db.currentGame],
    async () => {
      await db.profiles.delete(id);
      await db.profileSettings.delete(id);
      await db.progress.where('profileId').equals(id).delete();
      await db.attempts.where('profileId').equals(id).delete();
      await db.games.where('setup.blackProfileId').equals(id).delete();
      await db.games.where('setup.whiteProfileId').equals(id).delete();
      const cur = await db.currentGame.get('current');
      if (cur && (cur.setup.blackProfileId === id || cur.setup.whiteProfileId === id)) {
        await db.currentGame.delete('current');
      }
    },
  );
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app', sound: true, doubleTap: false, installGuideDismissed: false,
  lastProfileId: null, lastGameSetup: null,
  screenTurn: { turn: 0, locked: true },
};

export async function getAppSettings(): Promise<AppSettings> {
  return { ...DEFAULT_SETTINGS, ...(await db.appSettings.get('app')) };
}

export async function updateAppSettings(
  patch: Partial<Omit<AppSettings, 'id'>>,
): Promise<AppSettings> {
  return db.transaction('rw', db.appSettings, async () => {
    const next: AppSettings = { ...(await getAppSettings()), ...patch, id: 'app' };
    await db.appSettings.put(next);
    return next;
  });
}

export async function saveCurrentGame(setup: GameSetup, moves: string[]): Promise<void> {
  const rec: CurrentGame = { id: 'current', setup, moves, updatedAt: Date.now() };
  await db.currentGame.put(rec);
}

export function loadCurrentGame(): Promise<CurrentGame | undefined> {
  return db.currentGame.get('current');
}

/** The saved game, or null if there is none or its moves no longer replay (it is then deleted). */
export async function loadResumableGame(): Promise<{ game: CurrentGame | null; dropped: boolean }> {
  const game = await loadCurrentGame();
  if (!game) return { game: null, dropped: false };
  try {
    replay(game.setup.size, game.moves);
    return { game, dropped: false };
  } catch {
    await clearCurrentGame();
    return { game: null, dropped: true };
  }
}

export async function clearCurrentGame(): Promise<void> {
  await db.currentGame.delete('current');
}

export async function addGameRecord(r: Omit<GameRecord, 'id'>): Promise<void> {
  await db.games.add(r);
}

export interface Tally { wins: number; losses: number }
/** totals[id] is a person's overall record; vs[a][b] is a's record against b. */
export interface FamilyRecords { totals: Record<string, Tally>; vs: Record<string, Record<string, Tally>> }

/** Resignations and games against yourself do not count; handicap games and every board size do. */
function counted(g: GameRecord): boolean {
  return g.reason !== 'resign' && g.setup.blackProfileId !== g.setup.whiteProfileId;
}
const winnerAndLoser = (g: GameRecord) => {
  const { blackProfileId: b, whiteProfileId: w } = g.setup;
  return g.winner === 1 ? [b, w] : [w, b];
};

export async function headToHead(a: string, b: string): Promise<{ aWins: number; bWins: number }> {
  let aWins = 0;
  let bWins = 0;
  for (const g of await db.games.toArray()) {
    if (!counted(g)) continue;
    const [win, lose] = winnerAndLoser(g);
    if (win === a && lose === b) aWins++;
    else if (win === b && lose === a) bWins++;
  }
  return { aWins, bWins };
}

export async function familyRecords(): Promise<FamilyRecords> {
  const totals: Record<string, Tally> = {};
  const vs: Record<string, Record<string, Tally>> = {};
  const tally = (m: Record<string, Tally>, id: string) => (m[id] ??= { wins: 0, losses: 0 });
  for (const g of await db.games.toArray()) {
    if (!counted(g)) continue;
    const [win, lose] = winnerAndLoser(g);
    tally(totals, win).wins++;
    tally(totals, lose).losses++;
    tally((vs[win] ??= {}), lose).wins++;
    tally((vs[lose] ??= {}), win).losses++;
  }
  return { totals, vs };
}
