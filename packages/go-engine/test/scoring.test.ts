import { createGame, parsePoint, scoreKorean, territoryMap } from '@engine';

const wall = (cols: string[]) => cols.flatMap(c => [1, 2, 3, 4, 5].map(r => c + r));

describe('scoreKorean', () => {
  it('counts territory with komi', () => {
    const s = createGame({ size: 5, black: wall(['c']), white: wall(['d']) });
    const r = scoreKorean(s, [], 0.5);
    expect(r.black).toEqual({ territory: 10, captures: 0, dead: 0, komi: 0, total: 10 });
    expect(r.white).toEqual({ territory: 5, captures: 0, dead: 0, komi: 0.5, total: 5.5 });
    expect(r.winner).toBe(1);
    expect(r.margin).toBe(4.5);
  });
  it('removes dead stones, adds them as prisoners and their point as territory', () => {
    const s = createGame({ size: 5, black: wall(['c']), white: [...wall(['d']), 'a1'] });
    const r = scoreKorean(s, [parsePoint('a1', 5)], 0.5);
    expect(r.black.territory).toBe(10);
    expect(r.black.dead).toBe(1);
    expect(r.black.total).toBe(11);
  });
  it('adds captured stones from play', () => {
    const s = { ...createGame({ size: 5, black: wall(['c']), white: wall(['d']) }), captures: { 1: 2, 2: 1 } as const };
    const r = scoreKorean(s, [], 0.5);
    expect(r.black.total).toBe(12);
    expect(r.white.total).toBe(6.5);
  });
  it('neutral points touching both colors belong to nobody', () => {
    const s = createGame({ size: 5, black: wall(['c']), white: wall(['e']) });
    const r = scoreKorean(s, [], 0);
    expect(r.black.territory).toBe(10);
    expect(r.white.territory).toBe(0);
  });
  it('reports a draw with integer komi', () => {
    const s = createGame({ size: 5, black: wall(['b']), white: wall(['d']) });
    const r = scoreKorean(s, [], 0);
    expect(r.winner).toBe(0);
    expect(r.margin).toBe(0);
  });
  it('does not mutate the input', () => {
    const s = createGame({ size: 5, black: wall(['c']), white: [...wall(['d']), 'a1'] });
    const before = JSON.stringify(s);
    scoreKorean(s, [parsePoint('a1', 5)], 0.5);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('territoryMap', () => {
  it('marks owners, 0 for stones and neutral points', () => {
    const s = createGame({ size: 5, black: wall(['c']), white: wall(['e']) });
    const m = territoryMap(s.board, []);
    expect(m[0][0]).toBe(1);
    expect(m[0][2]).toBe(0);
    expect(m[0][3]).toBe(0);
    expect(m[0][4]).toBe(0);
  });
});
