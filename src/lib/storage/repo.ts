import { replay } from '@engine';
import {
  db, type AppSettings, type CurrentGame, type DisplayMode, type GameRecord, type GameSetup, type Profile,
  type ProfileSettings, type Progress,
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

const DEFAULT_SETTINGS: AppSettings = {
  id: 'app', sound: true, doubleTap: false, installGuideDismissed: false,
  lastProfileId: null, lastGameSetup: null,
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

export async function headToHead(a: string, b: string): Promise<{ aWins: number; bWins: number }> {
  let aWins = 0;
  let bWins = 0;
  if (a === b) return { aWins, bWins };
  const all = await db.games.toArray();
  for (const g of all) {
    const { blackProfileId: bl, whiteProfileId: wh } = g.setup;
    if (!((bl === a && wh === b) || (bl === b && wh === a))) continue;
    const winnerId = g.winner === 1 ? bl : wh;
    if (winnerId === a) aWins++;
    else bWins++;
  }
  return { aWins, bWins };
}

export function listProgress(profileId: string): Promise<Progress[]> {
  return db.progress.where('profileId').equals(profileId).toArray();
}

/** Records that this puzzle was tried (wrong move or hint) so a later solve gets no star. */
export async function markTried(profileId: string, puzzleId: string): Promise<void> {
  await db.transaction('rw', db.progress, async () => {
    if (await db.progress.get([profileId, puzzleId])) return;
    await db.progress.add({ profileId, puzzleId, solved: false, firstTryCorrect: false, solvedAt: null });
  });
}

export async function recordSolve(
  profileId: string, puzzleId: string, a: { wrongTries: number; usedHint: boolean; timeMs: number },
): Promise<{ firstTryCorrect: boolean }> {
  return db.transaction('rw', db.progress, db.attempts, async () => {
    const now = Date.now();
    const prev = await db.progress.get([profileId, puzzleId]);
    const firstTryCorrect = prev ? prev.firstTryCorrect : !a.usedHint && a.wrongTries === 0;
    await db.progress.put({ profileId, puzzleId, solved: true, firstTryCorrect, solvedAt: now });
    await db.attempts.add({ profileId, puzzleId, correct: true, ...a, playedAt: now });
    return { firstTryCorrect };
  });
}

export async function getProfileSettings(profileId: string): Promise<ProfileSettings> {
  return (await db.profileSettings.get(profileId)) ?? { profileId, atari: 'auto', liberties: 'auto' };
}

export async function setProfileDisplay(
  profileId: string, key: 'atari' | 'liberties', mode: DisplayMode,
): Promise<void> {
  // One transaction, so two quick taps on different rows cannot both read the old row.
  await db.transaction('rw', db.profileSettings, async () => {
    const cur = await getProfileSettings(profileId);
    await db.profileSettings.put({ ...cur, [key]: mode });
  });
}
