// The food list for the log: Ciqual (ANSES) generic foods, home dishes computed from Ciqual
// ingredients (content/dishes.json), the user's own foods, and packaged products found online
// (Open Food Facts) by barcode or by name. Values are per 100 g; drinks count 1 ml as 1 g.
import type { Lang } from '@/i18n';

import raw from '@/data/generated/foods.json';

export type Portion = { en: string; fr: string; g: number };
export type Source = 'dish' | 'ciqual' | 'mine' | 'off';
export type Food = {
  /** "d:msemen", "c:22010" (Ciqual), "u:3" (made by the user), "b:3017620422003" (barcode). */
  id: string;
  en: string;
  fr: string;
  brand?: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  aka?: string;
  portions: Portion[];
};
export type Macros = { kcal: number; p: number; c: number; f: number };

type Raw = { foods: [string, string, string, number, number, number, number, number][]; extra: Record<string, { aka: string; portions: [string, string, number][] }> };

let LIST: Food[] | null = null;
let BY_ID: Map<string, Food> | null = null;
let INDEX: Map<string, string> | null = null;

/** The foods shipped with the app (dishes first), loaded on first use. */
export function bundled(): Food[] {
  if (!LIST) {
    const r = raw as unknown as Raw;
    LIST = r.foods.map(([id, en, fr, kcal, p, c, f]) => {
      const x = r.extra[id];
      return { id, en, fr, kcal, p, c, f, aka: x?.aka, portions: (x?.portions ?? []).map(([pen, pfr, g]) => ({ en: pen, fr: pfr, g })) };
    });
    BY_ID = new Map(LIST.map((x) => [x.id, x]));
  }
  return LIST;
}

export function bundledFood(id: string): Food | undefined {
  bundled();
  return BY_ID!.get(id);
}

export function sourceOf(id: string): Source {
  return id.startsWith('d:') ? 'dish' : id.startsWith('c:') ? 'ciqual' : id.startsWith('u:') ? 'mine' : 'off';
}

export function foodName(x: Pick<Food, 'en' | 'fr'>, lang: Lang) {
  return (lang === 'fr' ? x.fr : x.en) || x.en || x.fr;
}

export function fold(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hay(x: Food) {
  if (!INDEX) INDEX = new Map();
  let h = INDEX.get(x.id);
  if (h === undefined) {
    h = ` ${fold(`${x.en} ${x.fr} ${x.brand ?? ''} ${x.aka ?? ''}`)} `;
    INDEX.set(x.id, h);
  }
  return h;
}

/**
 * Foods whose names contain every word typed (any language, accents ignored). Ranking: the user's
 * own foods and the home dishes first, then names that start with the first word, then shorter names.
 */
export function searchFoods(query: string, lang: Lang, mine: Food[] = [], limit = 60): Food[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const scored: { x: Food; s: number }[] = [];
  for (const x of [...mine, ...bundled()]) {
    const h = hay(x);
    if (!words.every((w) => h.includes(w))) continue;
    const name = fold(foodName(x, lang));
    let s = 0;
    const src = sourceOf(x.id);
    if (src === 'mine') s += 100;
    if (src === 'dish') s += 60;
    if (name.startsWith(words[0])) s += 30;
    else if (` ${name} `.includes(` ${words[0]} `)) s += 15;
    if (words.every((w) => ` ${name} `.includes(` ${w}`))) s += 10;
    if (x.portions.length) s += 8; // the common ones have portions
    s -= Math.min(20, name.length / 4);
    scored.push({ x, s });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, limit).map((a) => a.x);
}

/** Energy and macros in `grams` of a food given per 100 g. */
export function macrosFor(per100: Macros, grams: number): Macros {
  const k = grams / 100;
  return { kcal: per100.kcal * k, p: per100.p * k, c: per100.c * k, f: per100.f * k };
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce((t, m) => ({ kcal: t.kcal + m.kcal, p: t.p + m.p, c: t.c + m.c, f: t.f + m.f }), { kcal: 0, p: 0, c: 0, f: 0 });
}

// ---------- Open Food Facts (online) ----------

const OFF = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_fr,product_name_en,brands,nutriments,serving_quantity,serving_size';
/** Open Food Facts asks apps to name themselves. No personal data is sent. */
const HEADERS = { 'User-Agent': 'Elan/0.5 (Android; personal gym app)' };

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_fr?: string;
  product_name_en?: string;
  brands?: string;
  serving_quantity?: number | string;
  serving_size?: string;
  nutriments?: Record<string, number | string | undefined>;
};

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
};

/** An Open Food Facts product as a food, or null when it has no name or no nutrition per 100 g. */
export function fromOff(p: OffProduct): Food | null {
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === undefined) {
    const kj = num(n.energy_100g) ?? num(n['energy-kj_100g']);
    if (kj !== undefined) kcal = kj / 4.184;
  }
  const pr = num(n.proteins_100g);
  const c = num(n.carbohydrates_100g);
  const f = num(n.fat_100g);
  const name = (p.product_name_fr || p.product_name || p.product_name_en || '').trim();
  if (!p.code || !name || kcal === undefined || (pr === undefined && c === undefined && f === undefined)) return null;
  const serving = num(p.serving_quantity);
  const brand = (p.brands ?? '').split(',')[0].trim() || undefined;
  return {
    id: `b:${p.code}`,
    en: (p.product_name_en || p.product_name || name).trim(),
    fr: name,
    brand,
    kcal: Math.round(kcal),
    p: pr ?? 0,
    c: c ?? 0,
    f: f ?? 0,
    portions: serving && serving > 0 ? [{ en: '1 serving', fr: '1 portion', g: serving }] : [],
  };
}

/** Products found online stay here for the session, so the amount screen can show them. */
export const offCache = new Map<string, Food>();

export type Lookup = { food: Food | null; error?: 'offline' };

export async function lookupBarcode(code: string): Promise<Lookup> {
  try {
    const r = await fetch(`${OFF}/api/v2/product/${encodeURIComponent(code)}?fields=${FIELDS}`, { headers: HEADERS });
    if (r.status === 404) return { food: null };
    const j = (await r.json()) as { status?: number; product?: OffProduct };
    const food = j.status === 1 && j.product ? fromOff({ ...j.product, code: j.product.code || code }) : null;
    if (food) offCache.set(food.id, food);
    return { food };
  } catch {
    return { food: null, error: 'offline' };
  }
}

export async function searchOnline(query: string): Promise<{ foods: Food[]; error?: 'offline' }> {
  try {
    const url = `${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=25&fields=${FIELDS}`;
    const r = await fetch(url, { headers: HEADERS });
    const j = (await r.json()) as { products?: OffProduct[] };
    const foods = (j.products ?? []).map(fromOff).filter((x): x is Food => !!x);
    for (const x of foods) offCache.set(x.id, x);
    return { foods };
  } catch {
    return { foods: [], error: 'offline' };
  }
}
