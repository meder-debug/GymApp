import { exercise } from '@/data/library';
import { buildPlan, type DayKey, type Plan, type Profile, schemeFor } from '@/plan/plan';
import { type ExerciseState, nextState, type Reason } from '@/plan/progression';
import { cooldownFor, routineSeconds, warmupFor, type Work } from '@/plan/routine';
import { suggestDays, upcoming, weekdayScores, weekSchedule, type WeekDay, type Weekday } from '@/plan/schedule';

import { changed, db, getSetting, setSetting } from './db';

export type WorkoutRow = {
  id: number;
  name: string;
  day_key: string | null;
  started_at: number;
  finished_at: number | null;
  status: 'active' | 'done';
  /** 0 = not done (yet), 1 = done, 2 = skipped. */
  warmup: number;
  cooldown: number;
};
export type WorkoutExerciseRow = {
  id: number;
  workout_id: number;
  exercise_id: string;
  position: number;
  sets_target: number;
  reps_min: number;
  reps_max: number;
  rest_s: number;
  target_kg: number | null;
};
export type SetRow = { id: number; workout_exercise_id: number; set_index: number; kg: number; reps: number; done_at: number };

export function todayISO(d = new Date()) {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

// ---------- Profile and plan ----------

export function getProfile(): Profile | null {
  return getSetting<Profile | null>('profile', null);
}

export function saveProfile(p: Profile) {
  const before = getProfile();
  setSetting('profile', p);
  if (!getSetting<string | null>('planStart', null)) setSetting('planStart', todayISO());
  if (before && before.days !== p.days) setSetting('daysSince', todayISO());
  logWeight(todayISO(), p.weightKg);
}

/** Changes some answers without touching the rest (Settings: floor, jumping, the gym's machines). */
export function updateProfile(patch: Partial<Profile>) {
  const p = getProfile();
  if (p) setSetting('profile', { ...p, ...patch });
}

/** How many times each workout was finished: it decides which extras come up next (plan.ts). */
export function planTurns(): Partial<Record<DayKey, number>> {
  const rows = db.getAllSync<{ day_key: DayKey; n: number }>(
    "SELECT day_key, COUNT(*) AS n FROM workouts WHERE status = 'done' AND day_key IS NOT NULL GROUP BY day_key",
  );
  return Object.fromEntries(rows.map((r) => [r.day_key, r.n]));
}

export function getPlan(): Plan | null {
  const p = getProfile();
  return p ? buildPlan(p, planTurns()) : null;
}

/** The next plan workouts, the one done least recently first (schedule.ts). */
export function upcomingKeys(plan: Plan): DayKey[] {
  const rows = db.getAllSync<{ day_key: string; t: number }>(
    "SELECT day_key, MAX(finished_at) AS t FROM workouts WHERE status = 'done' AND day_key IS NOT NULL GROUP BY day_key",
  );
  return upcoming(plan.rotation, Object.fromEntries(rows.map((r) => [r.day_key, r.t])));
}

/** Today's workout: the one the user picked today, otherwise the next one. */
export function todayKey(plan: Plan): DayKey {
  const pick = getSetting<{ date: string; key: DayKey } | null>('pick', null);
  if (pick && pick.date === todayISO() && plan.rotation.includes(pick.key)) return pick.key;
  return upcomingKeys(plan)[0];
}

/** Picks another workout of the plan for today (picking the next one clears the choice). */
export function pickWorkout(plan: Plan, key: DayKey) {
  setSetting('pick', key === upcomingKeys(plan)[0] ? null : { date: todayISO(), key });
}

// ---------- The week, adapted to when the user trains ----------

const DAY = 86400000;
const weekdayOf = (d: Date) => ((d.getDay() + 6) % 7) as Weekday;
/** Midnight on the Monday of that week. */
function mondayOf(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekdayOf(d));
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function doneBetween(from: Date, to: Date) {
  return db.getAllSync<{ day_key: string | null; started_at: number }>(
    "SELECT day_key, started_at FROM workouts WHERE status = 'done' AND started_at >= ? AND started_at < ? ORDER BY started_at",
    from.getTime(), to.getTime(),
  );
}

export type Week = {
  days: WeekDay[];
  today: Weekday;
  done: number;
  target: number;
  /** Fewer workouts done than the usual days so far: the rest of the week moved. */
  behind: boolean;
  /** More workouts left than days left. */
  tight: boolean;
};

/** This week: workouts done, and the ones left on the days the user usually trains. */
export function thisWeek(plan: Plan, p: Profile): Week {
  const now = new Date();
  const monday = mondayOf(now);
  const today = weekdayOf(now);
  const done = doneBetween(monday, addDays(monday, 7)).map((w) => ({ weekday: weekdayOf(new Date(w.started_at)), key: w.day_key as DayKey | null }));
  const history = doneBetween(addDays(monday, -42), monday).map((w) => {
    const d = new Date(w.started_at);
    return { week: todayISO(mondayOf(d)), weekday: weekdayOf(d) };
  });
  const scores = weekdayScores(p.days, history);
  const walk = p.goal === 'fat' || p.goal === 'both';
  const next = upcomingKeys(plan);
  const pick = todayKey(plan);
  // A workout picked for today goes first, then the others in their usual order.
  const order = [pick, ...next.filter((k) => k !== pick)];
  const days = weekSchedule({ target: p.days, today, done, next: order, scores, walk });
  const usual = weekSchedule({ target: p.days, today: 0, done: [], next: order, scores, walk });
  const dueSoFar = usual.slice(0, today).filter((d) => d.kind === 'train').length;
  const left = Math.max(0, p.days - done.length);
  const planned = days.filter((d) => d.kind === 'train').length;
  return { days, today, done: done.length, target: p.days, behind: done.length < dueSoFar && planned >= left, tight: planned < left };
}

/**
 * Days per week to suggest when the user has trained more or fewer days than planned for 3 weeks
 * (schedule.ts `suggestDays`). Quiet for 3 weeks after "Keep my plan".
 */
export function daysSuggestion(p: Profile): number | null {
  const dismissed = getSetting<string | null>('daysHint', null);
  if (dismissed && Date.now() - new Date(`${dismissed}T00:00:00`).getTime() < 21 * DAY) return null;
  const since = getSetting<string | null>('daysSince', null) ?? getSetting<string | null>('planStart', null);
  if (!since) return null;
  const start = new Date(`${since}T00:00:00`);
  const monday = mondayOf(new Date());
  const counts: number[] = [];
  for (let i = 1; i <= 6; i++) {
    const from = addDays(monday, -7 * i);
    if (from < start) break;
    counts.push(doneBetween(from, addDays(from, 7)).length);
  }
  return suggestDays(counts, p.days);
}

export function switchDays(days: number) {
  const p = getProfile();
  if (!p) return;
  setSetting('profile', { ...p, days });
  setSetting('daysSince', todayISO());
  setSetting('pick', null);
}

export function keepDays() {
  setSetting('daysHint', todayISO());
}

/** Week number since the plan started (1-based). */
export function planWeek() {
  const start = getSetting<string | null>('planStart', null);
  if (!start) return 1;
  const days = Math.floor((Date.now() - new Date(`${start}T00:00:00`).getTime()) / 86400000);
  return Math.max(1, Math.floor(days / 7) + 1);
}

// ---------- Progression state ----------

type StateRow = { exercise_id: string; kg: number; stalls: number; best_reps: number; last_reps: string; reason: string };

export function getState(exerciseId: string): ExerciseState | undefined {
  const r = db.getFirstSync<StateRow>('SELECT * FROM exercise_state WHERE exercise_id = ?', exerciseId);
  if (!r) return undefined;
  return { kg: r.kg, stalls: r.stalls, bestReps: r.best_reps, lastReps: JSON.parse(r.last_reps), reason: r.reason as Reason };
}

function putState(exerciseId: string, s: ExerciseState) {
  db.runSync(
    `INSERT INTO exercise_state (exercise_id, kg, stalls, best_reps, last_reps, reason, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(exercise_id) DO UPDATE SET kg = excluded.kg, stalls = excluded.stalls, best_reps = excluded.best_reps,
       last_reps = excluded.last_reps, reason = excluded.reason, updated_at = excluded.updated_at`,
    exerciseId, s.kg, s.stalls, s.bestReps, JSON.stringify(s.lastReps), s.reason, Date.now(),
  );
}

// ---------- Exercises added to today's workout from the library ----------

export function todayExtras(): string[] {
  const x = getSetting<{ date: string; ids: string[] } | null>('extras', null);
  return x && x.date === todayISO() ? x.ids : [];
}

/** Adds to the running workout if there is one, otherwise to the list for today's workout. */
export function addToToday(exerciseId: string): 'workout' | 'today' | 'already' {
  const active = activeWorkout();
  if (active) {
    const has = db.getFirstSync('SELECT 1 FROM workout_exercises WHERE workout_id = ? AND exercise_id = ?', active.id, exerciseId);
    if (has) return 'already';
    addToWorkout(active.id, exerciseId);
    return 'workout';
  }
  if (isPlannedToday(exerciseId)) return 'already';
  const ids = todayExtras();
  if (!ids.includes(exerciseId)) setSetting('extras', { date: todayISO(), ids: [...ids, exerciseId] });
  return 'today';
}

/** True when the exercise is already in the next plan workout, or in the running one. */
export function isPlannedToday(exerciseId: string) {
  const active = activeWorkout();
  if (active) return !!db.getFirstSync('SELECT 1 FROM workout_exercises WHERE workout_id = ? AND exercise_id = ?', active.id, exerciseId);
  const plan = getPlan();
  return !!plan && plan.days[todayKey(plan)].slots.some((s) => s.exerciseId === exerciseId);
}

export function removeExtra(exerciseId: string) {
  setSetting('extras', { date: todayISO(), ids: todayExtras().filter((i) => i !== exerciseId) });
}

/** The exercises and sets the next workout will start with: the plan's, then the ones added today. */
export function plannedWork(plan: Plan, key: DayKey): Work[] {
  const slots = plan.days[key].slots;
  const extras = todayExtras().filter((id) => exercise(id) && !slots.some((s) => s.exerciseId === id));
  return [...slots.map((s) => ({ exerciseId: s.exerciseId, sets: s.sets })), ...extras.map((id) => ({ exerciseId: id, sets: defaultScheme(id).sets }))];
}

// ---------- Warm-up and cool-down ----------

/** `null` until the user has answered (setup, the card on Today, or Settings). */
export function routinePrefs(): { warmup: boolean | null; cooldown: boolean | null } {
  return { warmup: getSetting<boolean | null>('warmup', null), cooldown: getSetting<boolean | null>('cooldown', null) };
}

export function setRoutinePrefs(warmup: boolean, cooldown: boolean) {
  setSetting('warmup', warmup);
  setSetting('cooldown', cooldown);
}

/** The warm-up and cool-down for these exercises, from the user's equipment and joints to protect. */
export function routinesFor(work: Work[]) {
  const p = getProfile() ?? { equipment: 'gym' as const, limits: [] };
  return { warmup: warmupFor(work, p), cooldown: cooldownFor(work, p) };
}

/** Seconds the warm-up and cool-down add to a workout (5 min for warming up until the user answers). */
export function routineExtraSeconds(work: Work[]) {
  const prefs = routinePrefs();
  if (prefs.warmup === null && prefs.cooldown === null) return 300;
  const r = routinesFor(work);
  return (prefs.warmup ? routineSeconds(r.warmup) : 0) + (prefs.cooldown ? routineSeconds(r.cooldown) : 0);
}

export function setRoutineStatus(workoutId: number, kind: 'warmup' | 'cooldown', status: 0 | 1 | 2) {
  db.runSync(`UPDATE workouts SET ${kind === 'warmup' ? 'warmup' : 'cooldown'} = ? WHERE id = ?`, status, workoutId);
  changed();
}

function defaultScheme(exerciseId: string) {
  const p = getProfile();
  const e = exercise(exerciseId);
  if (e?.k === 'cardio') return { sets: 1, repsMin: 10, repsMax: 20, restS: 60 };
  if (e?.k === 'stretch' || e?.k === 'hold') return { sets: 2, repsMin: 20, repsMax: 30, restS: 45 };
  return schemeFor(p?.goal ?? 'muscle', 'accessory', p?.level ?? 'new');
}

// ---------- Workouts ----------

export function activeWorkout(): WorkoutRow | null {
  return db.getFirstSync<WorkoutRow>("SELECT * FROM workouts WHERE status = 'active' ORDER BY id DESC LIMIT 1");
}

export function startWorkout(plan: Plan | null, dayKey: DayKey | null, name: string): number {
  const now = Date.now();
  let id = 0;
  db.withTransactionSync(() => {
    id = db.runSync("INSERT INTO workouts (name, day_key, started_at, status) VALUES (?, ?, ?, 'active')", name, dayKey, now)
      .lastInsertRowId;
    let pos = 0;
    const slots = plan && dayKey ? plan.days[dayKey].slots : [];
    for (const s of slots) {
      db.runSync(
        `INSERT INTO workout_exercises (workout_id, exercise_id, position, sets_target, reps_min, reps_max, rest_s, target_kg)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id, s.exerciseId, pos++, s.sets, s.repsMin, s.repsMax, s.restS, getState(s.exerciseId)?.kg ?? null,
      );
    }
    for (const exId of todayExtras()) {
      if (slots.some((s) => s.exerciseId === exId)) continue;
      const sc = defaultScheme(exId);
      db.runSync(
        `INSERT INTO workout_exercises (workout_id, exercise_id, position, sets_target, reps_min, reps_max, rest_s, target_kg)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id, exId, pos++, sc.sets, sc.repsMin, sc.repsMax, sc.restS, getState(exId)?.kg ?? null,
      );
    }
    db.runSync("DELETE FROM settings WHERE key IN ('extras', 'pick')");
  });
  changed();
  return id;
}

export function addToWorkout(workoutId: number, exerciseId: string) {
  const pos = db.getFirstSync<{ p: number }>('SELECT COALESCE(MAX(position), -1) + 1 AS p FROM workout_exercises WHERE workout_id = ?', workoutId)!.p;
  const sc = defaultScheme(exerciseId);
  db.runSync(
    `INSERT INTO workout_exercises (workout_id, exercise_id, position, sets_target, reps_min, reps_max, rest_s, target_kg)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    workoutId, exerciseId, pos, sc.sets, sc.repsMin, sc.repsMax, sc.restS, getState(exerciseId)?.kg ?? null,
  );
  changed();
}

export type WorkoutDetail = {
  workout: WorkoutRow;
  exercises: (WorkoutExerciseRow & { sets: SetRow[] })[];
};

export function workoutDetail(id: number): WorkoutDetail | null {
  const workout = db.getFirstSync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', id);
  if (!workout) return null;
  const exs = db.getAllSync<WorkoutExerciseRow>('SELECT * FROM workout_exercises WHERE workout_id = ? ORDER BY position, id', id);
  const sets = db.getAllSync<SetRow>(
    `SELECT s.* FROM sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
     WHERE we.workout_id = ? ORDER BY s.set_index, s.id`,
    id,
  );
  return { workout, exercises: exs.map((e) => ({ ...e, sets: sets.filter((s) => s.workout_exercise_id === e.id) })) };
}

export function logSet(weId: number, setIndex: number, kg: number, reps: number) {
  db.runSync('INSERT INTO sets (workout_exercise_id, set_index, kg, reps, done_at) VALUES (?, ?, ?, ?, ?)', weId, setIndex, kg, reps, Date.now());
  changed();
}

export function deleteSet(setId: number) {
  db.runSync('DELETE FROM sets WHERE id = ?', setId);
  changed();
}

export function addSet(weId: number) {
  db.runSync('UPDATE workout_exercises SET sets_target = sets_target + 1 WHERE id = ?', weId);
  changed();
}

/** "Machine taken": same sets, reps and rest on another exercise. Logged sets stay with the old one. */
export function swapExercise(weId: number, newExerciseId: string) {
  const we = db.getFirstSync<WorkoutExerciseRow>('SELECT * FROM workout_exercises WHERE id = ?', weId);
  if (!we) return;
  const done = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM sets WHERE workout_exercise_id = ?', weId)!.n;
  const kg = getState(newExerciseId)?.kg ?? null;
  db.withTransactionSync(() => {
    if (done === 0) {
      db.runSync('UPDATE workout_exercises SET exercise_id = ?, target_kg = ? WHERE id = ?', newExerciseId, kg, weId);
    } else {
      db.runSync('UPDATE workout_exercises SET sets_target = ? WHERE id = ?', done, weId);
      db.runSync('UPDATE workout_exercises SET position = position + 1 WHERE workout_id = ? AND position > ?', we.workout_id, we.position);
      db.runSync(
        `INSERT INTO workout_exercises (workout_id, exercise_id, position, sets_target, reps_min, reps_max, rest_s, target_kg)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        we.workout_id, newExerciseId, we.position + 1, Math.max(1, we.sets_target - done), we.reps_min, we.reps_max, we.rest_s, kg,
      );
    }
  });
  changed();
}

