import { describe, expect, it } from '@jest/globals';

import { exercise } from '@/data/library';

import { buildPlan, canDo, estimateMinutes, schemeFor, targets, weekLabels, type Equipment, type Level, type Limit, type Profile } from '../plan';

// A reference profile: a beginner who wants to lose fat while building muscle, 4 days at the gym.
const owner: Profile = {
  sex: 'm', age: 30, heightCm: 172, weightKg: 94, goal: 'both', days: 4, level: 'new', equipment: 'gym', limits: [],
};

describe('split from the number of days', () => {
  it.each([
    [2, 'fullBody', ['fbA', 'fbB']],
    [3, 'fullBody', ['fbA', 'fbB']],
    [4, 'upperLower', ['upA', 'loA', 'upB', 'loB']],
    [5, 'pplUL', ['pushA', 'pullA', 'legsA', 'upB', 'loB']],
    [6, 'ppl', ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB']],
  ])('%i days -> %s', (days, split, rotation) => {
    const plan = buildPlan({ ...owner, days });
    expect(plan.split).toBe(split);
    expect(plan.rotation).toEqual(rotation);
    expect(plan.week.filter((d) => d === 'train')).toHaveLength(days);
  });
});

describe('the reference plan', () => {
  const plan = buildPlan(owner);

  it('matches the mockup: Upper A is chest press, pulldown, cable row, shoulder press, triceps', () => {
    expect(plan.days.upA.slots.map((s) => s.exerciseId)).toEqual(['0577', '0150', '0861', '0587', '0200']);
  });

  it('uses the muscle scheme for fat loss: 3 x 8-12 with 90 s rest, 2 x 12-15 for small muscles', () => {
    expect(plan.scheme).toEqual({ sets: 3, repsMin: 8, repsMax: 12, restS: 90 });
    const pushdown = plan.days.upA.slots.find((s) => s.exerciseId === '0200')!;
    expect(pushdown).toMatchObject({ sets: 2, repsMin: 12, repsMax: 15 });
  });

  it('puts walks on rest days and keeps Sunday off', () => {
    expect(weekLabels(plan)).toEqual(['upA', 'loA', 'walk', 'upB', 'loB', 'walk', 'rest']);
  });

  it('estimates about 2,400 kcal (150 g protein, 65 g fat, 305 g carbs) and 8,000 steps a day', () => {
    expect(targets(owner)).toEqual({ cutting: true, kcal: 2400, maintenance: 2900, proteinG: 150, fatG: 65, carbsG: 305, steps: 8000 });
  });

  it('gives a beginner 5 exercises a workout', () => {
    for (const k of plan.rotation) expect(plan.days[k].slots).toHaveLength(5);
  });
});

describe('every combination of answers gives a usable plan', () => {
  const levels: Level[] = ['new', 'some', 'exp'];
  const equipment: Equipment[] = ['gym', 'dumbbells', 'bodyweight'];
  const limitSets: Limit[][] = [[], ['knees'], ['lowerBack'], ['shoulders'], ['wrists'], ['knees', 'lowerBack', 'shoulders', 'wrists']];
  const cases = [2, 3, 4, 5, 6].flatMap((days) =>
    levels.flatMap((level) => equipment.flatMap((eq) => limitSets.map((limits) => ({ days, level, eq, limits })))),
  );

  it.each(cases)('%o', ({ days, level, eq, limits }) => {
    const p: Profile = { ...owner, days, level, equipment: eq, limits };
    const plan = buildPlan(p);
    for (const k of plan.rotation) {
      const ids = plan.days[k].slots.map((s) => s.exerciseId);
      expect(new Set(ids).size).toBe(ids.length); // no exercise twice in a workout
      for (const id of ids) expect(canDo(exercise(id)!, p)).toBe(true); // equipment and limits respected
      if (eq === 'gym' && limits.length <= 1) expect(ids.length).toBeGreaterThanOrEqual(4);
      if (eq !== 'bodyweight') expect(ids.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('schemes', () => {
  it('strength: 4-5 x 4-6 with long rests on the big lifts', () => {
    expect(schemeFor('strength', 'compound', 'new')).toEqual({ sets: 4, repsMin: 4, repsMax: 6, restS: 150 });
    expect(schemeFor('strength', 'compound', 'exp').sets).toBe(5);
  });
  it('general fitness: 12-15 reps', () => {
    expect(schemeFor('general', 'compound', 'some')).toMatchObject({ repsMin: 12, repsMax: 15 });
  });
});

describe('targets', () => {
  it('never goes below a safe floor', () => {
    const small: Profile = { ...owner, sex: 'f', weightKg: 45, heightCm: 150, age: 60, days: 2, goal: 'fat' };
    expect(targets(small).kcal).toBe(1200);
  });
  it('gives maintenance calories when not cutting', () => {
    const t = targets({ ...owner, goal: 'muscle' });
    expect(t.cutting).toBe(false);
    expect(t.kcal).toBe(t.maintenance);
  });
});

it('estimates the workout length', () => {
  expect(estimateMinutes([{ sets: 3, restS: 90 }])).toBe(10);
  expect(estimateMinutes(buildPlan(owner).days.upA.slots)).toBe(35);
});

describe('extras take turns (owner, 2026-11-06: "some machines I never touched")', () => {
  const at = (turn: number) => buildPlan(owner, { upA: turn, upB: turn, loA: turn, loB: turn });

  it('keeps the 4 main lifts every time and changes the last exercise', () => {
    const ids = [0, 1, 2, 3].map((n) => at(n).days.upA.slots.map((s) => s.exerciseId));
    for (const w of ids) expect(w.slice(0, 4)).toEqual(['0577', '0150', '0861', '0587']);
    expect(ids.map((w) => w[4])).toEqual(['0200', '0294', '0584', '0596']); // pushdown, curl, lateral raise, pec deck
    expect(at(4).days.upA.slots[4].exerciseId).toBe('0200'); // and round again
  });

  it('says what comes next', () => {
    expect(at(0).days.upA.later).toEqual(['0294', '0584', '0596']);
    expect(at(0).days.upA.rotating).toBe(1);
  });

  it("uses every machine on the owner's list within 4 weeks", () => {
    const used = new Set<string>();
    for (let n = 0; n < 4; n++) {
      for (const d of Object.values(at(n).days)) for (const s of d.slots) used.add(exercise(s.exerciseId)!.m ?? '');
    }
    // arm curl, arm extension, assisted chin/dip, chest press, adjustable chest press, pec deck / butterfly, shoulder trainer,
    // shoulder press, pulldown, adductor, leg press
    for (const m of ['biceps-machine', 'arm-extension', 'assisted-pullup', 'chest-press', 'adjustable-chest-press', 'pec-deck', 'lateral-raise-machine',
      'shoulder-press', 'lat-pulldown', 'thigh-machine', 'leg-press']) {
      expect(used).toContain(m);
    }
  });

  it('an experienced lifter keeps the same 7 exercises when there is nothing to rotate', () => {
    const p: Profile = { ...owner, days: 6, level: 'exp' };
    const a = buildPlan(p, { pullA: 0 }).days.pullA.slots.map((s) => s.exerciseId);
    const b = buildPlan(p, { pullA: 5 }).days.pullA.slots.map((s) => s.exerciseId);
    expect(b).toEqual(a);
    expect(buildPlan(p).days.pullA.rotating).toBe(0);
  });

  it('never repeats an exercise inside a workout, whatever the turn', () => {
    const keys = ['fbA', 'fbB', 'upA', 'upB', 'loA', 'loB', 'pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB'];
    for (const days of [2, 3, 4, 5, 6]) {
      for (const level of ['new', 'some', 'exp'] as Level[]) {
        for (let n = 0; n < 6; n++) {
          const plan = buildPlan({ ...owner, days, level }, Object.fromEntries(keys.map((k) => [k, n])));
          for (const k of plan.rotation) {
            const ids = plan.days[k].slots.map((s) => s.exerciseId);
            expect(new Set(ids).size).toBe(ids.length);
            expect(ids).toHaveLength({ new: 5, some: 6, exp: 7 }[level]);
          }
        }
      }
    }
  });
});

describe('leaving moves out (owner: "the gym has no mats")', () => {
  it('no floor: back extensions instead of the glute bridge, the ab machine instead of the kneeling cable crunch', () => {
    const p: Profile = { ...owner, avoid: ['floor'] };
    expect(buildPlan(p).days.loB.slots.map((s) => s.exerciseId)).toContain('0489');
    expect(buildPlan(p, { loA: 1 }).days.loA.slots[4].exerciseId).toBe('0595');
    for (let n = 0; n < 4; n++) {
      for (const d of Object.values(buildPlan(p, { upA: n, upB: n, loA: n, loB: n }).days)) {
        for (const s of d.slots) expect(exercise(s.exerciseId)!.tags ?? []).not.toContain('floor');
      }
    }
  });

  it('every combination still gives a usable plan without floor moves or jumps', () => {
    for (const equipment of ['gym', 'dumbbells', 'bodyweight'] as Equipment[]) {
      for (const days of [2, 3, 4, 5, 6]) {
        const p: Profile = { ...owner, days, equipment, avoid: ['floor', 'jump'] };
        const plan = buildPlan(p);
        for (const k of plan.rotation) {
          const ids = plan.days[k].slots.map((s) => s.exerciseId);
          for (const id of ids) expect(canDo(exercise(id)!, p)).toBe(true);
          // At home with no equipment and no floor, pulling moves are thin (no bar): no minimum, as above.
          expect(ids.length).toBeGreaterThanOrEqual(equipment === 'gym' ? 5 : equipment === 'dumbbells' ? 2 : 0);
        }
      }
    }
  });

  it('a machine the gym lacks is replaced by the next choice', () => {
    const p: Profile = { ...owner, missing: ['lat-pulldown', 'chest-press'] };
    const upA = buildPlan(p).days.upA.slots.map((s) => s.exerciseId);
    expect(upA[0]).toBe('0289'); // dumbbell bench press
    expect(upA).not.toContain('0150');
    expect(upA).toContain('0017'); // assisted pull-up
  });
});
