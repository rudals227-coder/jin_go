import { parsePoint, pointToLabel } from '@engine';

describe('coords', () => {
  it('parses labels with a1 at bottom-left', () => {
    expect(parsePoint('a1', 5)).toEqual({ x: 0, y: 4 });
    expect(parsePoint('e5', 5)).toEqual({ x: 4, y: 0 });
    expect(parsePoint('b2', 5)).toEqual({ x: 1, y: 3 });
    expect(parsePoint('i9', 9)).toEqual({ x: 8, y: 0 });
  });
  it('round-trips labels', () => {
    expect(pointToLabel({ x: 2, y: 1 }, 7)).toBe('c6');
  });
  it('labels a 13-line board up to m13', () => {
    expect(parsePoint('m13', 13)).toEqual({ x: 12, y: 0 });
    expect(parsePoint('j10', 13)).toEqual({ x: 9, y: 3 });
    expect(pointToLabel({ x: 12, y: 12 }, 13)).toBe('m1');
  });
  it('rejects out-of-range labels', () => {
    expect(() => parsePoint('f1', 5)).toThrow();
  });
});
