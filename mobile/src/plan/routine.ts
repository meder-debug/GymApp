// Warm-up and cool-down: up to 3 short moves before a workout and up to 3 stretches after.
// Deterministic, from the workout's own exercises, so a swap or an added exercise changes them too.
// Rules (CLAUDE.md "Plan rules"):
//   warm-up   = a few minutes of easy cardio, then 2 moves for the day's focus (upper, lower, full body)
//   cool-down = a stretch for each of the 3 muscle groups the workout trained most, standing ones first
import { exercise, type Muscle } from '@/data/library';

import type { Equipment, Limit, Need } from './plan';

/** `seconds` is per side when `sides` is true (the timer runs it twice, with "switch sides" halfway). */
export type Move = { id: string; seconds: number; sides: boolean };
export type Work = { exerciseId: string; sets: number };
/** `floor`: lying, sitting or kneeling (needs a mat); `jump`: has jumps. Both can be left out in Settings. */
type Candidate = Move & { avoid?: Limit[]; only?: Equipment[]; floor?: boolean; jump?: boolean };

/** The "get ready" countdown before each move. */
export const READY_S = 10;

const mv = (id: string, seconds: number, opts: Partial<Omit<Candidate, 'id' | 'seconds'>> = {}): Candidate => ({
  id,
  seconds,
  sides: false,
  ...opts,
});

// ---------- Warm-up ----------

const PULSE: Candidate[] = [
  mv('3666', 180, { only: ['gym'], avoid: ['knees'] }), // incline treadmill walk
  mv('0798', 180, { only: ['gym'] }), // exercise bike
  mv('3220', 60, { avoid: ['knees'], jump: true }), // jumping jacks
  mv('3636', 60), // high knees against a wall (no jumping)
];

export type Focus = 'upper' | 'lower' | 'full';
const MOBILITY: Record<Focus, Candidate[]> = {
  upper: [
    mv('1167', 30), // chest opener (arm swings)
    mv('3021', 30, { avoid: ['wrists'] }), // scapula push-ups
    mv('1365', 30), // upper back stretch
  ],
  lower: [
    mv('1604', 30, { sides: true, avoid: ['knees'] }), // world's greatest stretch
    mv('1685', 30, { avoid: ['knees'] }), // bodyweight squats
    mv('3013', 30, { floor: true }), // glute bridges
    mv('0257', 30), // knee circles
    mv('1687', 30), // step back and reach (hip flexors)
  ],
  full: [
    mv('1604', 30, { sides: true, avoid: ['knees'] }),
    mv('1167', 30),
    mv('3013', 30, { floor: true }),
    mv('0257', 30),
  ],
};

const LOWER = new Set<Muscle>(['quads', 'hamstrings', 'glutes', 'calves', 'innerThigh', 'outerThigh']);
const UPPER = new Set<Muscle>(['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms']);

/** Lower body when 70% or more of the sets are for the legs, upper body at 30% or less. */
export function focusOf(work: Work[]): Focus {
  let lower = 0;
  let upper = 0;
  for (const w of work) {
    const t = exercise(w.exerciseId)?.t;
    if (t && LOWER.has(t)) lower += w.sets;
    else if (t && UPPER.has(t)) upper += w.sets;
  }
  if (lower + upper === 0) return 'full';
  const share = lower / (lower + upper);
  return share >= 0.7 ? 'lower' : share <= 0.3 ? 'upper' : 'full';
}

function fits(c: Candidate, p: Need) {
  const m = exercise(c.id)?.m;
  return (
    (!c.only || c.only.includes(p.equipment)) &&
    !c.avoid?.some((l) => p.limits.includes(l)) &&
    !(c.floor && p.avoid?.includes('floor')) &&
    !(c.jump && p.avoid?.includes('jump')) &&
    !(m && p.missing?.includes(m))
  );
}

const strip = ({ id, seconds, sides }: Candidate): Move => ({ id, seconds, sides });

export function warmupFor(work: Work[], p: Need): Move[] {
  const pulse = PULSE.find((c) => fits(c, p));
  const mobility = MOBILITY[focusOf(work)].filter((c) => fits(c, p)).slice(0, 2);
  return [...(pulse ? [pulse] : []), ...mobility].map(strip);
}

// ---------- Cool-down ----------

