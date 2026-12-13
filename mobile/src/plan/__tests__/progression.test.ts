import { describe, expect, it } from '@jest/globals';

import { nextState, roundTo, type ExerciseState } from '../progression';

const target = { sets: 3, repsMax: 12 };
const sets = (kg: number, ...reps: number[]) => reps.map((r) => ({ kg, reps: r }));

describe('double progression', () => {
  it('adds 2.5 kg when every set reaches the top of the range', () => {
    const s = nextState(undefined, sets(40, 12, 12, 12), target)!;
    expect(s.kg).toBe(42.5);
    expect(s.reason).toBe('up');
    expect(s.lastReps).toEqual([12, 12, 12]);
  });

  it('keeps the weight the first time when the top is not reached', () => {
    const s = nextState(undefined, sets(40, 12, 11, 9), target)!;
    expect(s).toMatchObject({ kg: 40, stalls: 0, bestReps: 32, reason: 'same' });
  });

  it('needs every planned set: two sets at the top are not enough for three', () => {
    expect(nextState(undefined, sets(40, 12, 12), target)!.kg).toBe(40);
  });

  it('counts a workout without more reps as stuck, and drops 10% after 3 in a row', () => {
    let s: ExerciseState | undefined = nextState(undefined, sets(50, 10, 9, 8), target);
    s = nextState(s, sets(50, 10, 9, 8), target)!;
    expect(s).toMatchObject({ kg: 50, stalls: 1 });
    s = nextState(s, sets(50, 9, 9, 8), target)!;
    expect(s.stalls).toBe(2);
    s = nextState(s, sets(50, 10, 9, 8), target)!;
    expect(s).toMatchObject({ kg: 45, stalls: 0, reason: 'deload' });
  });

  it('resets the stall count when the reps go up', () => {
    let s = nextState(undefined, sets(50, 10, 9, 8), target);
    s = nextState(s, sets(50, 10, 9, 8), target);
    s = nextState(s, sets(50, 11, 10, 9), target)!;
    expect(s).toMatchObject({ kg: 50, stalls: 0, bestReps: 30 });
  });

  it('uses the heaviest weight of the session as the working weight', () => {
    const s = nextState(undefined, [{ kg: 30, reps: 12 }, { kg: 35, reps: 12 }, { kg: 35, reps: 12 }], target)!;
    expect(s.kg).toBe(37.5);
  });

  it('starts counting again when the user picks a different weight', () => {
    const prev: ExerciseState = { kg: 50, stalls: 2, bestReps: 30, lastReps: [10, 10, 10], reason: 'same' };
    expect(nextState(prev, sets(47.5, 9, 9, 9), target)).toMatchObject({ kg: 47.5, stalls: 0, bestReps: 27 });
  });

  it('never adds weight to bodyweight exercises', () => {
    expect(nextState(undefined, sets(0, 12, 12, 12), target)).toMatchObject({ kg: 0, reason: 'up' });
  });

  it('keeps the old state when nothing was logged', () => {
    const prev: ExerciseState = { kg: 50, stalls: 1, bestReps: 30, lastReps: [10, 10, 10], reason: 'same' };
    expect(nextState(prev, [], target)).toBe(prev);
  });

  it('rounds to the 2.5 kg plates', () => {
    expect(roundTo(42.2)).toBe(42.5);
    expect(roundTo(40.4)).toBe(40);
    expect(roundTo(-3)).toBe(0);
  });
});
