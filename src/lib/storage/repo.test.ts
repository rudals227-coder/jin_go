import { db, type GameSetup } from './db';
import {
  addGameRecord, clearCurrentGame, createProfile, deleteProfile, getAppSettings, headToHead,
  getProfileSettings, listProfiles, listProgress, loadCurrentGame, loadResumableGame, markTried, recordSolve, renameProfile,
  saveCurrentGame, setProfileAvatar, setProfileDisplay, updateAppSettings,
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

describe('puzzle progress', () => {
  const solve = (pid: string, puz: string, wrongTries = 0, usedHint = false) =>
    recordSolve(pid, puz, { wrongTries, usedHint, timeMs: 1000 });

  it('stars a first solve without hints or wrong moves', async () => {
    expect(await solve('a', 's1-01')).toEqual({ firstTryCorrect: true });
    expect(await listProgress('a')).toMatchObject([{ puzzleId: 's1-01', solved: true, firstTryCorrect: true }]);
    expect((await listProgress('a'))[0].solvedAt).toEqual(expect.any(Number));
  });
  it('does not star a puzzle that was tried before', async () => {
    await markTried('a', 's1-01');
    expect(await listProgress('a')).toMatchObject([{ solved: false, firstTryCorrect: false, solvedAt: null }]);
    expect(await solve('a', 's1-01')).toEqual({ firstTryCorrect: false });
  });
  it('does not star a solve with a hint or a wrong move', async () => {
    expect(await solve('a', 's1-01', 0, true)).toEqual({ firstTryCorrect: false });
    expect(await solve('a', 's1-02', 2)).toEqual({ firstTryCorrect: false });
  });
  it('keeps the first result on later solves and logs every solve', async () => {
    await solve('a', 's1-01');
    expect(await solve('a', 's1-01', 3, true)).toEqual({ firstTryCorrect: true });
    expect(await db.attempts.where('puzzleId').equals('s1-01').count()).toBe(2);
    const a = await db.attempts.toArray();
    expect(a[1]).toMatchObject({ profileId: 'a', correct: true, wrongTries: 3, usedHint: true, timeMs: 1000 });
  });
  it('never overwrites a solved row when marking tried', async () => {
    await solve('a', 's1-01');
    await markTried('a', 's1-01');
    expect(await listProgress('a')).toMatchObject([{ solved: true, firstTryCorrect: true }]);
  });
  it('keeps progress per profile', async () => {
    await solve('a', 's1-01');
    expect(await listProgress('b')).toEqual([]);
  });
});

describe('profile display settings', () => {
  it('defaults to auto and saves a choice', async () => {
    expect(await getProfileSettings('a')).toEqual({ profileId: 'a', atari: 'auto', liberties: 'auto' });
    await setProfileDisplay('a', 'atari', 'off');
    await setProfileDisplay('a', 'liberties', 'on');
    expect(await getProfileSettings('a')).toEqual({ profileId: 'a', atari: 'off', liberties: 'on' });
    expect(await getProfileSettings('b')).toMatchObject({ atari: 'auto' });
  });
  it('keeps both choices when two are saved at once', async () => {
    await Promise.all([setProfileDisplay('a', 'atari', 'off'), setProfileDisplay('a', 'liberties', 'on')]);
    expect(await getProfileSettings('a')).toEqual({ profileId: 'a', atari: 'off', liberties: 'on' });
  });
});

it('deletes puzzle progress with the profile', async () => {
  const p = await createProfile('아이', '🐯');
  await recordSolve(p.id, 's1-01', { wrongTries: 0, usedHint: false, timeMs: 1 });
  await setProfileDisplay(p.id, 'atari', 'on');
  await deleteProfile(p.id);
  expect(await listProgress(p.id)).toEqual([]);
  expect(await db.attempts.count()).toBe(0);
  expect(await getProfileSettings(p.id)).toMatchObject({ atari: 'auto' });
});
