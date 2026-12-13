import { describe, expect, it } from '@jest/globals';

import type { DayKey } from '../plan';
import { suggestDays, upcoming, weekdayScores, weekSchedule, type Weekday } from '../schedule';

// The owner's plan: 4 days, upper/lower, walks on the days off (lose fat + build muscle).
const rotation: DayKey[] = ['upA', 'loA', 'upB', 'loB'];
const ownerWeek = (o: { today: Weekday; done?: { weekday: number; key: DayKey | null }[]; history?: { week: string; weekday: number }[]; next?: DayKey[] }) =>
  weekSchedule({
    target: 4,
    today: o.today,
    done: o.done ?? [],
    next: o.next ?? rotation,
    scores: weekdayScores(4, o.history ?? []),
    walk: true,
  });
const short = (w: ReturnType<typeof weekSchedule>) =>
  w.map((d) => (d.kind === 'done' ? `✓${d.key}` : d.kind === 'train' ? d.key : d.kind));

describe('the next workout is the one done least recently', () => {
  it('starts with the first workout and follows the rotation', () => {
    expect(upcoming(rotation, {})).toEqual(['upA', 'loA', 'upB', 'loB']);
    expect(upcoming(rotation, { upA: 1 })).toEqual(['loA', 'upB', 'loB', 'upA']);
    expect(upcoming(rotation, { upA: 1, loA: 2, upB: 3, loB: 4 })).toEqual(['upA', 'loA', 'upB', 'loB']);
  });

  it('keeps a skipped workout first in line when the user picks another one', () => {
    // Upper A done, then Upper B picked instead of Lower A: Lower A is still next.
    expect(upcoming(rotation, { upA: 1, upB: 2 })).toEqual(['loA', 'loB', 'upA', 'upB']);
  });

  it('starts a new rotation from scratch after the number of days changes', () => {
    expect(upcoming(['fbA', 'fbB'], { upA: 5, loA: 6 })).toEqual(['fbA', 'fbB']);
  });
});

describe("the owner's week", () => {
  it('with no history it suggests Mon, Tue, Thu, Fri, walks between and Sunday off', () => {
    expect(short(ownerWeek({ today: 0 }))).toEqual(['upA', 'loA', 'walk', 'upB', 'loB', 'walk', 'rest']);
  });

  it('missed Monday: the four workouts move to today, Thu, Fri, Sat, Upper A first', () => {
    expect(short(ownerWeek({ today: 1 }))).toEqual(['walk', 'upA', 'walk', 'loA', 'upB', 'loB', 'rest']);
  });

  it('trained on Wednesday instead of Tuesday: it counts, and the rest of the week follows', () => {
    const w = ownerWeek({
      today: 2,
      done: [{ weekday: 0, key: 'upA' }, { weekday: 2, key: 'loA' }],
      next: ['upB', 'loB', 'upA', 'loA'],
    });
    expect(short(w)).toEqual(['✓upA', 'walk', '✓loA', 'upB', 'loB', 'walk', 'rest']);
  });

  it('picked Upper B instead of Lower A: no two lower days in a row', () => {
    const w = ownerWeek({ today: 2, done: [{ weekday: 1, key: 'upA' }], next: ['upB', 'loA', 'loB', 'upA'] });
    expect(short(w)).toEqual(['walk', '✓upA', 'walk', 'upB', 'loA', 'upA', 'rest']);
  });

  it('once the week is done, the other days are walks and rest', () => {
    const done = [0, 1, 3, 4].map((weekday, i) => ({ weekday, key: rotation[i] }));
    expect(short(ownerWeek({ today: 5, done }))).toEqual(['✓upA', '✓loA', 'walk', '✓upB', '✓loB', 'walk', 'rest']);
  });

  it('late in the week it fits what it can, back to back if needed', () => {
    expect(short(ownerWeek({ today: 4 }))).toEqual(['walk', 'walk', 'walk', 'walk', 'upA', 'loA', 'upB']);
  });

  it('learns the days the owner really trains on (2 weeks of Tue, Wed, Fri, Sat)', () => {
    const history = ['2026-09-28', '2026-10-05'].flatMap((week) => [1, 2, 4, 5].map((weekday) => ({ week, weekday })));
    expect(short(ownerWeek({ today: 0, history }))).toEqual(['walk', 'upA', 'loA', 'walk', 'upB', 'loB', 'rest']);
  });

  it('one odd week is not enough to move the suggested days', () => {
    const history = [1, 2, 4, 5].map((weekday) => ({ week: '2026-10-05', weekday }));
    expect(short(ownerWeek({ today: 0, history }))).toEqual(['upA', 'loA', 'walk', 'upB', 'loB', 'walk', 'rest']);
  });
});

describe('3 days, full body', () => {
  const week = (today: Weekday, done: { weekday: number; key: DayKey | null }[] = [], next: DayKey[] = ['fbA', 'fbB']) =>
    weekSchedule({ target: 3, today, done, next, scores: weekdayScores(3, []), walk: false });

  it('Mon, Wed, Fri by default', () => {
    expect(short(week(0))).toEqual(['fbA', 'rest', 'fbB', 'rest', 'fbA', 'rest', 'rest']);
  });

  it('missed Monday: today, Thursday and Saturday (never two full-body days in a row)', () => {
    expect(short(week(1))).toEqual(['rest', 'fbA', 'rest', 'fbB', 'rest', 'fbA', 'rest']);
  });

  it('trained on Tuesday: Thursday and Saturday, not tomorrow', () => {
    expect(short(week(1, [{ weekday: 1, key: 'fbA' }], ['fbB', 'fbA']))).toEqual(['rest', '✓fbA', 'rest', 'fbB', 'rest', 'fbA', 'rest']);
  });

  it('missed until Friday: back to back is the only way to fit them, Sunday too', () => {
    expect(short(week(4))).toEqual(['rest', 'rest', 'rest', 'rest', 'fbA', 'fbB', 'fbA']);
  });
});

describe('suggesting another number of days', () => {
  it('3 weeks of 2 or 3 workouts on a 4-day plan -> the average', () => {
    expect(suggestDays([2, 3, 3], 4)).toBe(3);
    expect(suggestDays([2, 2, 2], 4)).toBe(2);
  });

  it('3 weeks above the plan -> more days', () => {
    expect(suggestDays([4, 4, 5], 3)).toBe(4);
  });

  it('needs 3 weeks, all on the same side, and ignores weeks off', () => {
    expect(suggestDays([2, 2], 4)).toBeNull();
    expect(suggestDays([2, 4, 2], 4)).toBeNull();
    expect(suggestDays([2, 5, 2], 4)).toBeNull();
    expect(suggestDays([2, 0, 2, 2], 4)).toBe(2);
  });

  it('never goes below 2 or above 6', () => {
    expect(suggestDays([1, 1, 1], 3)).toBe(2);
    expect(suggestDays([1, 1, 1], 2)).toBeNull();
    expect(suggestDays([7, 7, 7], 6)).toBeNull();
  });
});
