import { db, type GameSetup } from './db';
import {
  addGameRecord, clearCurrentGame, createProfile, deleteProfile, familyRecords, getAppSettings, headToHead,
  listProfiles, loadCurrentGame, loadResumableGame, renameProfile,
  saveCurrentGame, setProfileAvatar, updateAppSettings,
} from './repo';

beforeEach(() => db.delete().then(() => db.open()));

const mk = (b: string, w: string): GameSetup => ({
  kind: 'capture', size: 5, blackProfileId: b, whiteProfileId: w, targets: { 1: 1, 2: 1 },
  allowUndo: true, display: { atari: true, liberties: false, lastMove: true },
});

it('creates up to 5 profiles and rejects the 6th', async () => {
  for (let i = 0; i < 5; i++) await createProfile(`p${i}`, '🐯');
  await expect(createProfile('p6', '🐯')).rejects.toMatchObject({ code: 'limit' });
  expect(await listProfiles()).toHaveLength(5);
});
it('rejects blank names and trims', async () => {
  await expect(createProfile('   ', '🐯')).rejects.toMatchObject({ code: 'empty-name' });
  expect((await createProfile('  준호 ', '🐯')).name).toBe('준호');
});
it('renames with trim and rejects blank', async () => {
  const p = await createProfile('a', '🐯');
  await renameProfile(p.id, '  새이름 ');
  expect((await listProfiles())[0].name).toBe('새이름');
  await expect(renameProfile(p.id, ' ')).rejects.toMatchObject({ code: 'empty-name' });
});
it('lists profiles by createdAt ascending', async () => {
  const a = await createProfile('a', '🐯');
  await db.profiles.update(a.id, { createdAt: 100 });
  const b = await createProfile('b', '🐻');
  await db.profiles.update(b.id, { createdAt: 50 });
  expect((await listProfiles()).map((p) => p.name)).toEqual(['b', 'a']);
});
it('deleting a player of the current game clears it and their records', async () => {
  const a = await createProfile('아이', '🐯'); const b = await createProfile('아빠', '🐻');
  const setup = mk(a.id, b.id);
  await saveCurrentGame(setup, ['c3']);
  await addGameRecord({ setup, moves: ['c3'], winner: 1, reason: 'capture', playedAt: 1 });
  await deleteProfile(a.id);
  expect(await loadCurrentGame()).toBeUndefined();
  expect(await headToHead(a.id, b.id)).toEqual({ aWins: 0, bWins: 0 });
  expect(await listProfiles()).toHaveLength(1);
  expect(await db.games.count()).toBe(0);
});
it('deleting a non-participant keeps the current game and removes own settings/progress/attempts', async () => {
  const a = await createProfile('a', '🐯'); const b = await createProfile('b', '🐻'); const c = await createProfile('c', '🦊');
  await saveCurrentGame(mk(a.id, b.id), []);
  await db.profileSettings.put({ profileId: c.id, atari: 'auto', liberties: 'auto' });
  await db.progress.put({ profileId: c.id, puzzleId: 'x', solved: false, firstTryCorrect: false, solvedAt: null });
  await db.attempts.add({ profileId: c.id, puzzleId: 'x', correct: true, wrongTries: 0, usedHint: false, timeMs: 1, playedAt: 1 });
  await deleteProfile(c.id);
  expect(await loadCurrentGame()).toBeDefined();
  expect(await db.profileSettings.count()).toBe(0);
  expect(await db.progress.count()).toBe(0);
  expect(await db.attempts.count()).toBe(0);
});
it('counts head-to-head wins regardless of color', async () => {
  const a = await createProfile('a', '🐯'); const b = await createProfile('b', '🐻'); const c = await createProfile('c', '🦊');
  const rec = (blk: string, wht: string, winner: 1 | 2) =>
    addGameRecord({ setup: mk(blk, wht), moves: [], winner, reason: 'capture', playedAt: 1 });
  await rec(a.id, b.id, 1); // a wins as black
  await rec(b.id, a.id, 2); // a wins as white
  await rec(b.id, a.id, 1); // b wins as black
  await rec(a.id, c.id, 1); // other pairing, ignored
  expect(await headToHead(a.id, b.id)).toEqual({ aWins: 2, bWins: 1 });
  expect(await headToHead(b.id, a.id)).toEqual({ aWins: 1, bWins: 2 });
});
it('app settings default and patch', async () => {
  expect((await getAppSettings()).doubleTap).toBe(false);
  expect((await updateAppSettings({ sound: false })).sound).toBe(false);
  expect((await getAppSettings()).sound).toBe(false);
});
it('saves, loads and clears the current game with updatedAt', async () => {
  const before = Date.now();
  await saveCurrentGame(mk('a', 'b'), ['c3']);
  const g = await loadCurrentGame();
  expect(g?.moves).toEqual(['c3']);
  expect(g!.updatedAt).toBeGreaterThanOrEqual(before);
  await clearCurrentGame();
  expect(await loadCurrentGame()).toBeUndefined();
});

