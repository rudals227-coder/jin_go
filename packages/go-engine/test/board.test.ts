import { createGame, getGroup, getAllGroups, parsePoint, pointToLabel, opponent, boardKey } from '@engine';

describe('board', () => {
  it('creates an empty board with black to play', () => {
    const g = createGame({ size: 5 });
    expect(g.board.flat().every(c => c === 0)).toBe(true);
    expect(g.toPlay).toBe(1);
    expect(g.captures).toEqual({ 1: 0, 2: 0 });
    expect(g.prevBoardKey).toBeNull();
    expect(g.lastMove).toBeNull();
    expect(g.consecutivePasses).toBe(0);
  });
  it('finds a connected group and its unique liberties', () => {
    const g = createGame({ size: 5, black: ['b2', 'c2'] });
    const grp = getGroup(g.board, parsePoint('b2', 5))!;
    expect(grp.stones).toHaveLength(2);
    expect(grp.liberties.map(p => pointToLabel(p, 5)).sort()).toEqual(['a2', 'b1', 'b3', 'c1', 'c3', 'd2']);
  });
  it('corner stone has two liberties', () => {
    const g = createGame({ size: 5, white: ['a1'] });
    expect(getGroup(g.board, parsePoint('a1', 5))!.liberties).toHaveLength(2);
  });
  it('returns null for empty point; lists all groups', () => {
    const g = createGame({ size: 5, black: ['a1', 'c3'], white: ['e5'] });
    expect(getGroup(g.board, parsePoint('b1', 5))).toBeNull();
    expect(getAllGroups(g.board)).toHaveLength(3);
  });
  it('opponent swaps colors; boardKey distinguishes positions', () => {
    expect(opponent(1)).toBe(2);
    expect(opponent(2)).toBe(1);
    const a = createGame({ size: 5, black: ['a1'] });
    const b = createGame({ size: 5, white: ['a1'] });
    expect(boardKey(a.board)).not.toBe(boardKey(b.board));
  });
  it('honors toPlay', () => {
    expect(createGame({ size: 5, toPlay: 2 }).toPlay).toBe(2);
  });
});
