import { exercise, type Muscle } from '@/data/library';

import { db } from './db';

export type MuscleGroup = 'legs' | 'back' | 'arms' | 'chest' | 'shoulders' | 'core';
const GROUP: Partial<Record<Muscle, MuscleGroup>> = {
  quads: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', innerThigh: 'legs', outerThigh: 'legs',
  back: 'back', lowerBack: 'back',
  biceps: 'arms', triceps: 'arms', forearms: 'arms',
  chest: 'chest', shoulders: 'shoulders', abs: 'core', obliques: 'core',
};

export function muscleGroupOf(m: Muscle | undefined): MuscleGroup | undefined {
  return m ? GROUP[m] : undefined;
}

export function startOfWeek(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // back to Monday
  return x;
}

/** Done sets per muscle group since Monday, counted on each exercise's main muscle. */
export function setsPerMuscle(since = startOfWeek().getTime()) {
  const rows = db.getAllSync<{ exercise_id: string; n: number }>(
    `SELECT we.exercise_id, COUNT(s.id) AS n FROM sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id JOIN workouts w ON w.id = we.workout_id
     WHERE s.done_at >= ? GROUP BY we.exercise_id`,
    since,
  );
  const out: Record<MuscleGroup, number> = { legs: 0, back: 0, arms: 0, chest: 0, shoulders: 0, core: 0 };
  for (const r of rows) {
    const g = GROUP[exercise(r.exercise_id)?.t as Muscle];
    if (g) out[g] += r.n;
  }
  return (Object.entries(out) as [MuscleGroup, number][]).sort((a, b) => b[1] - a[1]);
}

/** First and latest working weight for each exercise trained in the period, biggest gains first. */
export function strengthGains(since: number, limit = 5) {
  const rows = db.getAllSync<{ exercise_id: string; workout_id: number; finished_at: number; kg: number }>(
    `SELECT we.exercise_id, w.id AS workout_id, w.finished_at, MAX(s.kg) AS kg FROM sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id JOIN workouts w ON w.id = we.workout_id
     WHERE w.status = 'done' AND w.finished_at >= ? AND s.kg > 0
     GROUP BY we.exercise_id, w.id ORDER BY w.finished_at`,
    since,
  );
  const by = new Map<string, { first: number; last: number; sessions: number }>();
  for (const r of rows) {
    const g = by.get(r.exercise_id);
    if (!g) by.set(r.exercise_id, { first: r.kg, last: r.kg, sessions: 1 });
    else {
      g.last = r.kg;
      g.sessions++;
    }
  }
  return [...by.entries()]
    .map(([id, g]) => ({ id, ...g, gain: g.last - g.first }))
    .filter((g) => g.sessions >= 2)
    .sort((a, b) => b.gain - a.gain || b.last - a.last)
    .slice(0, limit);
}

export function workoutsSince(since: number) {
  return db.getAllSync<{ id: number; finished_at: number }>(
    "SELECT id, finished_at FROM workouts WHERE status = 'done' AND finished_at >= ? ORDER BY finished_at",
    since,
  );
}

export function firstWorkoutAt(): number | null {
  return db.getFirstSync<{ t: number | null }>("SELECT MIN(finished_at) AS t FROM workouts WHERE status = 'done'")?.t ?? null;
}