type Group = 'quads' | 'hamstrings' | 'glutes' | 'chest' | 'back' | 'shoulders' | 'triceps' | 'calves' | 'lowerBack' | 'core';
/** Tie-breaker: bigger muscles first. */
const ORDER: Group[] = ['quads', 'hamstrings', 'glutes', 'chest', 'back', 'shoulders', 'triceps', 'calves', 'lowerBack', 'core'];
/** Big groups also count the sets where they help (half); small ones count only as the main muscle. */
const BIG = new Set<Group>(['quads', 'hamstrings', 'glutes', 'chest', 'back']);
const GROUP: Partial<Record<Muscle, Group>> = {
  chest: 'chest',
  biceps: 'chest', // the chest opener stretches the biceps too
  back: 'back',
  shoulders: 'shoulders',
  triceps: 'triceps',
  quads: 'quads',
  hamstrings: 'hamstrings',
  glutes: 'glutes',
  innerThigh: 'glutes',
  outerThigh: 'glutes',
  calves: 'calves',
  lowerBack: 'lowerBack',
  abs: 'core',
  obliques: 'core',
};

const STRETCH: Record<Group, Candidate[]> = {
  chest: [mv('1167', 30)], // chest opener, held
  back: [mv('1346', 30, { floor: true, avoid: ['knees'] }), mv('1365', 30)], // kneeling lat stretch / upper back stretch
  shoulders: [mv('0669', 30, { sides: true })], // arm across the chest
  triceps: [mv('0643', 30, { sides: true, avoid: ['shoulders'] })], // overhead triceps stretch
  quads: [
    mv('0613', 30, { sides: true, floor: true, avoid: ['knees'] }), // lying quad stretch
    mv('1687', 30, { sides: true }), // step-back hip flexor stretch (standing)
  ],
  hamstrings: [
    mv('1576', 30, { sides: true, floor: true }), // lying hamstring stretch
    mv('1585', 30, { sides: true }), // standing hamstring stretch
  ],
  glutes: [mv('1424', 30, { sides: true, floor: true })], // seated glute stretch
  calves: [mv('1377', 30, { sides: true })], // calf stretch against a wall
  lowerBack: [mv('1419', 30, { sides: true, floor: true })], // lying twist
  core: [mv('0794', 30, { sides: true })], // standing side stretch
};

export function groupScores(work: Work[]): Partial<Record<Group, number>> {
  const score: Partial<Record<Group, number>> = {};
  const add = (g: Group | undefined, n: number) => {
    if (g) score[g] = (score[g] ?? 0) + n;
  };
  for (const w of work) {
    const e = exercise(w.exerciseId);
    if (!e || e.k === 'cardio') continue;
    add(GROUP[e.t], w.sets);
    for (const s of e.s) {
      const g = GROUP[s];
      if (g && BIG.has(g) && g !== GROUP[e.t]) add(g, w.sets / 2);
    }
  }
  return score;
}

export function cooldownFor(work: Work[], p: Need): Move[] {
  const score = groupScores(work);
  const ranked = ORDER.filter((g) => (score[g] ?? 0) > 0).sort((a, b) => score[b]! - score[a]! || ORDER.indexOf(a) - ORDER.indexOf(b));
  // Small muscles that only helped (the shoulders in a push-up) fill the list when it is short.
  const helped = new Set(work.flatMap((w) => exercise(w.exerciseId)?.s ?? []).map((m) => GROUP[m]));
  const fillers = ORDER.filter((g) => !ranked.includes(g) && helped.has(g));
  const picked: Candidate[] = [];
  for (const g of [...ranked, ...fillers]) {
    const c = STRETCH[g].find((x) => fits(x, p) && !picked.some((y) => y.id === x.id));
    if (c) picked.push(c);
    if (picked.length === 3) break;
  }
  // Standing stretches first, so you only get down on the floor once.
  return picked.sort((a, b) => Number(!!a.floor) - Number(!!b.floor)).map(strip);
}

// ---------- Timing ----------

/** The time a move takes, both sides included. */
export function moveSeconds(m: Move) {
  return m.sides ? m.seconds * 2 : m.seconds;
}

/** The whole routine, with the "get ready" countdowns. */
export function routineSeconds(moves: Move[]) {
  return moves.reduce((t, m) => t + READY_S + moveSeconds(m), 0);
}