/** "Do it later": move to the end of the workout. */
export function moveToEnd(weId: number) {
  const we = db.getFirstSync<WorkoutExerciseRow>('SELECT * FROM workout_exercises WHERE id = ?', weId);
  if (!we) return;
  const max = db.getFirstSync<{ p: number }>('SELECT MAX(position) AS p FROM workout_exercises WHERE workout_id = ?', we.workout_id)!.p;
  db.runSync('UPDATE workout_exercises SET position = ? WHERE id = ?', max + 1, weId);
  changed();
}

/** Ends the workout, drops untouched exercises and updates what to lift next time. */
export function finishWorkout(id: number): 'saved' | 'discarded' {
  const d = workoutDetail(id);
  if (!d) return 'discarded';
  const total = d.exercises.reduce((t, e) => t + e.sets.length, 0);
  if (total === 0) {
    discardWorkout(id);
    return 'discarded';
  }
  db.withTransactionSync(() => {
    const seen = new Set<string>();
    for (const we of d.exercises) {
      if (!we.sets.length) {
        db.runSync('DELETE FROM workout_exercises WHERE id = ?', we.id);
        continue;
      }
      if (seen.has(we.exercise_id)) continue;
      seen.add(we.exercise_id);
      const all = d.exercises.filter((x) => x.exercise_id === we.exercise_id).flatMap((x) => x.sets);
      const next = nextState(getState(we.exercise_id), all, { sets: we.sets_target, repsMax: we.reps_max });
      if (next) putState(we.exercise_id, next);
    }
    db.runSync("UPDATE workouts SET status = 'done', finished_at = ? WHERE id = ?", Date.now(), id);
  });
  changed();
  return 'saved';
}

