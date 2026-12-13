import { bundledFood, foodName, macrosFor, offCache, sumMacros, type Food, type Macros } from '@/food/foods';
import type { Lang } from '@/i18n';

import { changed, db } from './db';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type LogRow = {
  id: number;
  date: string;
  meal: Meal;
  food_id: string;
  name: string;
  grams: number;
  portion: string | null;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  created_at: number;
};
type MyFoodRow = {
  id: number;
  name: string;
  barcode: string | null;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  portion_name: string | null;
  portion_g: number | null;
};

/** The meal for the time of day, for the "Add" button on Today's food. */
export function mealNow(d = new Date()): Meal {
  const h = d.getHours();
  return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 18 ? 'snack' : 'dinner';
}

const per100 = (r: Pick<LogRow, 'kcal' | 'protein' | 'carbs' | 'fat'>): Macros => ({ kcal: r.kcal, p: r.protein, c: r.carbs, f: r.fat });
export const rowMacros = (r: LogRow) => macrosFor(per100(r), r.grams);

// ---------- The user's own foods ----------

function fromMine(r: MyFoodRow): Food {
  return {
    id: `u:${r.id}`,
    en: r.name,
    fr: r.name,
    kcal: r.kcal,
    p: r.protein,
    c: r.carbs,
    f: r.fat,
    aka: r.barcode ?? undefined,
    portions: r.portion_name && r.portion_g ? [{ en: r.portion_name, fr: r.portion_name, g: r.portion_g }] : [],
  };
}

export function myFoods(): Food[] {
  return db.getAllSync<MyFoodRow>('SELECT * FROM my_foods ORDER BY name').map(fromMine);
}

export function myFoodByBarcode(code: string): Food | null {
  const r = db.getFirstSync<MyFoodRow>('SELECT * FROM my_foods WHERE barcode = ? ORDER BY id DESC LIMIT 1', code);
  return r ? fromMine(r) : null;
}

export function saveMyFood(x: { name: string; barcode?: string; kcal: number; p: number; c: number; f: number; portionName?: string; portionG?: number }): string {
  const id = db.runSync(
    `INSERT INTO my_foods (name, barcode, kcal, protein, carbs, fat, portion_name, portion_g, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    x.name, x.barcode ?? null, x.kcal, x.p, x.c, x.f, x.portionName || null, x.portionG || null, Date.now(),
  ).lastInsertRowId;
  changed();
  return `u:${id}`;
}

/** Any food by id: shipped, the user's, found online this session, or the last time it was logged. */
export function getFood(id: string): Food | undefined {
  if (id.startsWith('d:') || id.startsWith('c:')) return bundledFood(id);
  if (id.startsWith('u:')) {
    const r = db.getFirstSync<MyFoodRow>('SELECT * FROM my_foods WHERE id = ?', Number(id.slice(2)));
    return r ? fromMine(r) : undefined;
  }
  const cached = offCache.get(id);
  if (cached) return cached;
  const r = db.getFirstSync<LogRow>('SELECT * FROM food_log WHERE food_id = ? ORDER BY created_at DESC LIMIT 1', id);
  return r ? { id, en: r.name, fr: r.name, kcal: r.kcal, p: r.protein, c: r.carbs, f: r.fat, portions: [] } : undefined;
}

/** The name to show for a log row: shipped foods follow the app's language. */
export function rowName(r: LogRow, lang: Lang) {
  const x = r.food_id.startsWith('d:') || r.food_id.startsWith('c:') ? bundledFood(r.food_id) : undefined;
  return x ? foodName(x, lang) : r.name;
}

// ---------- The log ----------

export function logFood(date: string, meal: Meal, food: Food, grams: number, portion: string | null, lang: Lang) {
  db.runSync(
    `INSERT INTO food_log (date, meal, food_id, name, grams, portion, kcal, protein, carbs, fat, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    date, meal, food.id, foodName(food, lang), grams, portion, food.kcal, food.p, food.c, food.f, Date.now(),
  );
  changed();
}

export function updateLog(id: number, meal: Meal, grams: number, portion: string | null) {
  db.runSync('UPDATE food_log SET meal = ?, grams = ?, portion = ? WHERE id = ?', meal, grams, portion, id);
  changed();
}

export function deleteLog(id: number) {
  db.runSync('DELETE FROM food_log WHERE id = ?', id);
  changed();
}

export function logRow(id: number): LogRow | null {
  return db.getFirstSync<LogRow>('SELECT * FROM food_log WHERE id = ?', id);
}

export function dayLog(date: string): LogRow[] {
  return db.getAllSync<LogRow>('SELECT * FROM food_log WHERE date = ? ORDER BY created_at', date);
}

export function dayTotals(date: string): Macros {
  return sumMacros(dayLog(date).map(rowMacros));
}

/** Copies a meal from another day (e.g. yesterday's breakfast). Returns how many foods were added. */
export function copyMeal(from: string, to: string, meal: Meal): number {
  const rows = dayLog(from).filter((r) => r.meal === meal);
  const now = Date.now();
  db.withTransactionSync(() => {
    rows.forEach((r, i) =>
      db.runSync(
        `INSERT INTO food_log (date, meal, food_id, name, grams, portion, kcal, protein, carbs, fat, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        to, meal, r.food_id, r.name, r.grams, r.portion, r.kcal, r.protein, r.carbs, r.fat, now + i,
      ),
    );
  });
  if (rows.length) changed();
  return rows.length;
}

/** Foods logged lately, the most recent first, with the amount used last time. */
export function recentFoods(limit = 25): { food: Food; grams: number; portion: string | null }[] {
  const rows = db.getAllSync<LogRow>(
    `SELECT f.* FROM food_log f JOIN (SELECT food_id, MAX(created_at) AS t FROM food_log GROUP BY food_id) l
       ON l.food_id = f.food_id AND l.t = f.created_at ORDER BY f.created_at DESC LIMIT ?`,
    limit,
  );
  const out: { food: Food; grams: number; portion: string | null }[] = [];
  for (const r of rows) {
    const food = getFood(r.food_id);
    if (food) out.push({ food, grams: r.grams, portion: r.portion });
  }
  return out;
}

/** Calories per day for the last `days` days with something logged (for the week view). */
export function dailyKcal(fromISO: string, toISO: string): { date: string; kcal: number }[] {
  return db.getAllSync<{ date: string; kcal: number }>(
    'SELECT date, SUM(grams * kcal / 100) AS kcal FROM food_log WHERE date >= ? AND date <= ? GROUP BY date ORDER BY date',
    fromISO, toISO,
  );
}
