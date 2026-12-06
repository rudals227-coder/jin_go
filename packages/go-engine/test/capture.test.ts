import { createGame, captureWinner } from '@engine';

describe('captureWinner', () => {
  it('declares the side that reached its own target', () => {
    const s = { ...createGame({ size: 5 }), captures: { 1: 1, 2: 2 } as const };
    expect(captureWinner(s, { 1: 3, 2: 2 })).toBe(2);
    expect(captureWinner(s, { 1: 1, 2: 3 })).toBe(1);
    expect(captureWinner(s, { 1: 2, 2: 3 })).toBeNull();
  });
});
