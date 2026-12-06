import { createGame, correctPoints, isConnected, judgeMove, libertyCount, puzzleStart } from '@engine';
import type { Goal, GoalPuzzle } from '@engine';

const goal = (black: string[], white: string[], g: Goal, toPlay: 'black' | 'white' = 'black'): GoalPuzzle => ({
  id: 't', size: 5, toPlay, setup: { black, white }, mission: '', hint: { focus: [] },
  type: 'goal', goal: g, answers: [], success: '',
});

describe('puzzle judge', () => {
  it('capture: the capturing point is correct, others are wrong, occupied is illegal', () => {
    const p = goal(['b3', 'c4', 'd3'], ['c3'], { kind: 'capture', stones: ['c3'] });
    expect(judgeMove(p, 'c2').kind).toBe('correct');
    expect(judgeMove(p, 'e5').kind).toBe('wrong');
    expect(judgeMove(p, 'b3')).toEqual({ kind: 'illegal', reason: 'occupied' });
    expect(correctPoints(p)).toEqual(['c2']);
  });

  it('escape: only the move that reaches the liberty goal', () => {
    const p = goal(['c3'], ['b3', 'd3', 'c4'], { kind: 'escape', stones: ['c3'], minLiberties: 3 });
    expect(correctPoints(p)).toEqual(['c2']);
  });

  it('connect: filling the gap joins the stones', () => {
    const p = goal(['b3', 'd3'], ['c4', 'c2'], { kind: 'connect', stones: ['b3', 'd3'] });
    expect(correctPoints(p)).toEqual(['c3']);
  });

  it('isConnected accepts a hanging connection and rejects an open gap', () => {
    const tiger = createGame({ size: 5, black: ['b2', 'c3', 'd2'], toPlay: 2 });
    expect(isConnected(tiger, ['b2', 'd2'])).toBe(true);
    const open = createGame({ size: 5, black: ['b2', 'd2'], toPlay: 2 });
    expect(isConnected(open, ['b2', 'd2'])).toBe(false);
  });

  it('cut: the only point white cannot repair', () => {
    const p = goal(['b4'], ['b3', 'c4'], { kind: 'cut', stones: ['b3', 'c4'] });
    expect(correctPoints(p)).toEqual(['c3']);
  });

  it('cut: a cutting stone that is captured at once does not cut', () => {
    const p = goal(['b4'], ['b3', 'c4', 'd3'], { kind: 'cut', stones: ['b3', 'c4'] });
    expect(judgeMove(p, 'c3').kind).toBe('wrong');
  });

  it('libertyCount counts the liberties of the group on a point', () => {
    const s = puzzleStart(goal(['b3'], ['c3'], { kind: 'capture', stones: ['c3'] }));
    expect(libertyCount(s, 'c3')).toBe(3);
  });

  it('puzzleStart sets the side to play', () => {
    expect(puzzleStart(goal([], ['c3'], { kind: 'capture', stones: ['c3'] }, 'white')).toPlay).toBe(2);
  });
});