export function discardWorkout(id: number) {
  db.runSync('DELETE FROM workouts WHERE id = ?', id);
  changed();
}

/** Sets from the last finished workout that included this exercise. */
export function lastTime(exerciseId: string, excludeWorkoutId?: number): SetRow[] {
  const w = db.getFirstSync<{ id: number }>(
    `SELECT w.id FROM workouts w JOIN workout_exercises we ON we.workout_id = w.id
     WHERE we.exercise_id = ? AND w.status = 'done' AND w.id != ? ORDER BY w.finished_at DESC LIMIT 1`,
    exerciseId, excludeWorkoutId ?? -1,
  );
  if (!w) return [];
  return db.getAllSync<SetRow>(
    `SELECT s.* FROM sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
     WHERE we.workout_id = ? AND we.exercise_id = ? ORDER BY s.set_index, s.id`,
    w.id, exerciseId,
  );
}

export function history(limit = 20) {
  return db.getAllSync<WorkoutRow & { sets: number; volume: number }>(
    `SELECT w.*, COUNT(s.id) AS sets, COALESCE(SUM(s.kg * s.reps), 0) AS volume
     FROM workouts w LEFT JOIN workout_exercises we ON we.workout_id = w.id LEFT JOIN sets s ON s.workout_exercise_id = we.id
     WHERE w.status = 'done' GROUP BY w.id ORDER BY w.finished_at DESC LIMIT ?`,
    limit,
  );
}

// ---------- Body weight ----------

export function logWeight(date: string, kg: number) {
  db.runSync('INSERT INTO body_weights (date, kg) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET kg = excluded.kg', date, kg);
  changed();
}

export function weights(sinceISO?: string) {
  return db.getAllSync<{ date: string; kg: number }>(
    'SELECT date, kg FROM body_weights WHERE date >= ? ORDER BY date',
    sinceISO ?? '0000-00-00',
  );
}
