import * as SQLite from 'expo-sqlite';
import { useMemo, useSyncExternalStore } from 'react';

// Everything the user creates lives in this one on-device database. Nothing leaves the phone
// except through the backup file the user saves themselves.
export const db = SQLite.openDatabaseSync('elan.db');

const MIGRATIONS: string[] = [
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE workouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    day_key TEXT,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    status TEXT NOT NULL
  );
  CREATE TABLE workout_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    sets_target INTEGER NOT NULL,
    reps_min INTEGER NOT NULL,
    reps_max INTEGER NOT NULL,
    rest_s INTEGER NOT NULL,
    target_kg REAL
  );
  CREATE TABLE sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_exercise_id INTEGER NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
    set_index INTEGER NOT NULL,
    kg REAL NOT NULL,
    reps INTEGER NOT NULL,
    done_at INTEGER NOT NULL
  );
  CREATE TABLE body_weights (date TEXT PRIMARY KEY NOT NULL, kg REAL NOT NULL);
  CREATE TABLE exercise_state (
    exercise_id TEXT PRIMARY KEY NOT NULL,
    kg REAL NOT NULL,
    stalls INTEGER NOT NULL,
    best_reps INTEGER NOT NULL,
    last_reps TEXT NOT NULL,
    reason TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX idx_we_workout ON workout_exercises(workout_id);
  CREATE INDEX idx_we_exercise ON workout_exercises(exercise_id);
  CREATE INDEX idx_sets_we ON sets(workout_exercise_id);
  `,
  // Warm-up and cool-down of each workout: 0 = not done (yet), 1 = done, 2 = skipped.
  `
  ALTER TABLE workouts ADD COLUMN warmup INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE workouts ADD COLUMN cooldown INTEGER NOT NULL DEFAULT 0;
  `,
  // The food log. Each row keeps its food's values per 100 g, so a later change to the food list
  // (or a product changed online) never rewrites what was eaten.
  `
  CREATE TABLE food_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    meal TEXT NOT NULL,
    food_id TEXT NOT NULL,
    name TEXT NOT NULL,
    grams REAL NOT NULL,
    portion TEXT,
    kcal REAL NOT NULL,
    protein REAL NOT NULL,
    carbs REAL NOT NULL,
    fat REAL NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_food_log_date ON food_log(date);
  CREATE TABLE my_foods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    barcode TEXT,
    kcal REAL NOT NULL,
    protein REAL NOT NULL,
    carbs REAL NOT NULL,
    fat REAL NOT NULL,
    portion_name TEXT,
    portion_g REAL,
    created_at INTEGER NOT NULL
  );
  `,
];

export const TABLES = ['settings', 'workouts', 'workout_exercises', 'sets', 'body_weights', 'exercise_state', 'food_log', 'my_foods'] as const;

function migrate() {
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const { user_version } = db.getFirstSync<{ user_version: number }>('PRAGMA user_version') ?? {
    user_version: 0,
  };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[v]);
      db.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
migrate();

// Screens re-read the database whenever something writes to it.
let version = 0;
const listeners = new Set<() => void>();
export function changed() {
  version++;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function useDbVersion() {
  return useSyncExternalStore(subscribe, () => version);
}
/** Runs a synchronous query and re-runs it after any write. */
export function useQuery<T>(fn: () => T, deps: unknown[] = []): T {
  const v = useDbVersion();
  const key = JSON.stringify(deps);
  // Re-runs when the database changes or the (simple) arguments change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => fn(), [v, key]);
}

export function getSetting<T>(key: string, fallback: T): T {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export function setSetting(key: string, value: unknown) {
  if (value === undefined || value === null) {
    db.runSync('DELETE FROM settings WHERE key = ?', key);
  } else {
    db.runSync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      JSON.stringify(value),
    );
  }
  changed();
}

export function useSetting<T>(key: string, fallback: T): T {
  return useQuery(() => getSetting(key, fallback), [key]);
}
