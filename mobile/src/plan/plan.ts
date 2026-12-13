// The training plan: deterministic, from the setup answers. No AI.
// Rules (CLAUDE.md "Plan rules v1"):
//   days -> split: 2-3 full body, 4 upper/lower, 5 push/pull/legs + upper/lower, 6 push/pull/legs x2
//   goal -> sets, reps, rest: muscle 3x8-12 90 s, strength 4-5x4-6 2-3 min, general 2-3x12-15,
//   fat loss = muscle scheme + ~500 kcal deficit + daily steps.
//   Each workout keeps its 4 main lifts every time; the other slots take turns through its extras.
import { exercise, type Exercise } from '@/data/library';

import { DEFAULT_WEEKDAYS } from './schedule';

export type Goal = 'fat' | 'muscle' | 'both' | 'strength' | 'general';
export type Level = 'new' | 'some' | 'exp';
export type Equipment = 'gym' | 'dumbbells' | 'bodyweight';
export type Limit = 'knees' | 'lowerBack' | 'shoulders' | 'wrists';
/** Kinds of moves to leave out: on the floor (no mats), jumping. */
export type Avoid = 'floor' | 'jump';
export type Sex = 'm' | 'f';

export type Profile = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  days: number;
  level: Level;
  equipment: Equipment;
  limits: Limit[];
  /** Left out of the plan, the swaps and the warm-up / cool-down (setup and Settings). */
  avoid?: Avoid[];
  /** Machines the user's gym doesn't have (machine ids, Settings → "Machines in my gym"). */
  missing?: string[];
};
/** What decides whether an exercise is possible for the user. */
export type Need = Pick<Profile, 'equipment' | 'limits' | 'avoid' | 'missing'>;

export type Role = 'compound' | 'accessory';
export type Slot = {
  key: string;
  exerciseId: string;
  role: Role;
  sets: number;
  repsMin: number;
  repsMax: number;
  restS: number;
};
export type DayKey =
  | 'fbA' | 'fbB' | 'upA' | 'upB' | 'loA' | 'loB'
  | 'pushA' | 'pullA' | 'legsA' | 'pushB' | 'pullB' | 'legsB';
export type PlanDay = {
  key: DayKey;
  slots: Slot[];
  /** How many of the last slots take turns (0: always the same exercises). */
  rotating: number;
  /** The extras that come up the next times, in order. */
  later: string[];
};
export type Plan = {
  split: 'fullBody' | 'upperLower' | 'pplUL' | 'ppl';
  rotation: DayKey[];
  days: Record<string, PlanDay>;
  /** The default week, Monday = 0, before the app learns the user's days (see schedule.ts). */
  week: ('train' | 'walk' | 'rest')[];
  scheme: { sets: number; repsMin: number; repsMax: number; restS: number };
};

// Candidates for each slot, best first. The first one the user can do is picked.
// At the gym, the second workout of a pair uses another machine for the same move where it can
// (assisted chin-up after the pulldown), and machines come first for the small muscles.
export const CANDIDATES: Record<string, string[]> = {
  chestPress: ['0577', '0289', '0025', '0662', '0659'],
  inclinePress: ['1299', '0314', '0047', '0662', '0659'],
  chestFly: ['0596', '0227', '0308'],
  vPull: ['0150', '0017', '0581', '0652', '0499'],
  vPull2: ['0017', '0245', '3563', '1326', '0499'],
  row: ['0861', '1350', '0292', '0027', '3166'],
  row2: ['0292', '0581', '1350', '0861', '3166'],
  shoulderPress: ['0587', '0405', '0584', '0334'],
  lateral: ['0584', '0334', '0178'],
  rearDelt: ['0602', '0203', '0383'],
  triceps: ['0200', '0201', '0351', '0129', '0814'],
  triceps2: ['0607', '0194', '1451', '0351', '0333', '0129'],
  dip: ['0019', '1451', '0814', '0129'],
  biceps: ['0294', '0868', '0592'],
  biceps2: ['0592', '0313', '0868', '0294'],
  squat: ['0739', '1760', '0043', '1685'],
  squat2: ['0743', '0770', '1760', '0739', '1685'],
  hinge: ['1459', '0085', '1409', '0489', '3013'],
  hinge2: ['1409', '0489', '0228', '3013'],
  kneeExt: ['0585', '0410', '1685'],
  legCurl: ['0586', '0599', '1459', '3013'],
  legCurl2: ['0599', '0586', '1459', '3013'],
  lunge: ['1460', '0336', '0410', '0431', '1685'],
  calves: ['0605', '0594', '0417', '1373'],
  core: ['0175', '0595', '2135', '0274'],
  core2: ['2963', '0276', '2135', '0274'],
  adductor: ['0598', '0168'],
  abductor: ['0597'],
};

