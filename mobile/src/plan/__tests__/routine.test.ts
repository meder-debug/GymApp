import { describe, expect, it } from '@jest/globals';

import { exercise } from '@/data/library';

import { buildPlan, canDo, type Equipment, type Limit, type Profile } from '../plan';
import { cooldownFor, focusOf, routineSeconds, warmupFor, type Work } from '../routine';

// A reference profile: a beginner who wants to lose fat while building muscle, 4 days at the gym.
const owner: Profile = {
  sex: 'm', age: 30, heightCm: 172, weightKg: 94, goal: 'both', days: 4, level: 'new', equipment: 'gym', limits: [],
};
const workOf = (p: Profile, key: string): Work[] => buildPlan(p).days[key].slots.map((s) => ({ exerciseId: s.exerciseId, sets: s.sets }));

describe("the owner's warm-ups", () => {
  it('upper days: treadmill walk, chest opener, scapula push-ups (4½ min with the countdowns)', () => {
    const w = warmupFor(workOf(owner, 'upA'), owner);
    expect(w.map((m) => m.id)).toEqual(['3666', '1167', '3021']);
    expect(routineSeconds(w)).toBe(270);
  });

  it("lower days: treadmill walk, world's greatest stretch, bodyweight squats", () => {
    expect(warmupFor(workOf(owner, 'loA'), owner).map((m) => m.id)).toEqual(['3666', '1604', '1685']);
    expect(warmupFor(workOf(owner, 'loB'), owner).map((m) => m.id)).toEqual(['3666', '1604', '1685']);
  });

  it('full-body days mix both', () => {
    const p = { ...owner, days: 3 };
    expect(focusOf(workOf(p, 'fbA'))).toBe('full');
    expect(warmupFor(workOf(p, 'fbA'), p).map((m) => m.id)).toEqual(['3666', '1604', '1167']);
  });
});

describe("the owner's cool-downs", () => {
  it('Upper A stretches the chest, shoulders and back (standing first)', () => {
    expect(cooldownFor(workOf(owner, 'upA'), owner).map((m) => m.id)).toEqual(['1167', '0669', '1346']);
  });

  it('lower days stretch the quads, hamstrings and glutes', () => {
    for (const k of ['loA', 'loB']) {
      expect(new Set(cooldownFor(workOf(owner, k), owner).map((m) => m.id))).toEqual(new Set(['0613', '1576', '1424']));
    }
  });

  it('push days stretch the triceps, pull days the back', () => {
    const p = { ...owner, days: 6 };
    expect(cooldownFor(workOf(p, 'pushA'), p).map((m) => m.id)).toContain('0643');
    expect(cooldownFor(workOf(p, 'pullA'), p).map((m) => m.id)).toContain('1346');
  });

  it('follows the workout: a swap changes the stretches', () => {
    const arms: Work[] = [{ exerciseId: '0200', sets: 3 }, { exerciseId: '0294', sets: 3 }]; // pushdown, curl
    expect(cooldownFor(arms, owner).map((m) => m.id)).toEqual(['1167', '0643']);
  });
});

describe('every combination of answers gives a sensible routine', () => {
  const equipment: Equipment[] = ['gym', 'dumbbells', 'bodyweight'];
  const limitSets: Limit[][] = [[], ['knees'], ['lowerBack'], ['shoulders'], ['wrists'], ['knees', 'lowerBack', 'shoulders', 'wrists']];
  const cases = [2, 4, 5, 6].flatMap((days) => equipment.flatMap((eq) => limitSets.map((limits) => ({ days, eq, limits }))));

  it.each(cases)('%o', ({ days, eq, limits }) => {
    const p: Profile = { ...owner, days, equipment: eq, limits };
    const plan = buildPlan(p);
    for (const k of plan.rotation) {
      const work = workOf(p, k);
      const warm = warmupFor(work, p);
      const cool = cooldownFor(work, p);
      expect(warm).toHaveLength(3);
      expect(cool.length).toBeGreaterThanOrEqual(work.length ? 2 : 0);
      expect(cool.length).toBeLessThanOrEqual(3);
      for (const m of [...warm, ...cool]) {
        const e = exercise(m.id)!;
        expect(e).toBeDefined();
        // Bodyweight or a cardio machine: nothing to load, nothing to set up.
        expect(e.g === 'bodyweight' || e.k === 'cardio').toBe(true);
        if (e.k !== 'cardio') expect(canDo(e, p)).toBe(true);
      }
      expect(cool.every((m) => exercise(m.id)!.k === 'stretch')).toBe(true);
      if (eq !== 'gym') expect(exercise(warm[0].id)!.g).toBe('bodyweight'); // no treadmill at home
      if (limits.includes('knees')) expect(warm.map((m) => m.id)).not.toContain('1604');
      if (limits.includes('shoulders')) expect(cool.map((m) => m.id)).not.toContain('0643');
      expect(routineSeconds(warm)).toBeLessThanOrEqual(6 * 60);
      expect(routineSeconds(cool)).toBeLessThanOrEqual(4 * 60);
    }
  });
});

describe('no floor moves (the gym has no mats)', () => {
  const p: Profile = { ...owner, avoid: ['floor'] };

  it('lower days stretch standing: hamstrings, hip flexors, calves', () => {
    for (const k of ['loA', 'loB']) {
      expect(new Set(cooldownFor(workOf(p, k), p).map((m) => m.id))).toEqual(new Set(['1585', '1687', '1377']));
    }
  });

  it('upper days skip the kneeling lat stretch', () => {
    const ids = cooldownFor(workOf(p, 'upA'), p).map((m) => m.id);
    expect(ids).not.toContain('1346');
    expect(ids).toContain('1365');
  });

  it('every combination: still 3 warm-up moves, no floor move, no jump', () => {
    const limitSets: Limit[][] = [[], ['knees'], ['wrists'], ['knees', 'lowerBack', 'shoulders', 'wrists']];
    for (const equipment of ['gym', 'dumbbells', 'bodyweight'] as Equipment[]) {
      for (const limits of limitSets) {
        for (const days of [2, 4, 6]) {
          const q: Profile = { ...owner, days, equipment, limits, avoid: ['floor', 'jump'] };
          const plan = buildPlan(q);
          for (const k of plan.rotation) {
            const work = workOf(q, k);
            const warm = warmupFor(work, q);
            expect(warm).toHaveLength(3);
            for (const m of [...warm, ...cooldownFor(work, q)]) {
              expect(exercise(m.id)!.tags ?? []).not.toContain('floor');
              expect(exercise(m.id)!.tags ?? []).not.toContain('jump');
              expect(['3013', '3220', '0613', '1576', '1424', '1419', '1346']).not.toContain(m.id);
            }
          }
        }
      }
    }
  });

  it('no treadmill in the gym: the bike', () => {
    const q: Profile = { ...owner, missing: ['treadmill'] };
    expect(warmupFor(workOf(q, 'upA'), q)[0].id).toBe('0798');
  });
});
