import { describe, expect, it, jest } from '@jest/globals';

import { exercise } from '@/data/library';

import { alternatives } from '../swap';

let mockProfile: object | null = null;
jest.mock('@/db/workouts', () => ({ getProfile: () => mockProfile }));

describe('"Machine taken? Swap"', () => {
  it('offers other ways to train the same muscle, away from the busy machine', () => {
    const cur = exercise('0150')!; // lat pulldown
    const alts = alternatives(cur);
    expect(alts).toHaveLength(4);
    for (const a of alts) {
      expect(a.t).toBe(cur.t);
      expect(a.m).not.toBe(cur.m);
    }
    expect(alts[0].id).toBe('0017'); // assisted pull-up: the plan's own stand-in
  });

  it('never offers behind-the-neck moves', () => {
    const ids = ['0150', '0587', '0861', '0739'].flatMap((id) => alternatives(exercise(id)!, 8).map((a) => a.n.en.toLowerCase()));
    expect(ids.some((n) => /behind (the )?neck|behind head/.test(n))).toBe(false);
  });

  it('offers at most one exercise per machine', () => {
    const alts = alternatives(exercise('0861')!, 6);
    const machines = alts.map((a) => a.m).filter((m) => m && m !== 'cable-station');
    expect(new Set(machines).size).toBe(machines.length);
  });
});

describe('swaps follow the settings', () => {
  it('no floor moves and no machine the gym lacks', () => {
    mockProfile = { equipment: 'gym', limits: [], avoid: ['floor'], missing: ['assisted-pullup'] };
    try {
      for (const id of ['0175', '0150', '3013', '0739']) {
        for (const a of alternatives(exercise(id)!, 8)) {
          expect(a.tags ?? []).not.toContain('floor');
          expect(a.m).not.toBe('assisted-pullup');
        }
      }
    } finally {
      mockProfile = null;
    }
  });
});