// Moves left out for each limit (they load that joint the most).
const AVOID: Record<Limit, Set<string>> = {
  knees: new Set(['0043', '0770', '0743', '1460', '0336', '0410', '0431', '1685', '1760']),
  lowerBack: new Set(['0043', '0032', '0085', '1459', '0027', '0606', '0489', '0770', '0743']),
  shoulders: new Set(['0587', '0405', '2137', '0025', '0814', '0129', '1451', '0652', '0060', '0019']),
  wrists: new Set(['0662', '0659', '0025', '0031', '0060', '0814', '0129']),
};

const EQUIPMENT_GROUPS: Record<Equipment, Set<string>> = {
  gym: new Set(['machine', 'cable', 'dumbbell', 'barbell', 'bodyweight', 'other']),
  dumbbells: new Set(['dumbbell', 'bodyweight']),
  bodyweight: new Set(['bodyweight']),
};
const NEEDS_BAR = new Set(['0652', '1326', '2963', '0472', '0814', '0499']); // pull-up bar or dip bars

type TemplateSlot = [key: string, candidates: keyof typeof CANDIDATES, role: Role];
/**
 * Each workout: its main lifts (`main`, every time, in this order) and its `extras`, which take turns
 * in the slots left (a beginner has 1, then 2, then 3). Over a few weeks every extra comes up, so
 * more of the gym's machines get used without making a workout longer.
 */