it('creates profiles where crypto.randomUUID is missing (plain http on the LAN)', async () => {
  const original = crypto.randomUUID
  Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
  try {
    const a = await createProfile('아이', '🐯')
    const b = await createProfile('아빠', '🐻')
    expect(a.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(a.id).not.toBe(b.id)
  } finally {
    Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true })
  }
})

it('changes a profile avatar', async () => {
  const p = await createProfile('아이', '🐯')
  await setProfileAvatar(p.id, '🦊')
  expect((await listProfiles())[0].avatar).toBe('🦊')
})

it('drops a saved game whose moves cannot be replayed', async () => {
  await saveCurrentGame(mk('a', 'b'), ['c3', 'c3']);
  expect(await loadResumableGame()).toEqual({ game: null, dropped: true });
  expect(await loadCurrentGame()).toBeUndefined();
  await saveCurrentGame(mk('a', 'b'), ['c3', 'z9']);
  expect((await loadResumableGame()).dropped).toBe(true);
});

it('keeps a readable saved game', async () => {
  await saveCurrentGame(mk('a', 'b'), ['c3', 'c2']);
  const r = await loadResumableGame();
  expect(r.dropped).toBe(false);
  expect(r.game?.moves).toEqual(['c3', 'c2']);
  expect(await loadResumableGame()).toMatchObject({ dropped: false });
  await clearCurrentGame();
  expect(await loadResumableGame()).toEqual({ game: null, dropped: false });
});

describe('family records', () => {
  const rec = (blk: string, wht: string, winner: 1 | 2, reason: 'capture' | 'resign' = 'capture', targets = { 1: 1, 2: 1 }) =>
    addGameRecord({ setup: { ...mk(blk, wht), targets }, moves: [], winner, reason, playedAt: 1 });

  it('head-to-head skips resignations and self-play', async () => {
    await rec('a', 'b', 1);
    await rec('a', 'b', 2, 'resign');
    await rec('a', 'a', 1);
    expect(await headToHead('a', 'b')).toEqual({ aWins: 1, bWins: 0 });
  });

  it('familyRecords counts wins and losses per person and per pair', async () => {
    await rec('a', 'b', 1);           // a beats b
    await rec('b', 'a', 1);           // b beats a
    await rec('c', 'a', 2);           // a beats c as white
    await rec('a', 'c', 2, 'resign'); // ignored
    await rec('b', 'b', 1);           // ignored
    const r = await familyRecords();
    expect(r.totals).toEqual({ a: { wins: 2, losses: 1 }, b: { wins: 1, losses: 1 }, c: { wins: 0, losses: 1 } });
    expect(r.vs.a.b).toEqual({ wins: 1, losses: 1 });
    expect(r.vs.b.a).toEqual({ wins: 1, losses: 1 });
    expect(r.vs.a.c).toEqual({ wins: 1, losses: 0 });
    expect(r.vs.c.a).toEqual({ wins: 0, losses: 1 });
  });

  it('familyRecords counts handicap games', async () => {
    await rec('a', 'b', 1, 'capture', { 1: 1, 2: 8 });
    expect((await familyRecords()).totals.a).toEqual({ wins: 1, losses: 0 });
  });
});
