// The week adapts to when the user actually trains. No fixed weekdays to obey:
//   - the next workout is the one done least recently (never done first, then rotation order), so a
//     skipped day loses nothing and picking another workout keeps the skipped one first in line;
//   - the workouts still owed this week go on the remaining days, preferring the weekdays the user
//     usually trains on (learned from the last 6 weeks), today rather than later, and avoiding
//     back-to-back days (full body: only when nothing else fits) and Sundays;
//   - after 3 weeks of training more or fewer days than planned, the app offers to change the number.
import type { DayKey } from './plan';

/** Monday = 0. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type WeekDay =
  | { kind: 'done'; key: DayKey | null }
  | { kind: 'train'; key: DayKey }
  | { kind: 'walk' | 'rest'; past: boolean };

/** Weekdays suggested before there is any history (CLAUDE.md "Plan rules"). */
export const DEFAULT_WEEKDAYS: Record<number, number[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

/** The next `n` workouts. `lastDone` holds when each workout was last finished (any increasing number). */
export function upcoming(rotation: DayKey[], lastDone: Partial<Record<string, number>>, n = rotation.length): DayKey[] {
  const when = new Map(rotation.map((k) => [k, lastDone[k] ?? -Infinity]));
  let clock = Math.max(0, ...rotation.map((k) => lastDone[k] ?? 0));
  const out: DayKey[] = [];
  for (let i = 0; i < n; i++) {
    let best = rotation[0];
    for (const k of rotation) if (when.get(k)! < when.get(best)!) best = k;
    out.push(best);
    when.set(best, ++clock);
  }
  return out;
}

const PRIOR = 1.5; // the default weekdays count like 1.5 weeks of history
const SUNDAY = -3; // rest by default; about 5 weeks of Sunday workouts make it a training day
const TODAY = 0.25; // sooner is better than later in the week
// Cost of two training days in a row: full body works the same muscles every time.
const adjacentCost = (target: number) => (target <= 3 ? 4 : 0.75);

/**
 * How much the user likes training on each weekday: the default days, plus one point for each of the
 * recent weeks with a workout on that weekday. Sunday starts below zero (rest by default).
 */
export function weekdayScores(days: number, history: { week: string; weekday: number }[]): number[] {
  const defaults = DEFAULT_WEEKDAYS[Math.min(6, Math.max(2, days))];
  const weeks = [0, 1, 2, 3, 4, 5, 6].map(() => new Set<string>());
  for (const h of history) weeks[h.weekday].add(h.week);
  return weeks.map((w, d) => (defaults.includes(d) ? PRIOR : 0) + (d === 6 ? SUNDAY : 0) + w.size);
}

/** The best `k` days among `candidates`: highest scores, fewest back-to-back days, earliest on a tie. */
function pickDays(candidates: number[], k: number, scores: number[], taken: number[], adjacentCost: number): number[] {
  let best: number[] = [];
  let bestScore = -Infinity;
  const choose = (from: number, picked: number[]) => {
    if (picked.length === k) {
      const all = new Set([...picked, ...taken]);
      const adjacent = [...all].filter((d) => all.has(d + 1)).length;
      const score = picked.reduce((t, d) => t + scores[d], 0) - adjacentCost * adjacent;
      if (score > bestScore + 1e-9) {
        best = picked;
        bestScore = score;
      }
      return;
    }
    for (let i = from; i <= candidates.length - (k - picked.length); i++) choose(i + 1, [...picked, candidates[i]]);
  };
  choose(0, []);
  return best;
}

/**
 * This week, Monday first: the workouts done, the ones still to do on the days left (from today, or
 * from tomorrow once today's workout is done), and walk or rest days for the rest.
 */
export function weekSchedule(o: {
  target: number;
  today: Weekday;
  done: { weekday: number; key: DayKey | null }[];
  next: DayKey[];
  scores: number[];
  walk: boolean;
}): WeekDay[] {
  const doneDays = [...new Set(o.done.map((d) => d.weekday))];
  const from = doneDays.includes(o.today) ? o.today + 1 : o.today;
  const candidates = [0, 1, 2, 3, 4, 5, 6].filter((d) => d >= from && !doneDays.includes(d));
  const k = Math.min(Math.max(0, o.target - o.done.length), candidates.length);
  const scores = o.scores.map((s, d) => (d === o.today ? s + TODAY : s));
  const train = pickDays(candidates, k, scores, doneDays, adjacentCost(o.target)).sort((a, b) => a - b);
  const keys = assignKeys(train, o.next, o.today, (d) => o.done.filter((x) => x.weekday === d).pop()?.key ?? null);
  return [0, 1, 2, 3, 4, 5, 6].map((d): WeekDay => {
    const done = o.done.filter((x) => x.weekday === d);
    if (done.length) return { kind: 'done', key: done[done.length - 1].key };
    const i = train.indexOf(d);
    if (i >= 0) return { kind: 'train', key: keys[i] };
    return { kind: o.walk && d !== 6 ? 'walk' : 'rest', past: d < o.today };
  });
}

/** "upA" -> "up": workouts of the same family train the same muscles. */
const family = (k: DayKey | null) => k?.replace(/[AB]$/, '') ?? null;

/**
 * The workouts in order on the training days, except that a later day (not today: Today shows the next
 * workout) takes the next workout of another family rather than the same muscles two days running.
 */
function assignKeys(train: number[], next: DayKey[], today: number, doneOn: (d: number) => DayKey | null): DayKey[] {
  const queue = train.map((_, i) => next[i % next.length]);
  for (let i = 0; i < queue.length; i++) {
    const d = train[i];
    if (d <= today) continue;
    const before = train[i - 1] === d - 1 ? queue[i - 1] : doneOn(d - 1);
    if (!before || family(queue[i]) !== family(before)) continue;
    const j = queue.findIndex((k, x) => x > i && family(k) !== family(before));
    if (j > 0) [queue[i], queue[j]] = [queue[j], queue[i]];
    else {
      // Nothing else left this week: bring in the next workout of another family.
      const other = next.find((k) => family(k) !== family(before) && !queue.includes(k));
      if (other) queue[i] = other;
    }
  }
  return queue;
}

/**
 * Workouts per week to suggest instead of `current`, or null. `counts` holds the workouts of each full
 * week since the plan (or its number of days) last changed, newest first. Weeks without any workout
 * (holidays, illness) don't count. Needs 3 weeks all above or all below the plan.
 */
export function suggestDays(counts: number[], current: number): number | null {
  const weeks = counts.filter((c) => c > 0).slice(0, 3);
  if (weeks.length < 3) return null;
  if (!weeks.every((c) => c < current) && !weeks.every((c) => c > current)) return null;
  const n = Math.min(6, Math.max(2, Math.round(weeks.reduce((a, b) => a + b, 0) / weeks.length)));
  return n === current ? null : n;
}