type Template = { main: TemplateSlot[]; extras: TemplateSlot[] };
const T: Record<DayKey, Template> = {
  fbA: {
    main: [['squat', 'squat', 'compound'], ['chest', 'chestPress', 'compound'], ['vpull', 'vPull', 'compound'],
      ['legcurl', 'legCurl', 'accessory']],
    extras: [['lateral', 'lateral', 'accessory'], ['core', 'core', 'accessory'], ['calves', 'calves', 'accessory'],
      ['reardelt', 'rearDelt', 'accessory'], ['adductor', 'adductor', 'accessory']],
  },
  fbB: {
    main: [['squat2', 'squat2', 'compound'], ['row', 'row', 'compound'], ['incline', 'inclinePress', 'compound'],
      ['hinge', 'hinge', 'compound']],
    extras: [['biceps', 'biceps', 'accessory'], ['triceps', 'triceps', 'accessory'], ['core2', 'core2', 'accessory'],
      ['fly', 'chestFly', 'accessory']],
  },
  upA: {
    main: [['chest', 'chestPress', 'compound'], ['vpull', 'vPull', 'compound'], ['row', 'row', 'compound'],
      ['shoulder', 'shoulderPress', 'compound']],
    extras: [['triceps', 'triceps', 'accessory'], ['biceps', 'biceps', 'accessory'], ['lateral', 'lateral', 'accessory'],
      ['fly', 'chestFly', 'accessory']],
  },
  upB: {
    main: [['incline', 'inclinePress', 'compound'], ['row2', 'row2', 'compound'], ['vpull2', 'vPull2', 'compound'],
      ['lateral', 'lateral', 'accessory']],
    extras: [['reardelt', 'rearDelt', 'accessory'], ['biceps2', 'biceps2', 'accessory'],
      ['triceps2', 'triceps2', 'accessory'], ['dip', 'dip', 'compound']],
  },
  loA: {
    main: [['squat', 'squat', 'compound'], ['legcurl', 'legCurl', 'accessory'], ['kneeext', 'kneeExt', 'accessory'],
      ['hinge', 'hinge', 'compound']],
    extras: [['calves', 'calves', 'accessory'], ['core', 'core', 'accessory'], ['lunge', 'lunge', 'compound'],
      ['adductor', 'adductor', 'accessory']],
  },
  loB: {
    main: [['squat2', 'squat2', 'compound'], ['hinge2', 'hinge2', 'compound'], ['lunge', 'lunge', 'compound'],
      ['legcurl2', 'legCurl2', 'accessory']],
    extras: [['calves', 'calves', 'accessory'], ['core2', 'core2', 'accessory'], ['kneeext', 'kneeExt', 'accessory'],
      ['abductor', 'abductor', 'accessory']],
  },
  pushA: {
    main: [['chest', 'chestPress', 'compound'], ['shoulder', 'shoulderPress', 'compound'],
      ['incline', 'inclinePress', 'compound'], ['lateral', 'lateral', 'accessory']],
    extras: [['triceps', 'triceps', 'accessory'], ['fly', 'chestFly', 'accessory'], ['triceps2', 'triceps2', 'accessory'],
      ['dip', 'dip', 'compound']],
  },
  pullA: {
    main: [['vpull', 'vPull', 'compound'], ['row', 'row', 'compound'], ['row2', 'row2', 'compound'],
      ['reardelt', 'rearDelt', 'accessory']],
    extras: [['biceps', 'biceps', 'accessory'], ['biceps2', 'biceps2', 'accessory'], ['core2', 'core2', 'accessory']],
  },
  legsA: {
    main: [['squat', 'squat', 'compound'], ['hinge', 'hinge', 'compound'], ['legcurl', 'legCurl', 'accessory'],
      ['kneeext', 'kneeExt', 'accessory']],
    extras: [['calves', 'calves', 'accessory'], ['core', 'core', 'accessory'], ['lunge', 'lunge', 'compound'],
      ['adductor', 'adductor', 'accessory']],
  },
  pushB: {
    main: [['incline', 'inclinePress', 'compound'], ['shoulder', 'shoulderPress', 'compound'],
      ['fly', 'chestFly', 'accessory'], ['lateral', 'lateral', 'accessory']],
    extras: [['triceps2', 'triceps2', 'accessory'], ['triceps', 'triceps', 'accessory'],
      ['chest', 'chestPress', 'compound'], ['dip', 'dip', 'compound']],
  },
  pullB: {
    main: [['vpull2', 'vPull2', 'compound'], ['row2', 'row2', 'compound'], ['row', 'row', 'compound'],
      ['reardelt', 'rearDelt', 'accessory']],
    extras: [['biceps2', 'biceps2', 'accessory'], ['core2', 'core2', 'accessory'], ['biceps', 'biceps', 'accessory']],
  },
  legsB: {
    main: [['squat2', 'squat2', 'compound'], ['hinge2', 'hinge2', 'compound'], ['lunge', 'lunge', 'compound'],
      ['legcurl2', 'legCurl2', 'accessory']],
    extras: [['calves', 'calves', 'accessory'], ['core2', 'core2', 'accessory'], ['kneeext', 'kneeExt', 'accessory'],
      ['abductor', 'abductor', 'accessory']],
  },
};

const ROTATION: Record<number, DayKey[]> = {
  2: ['fbA', 'fbB'],
  3: ['fbA', 'fbB'],
  4: ['upA', 'loA', 'upB', 'loB'],
  5: ['pushA', 'pullA', 'legsA', 'upB', 'loB'],
  6: ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB'],
};
const SLOTS_PER_DAY: Record<Level, number> = { new: 5, some: 6, exp: 7 };

export function splitOf(days: number): Plan['split'] {
  return days <= 3 ? 'fullBody' : days === 4 ? 'upperLower' : days === 5 ? 'pplUL' : 'ppl';
}

export function schemeFor(goal: Goal, role: Role, level: Level) {
  if (goal === 'strength') {
    return role === 'compound'
      ? { sets: level === 'exp' ? 5 : 4, repsMin: 4, repsMax: 6, restS: 150 }
      : { sets: 3, repsMin: 8, repsMax: 12, restS: 90 };
  }
  if (goal === 'general') {
    return role === 'compound'
      ? { sets: level === 'new' ? 2 : 3, repsMin: 12, repsMax: 15, restS: 60 }
      : { sets: 2, repsMin: 12, repsMax: 15, restS: 60 };
  }
  // muscle, fat loss, both: the muscle-building scheme
  return role === 'compound'
    ? { sets: 3, repsMin: 8, repsMax: 12, restS: 90 }
    : { sets: 2, repsMin: 12, repsMax: 15, restS: 60 };
}

export function canDo(e: Exercise, p: Need) {
  if (!EQUIPMENT_GROUPS[p.equipment].has(e.g)) return false;
  if (p.equipment !== 'gym' && NEEDS_BAR.has(e.id)) return false;
  if (e.m && p.missing?.includes(e.m)) return false;
  if (p.avoid?.some((a) => e.tags?.includes(a))) return false;
  return !p.limits.some((l) => AVOID[l].has(e.id));
}

/**
 * The plan. `turns` = how many times each workout was done: it picks the extras that come up this
 * time (0 = the first time).
 */
export function buildPlan(p: Profile, turns: Partial<Record<DayKey, number>> = {}): Plan {
  const days = Math.min(6, Math.max(2, Math.round(p.days)));
  const rotation = ROTATION[days];
  const out: Record<string, PlanDay> = {};
  for (const key of rotation) {
    const used = new Set<string>();
    const pick = ([slotKey, cand, role]: TemplateSlot): Slot | null => {
      const id = CANDIDATES[cand].find((c) => {
        const e = exercise(c);
        return e && !used.has(c) && canDo(e, p);
      });
      if (!id) return null;
      used.add(id);
      return { key: slotKey, exerciseId: id, role, ...schemeFor(p.goal, role, p.level) };
    };
    const main = T[key].main.map(pick).filter((s): s is Slot => !!s);
    // Every extra is picked once, so the list stays the same from one time to the next.
    const pool = T[key].extras.map(pick).filter((s): s is Slot => !!s);
    const n = Math.max(0, SLOTS_PER_DAY[p.level] - main.length);
    let extras = pool;
    let later: Slot[] = [];
    const rotating = pool.length > n ? n : 0;
    if (rotating) {
      const start = ((turns[key] ?? 0) * n) % pool.length;
      const ring = [...pool.slice(start), ...pool.slice(0, start)];
      extras = ring.slice(0, n);
      later = ring.slice(n);
    }
    out[key] = { key, slots: [...main, ...extras], rotating, later: later.map((s) => s.exerciseId) };
  }
  const walk = p.goal === 'fat' || p.goal === 'both';
  const week = [0, 1, 2, 3, 4, 5, 6].map((d) =>
    DEFAULT_WEEKDAYS[days].includes(d) ? 'train' : walk && d !== 6 ? 'walk' : 'rest',
  ) as Plan['week'];
  return { split: splitOf(days), rotation, days: out, week, scheme: schemeFor(p.goal, 'compound', p.level) };
}

/**
 * Minutes, rounded to 5: ~40 s per set, the rests, 1.5 min to set up each exercise, plus the
 * warm-up and cool-down (`extraS`, 5 min when not given).
 */
export function estimateMinutes(slots: Pick<Slot, 'sets' | 'restS'>[], extraS = 300) {
  const s = extraS + slots.reduce((t, x) => t + x.sets * 40 + (x.sets - 1) * x.restS + 90, 0);
  return Math.max(10, Math.round(s / 60 / 5) * 5);
}

/** The default week with each workout on its weekday, Monday = 0 (the live week is in schedule.ts). */
export function weekLabels(plan: Plan): (DayKey | 'walk' | 'rest')[] {
  let i = 0;
  return plan.week.map((w) => (w === 'train' ? plan.rotation[i++ % plan.rotation.length] : w));
}

// Daily targets. Mifflin-St Jeor x activity factor; fat loss takes off ~500 kcal.
// Macros: protein 1.6 g per kg, fat about 25% of the calories, carbs the rest (all rounded to 5 g).
export function targets(p: Profile) {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const factor = p.days <= 3 ? 1.375 : p.days <= 5 ? 1.55 : 1.725;
  const maintenance = bmr * factor;
  const cutting = p.goal === 'fat' || p.goal === 'both';
  const floor = p.sex === 'm' ? 1500 : 1200;
  const kcalRounded = Math.round((cutting ? Math.max(floor, maintenance - 500) : maintenance) / 50) * 50;
  const proteinG = Math.round((1.6 * p.weightKg) / 5) * 5;
  const fatG = Math.round((kcalRounded * 0.25) / 9 / 5) * 5;
  return {
    cutting,
    kcal: kcalRounded,
    maintenance: Math.round(maintenance / 50) * 50,
    proteinG,
    fatG,
    carbsG: Math.max(0, Math.round((kcalRounded - proteinG * 4 - fatG * 9) / 4 / 5) * 5),
    steps: cutting ? 8000 : 7000,
  };
}
