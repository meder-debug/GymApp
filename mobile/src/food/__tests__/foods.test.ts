import { describe, expect, it } from '@jest/globals';

import { bundled, bundledFood, fromOff, macrosFor, searchFoods, sumMacros } from '../foods';

describe('the food list', () => {
  it('ships Ciqual foods and the home dishes, dishes first', () => {
    const all = bundled();
    expect(all.length).toBeGreaterThan(3000);
    expect(all[0].id.startsWith('d:')).toBe(true);
  });

  it("has every dish the owner eats, with believable values per 100 g", () => {
    const range: Record<string, [number, number]> = {
      'd:msemen': [280, 380],
      'd:beghrir': [150, 230],
      'd:harcha': [300, 420],
      'd:rfissa': [150, 260],
      'd:tagine-beef': [90, 170],
      'd:tagine-chicken': [80, 170],
      'd:chicken-fries': [200, 290],
      'd:chicken-rice': [140, 220],
      'd:lentils': [70, 130],
      'd:pasta-tuna': [110, 190],
      'd:couscous': [100, 180],
      'd:amlou': [520, 650],
      'd:avocado-shake': [90, 150],
      'd:milk-dates': [60, 110],
      'd:lben': [35, 70],
      'd:kefta': [220, 360],
    };
    for (const [id, [lo, hi]] of Object.entries(range)) {
      const x = bundledFood(id)!;
      expect(x).toBeDefined();
      expect(x.kcal).toBeGreaterThanOrEqual(lo);
      expect(x.kcal).toBeLessThanOrEqual(hi);
      expect(x.portions.length).toBeGreaterThan(0);
      // Energy roughly matches the macros (4 / 4 / 9 kcal per g).
      expect(Math.abs(4 * x.p + 4 * x.c + 9 * x.f - x.kcal)).toBeLessThan(x.kcal * 0.12 + 5);
    }
  });

  it('a boiled egg is Ciqual 22010: 134 kcal per 100 g, 1 egg = 50 g', () => {
    const egg = bundledFood('c:22010')!;
    expect(egg.kcal).toBe(134);
    expect(egg.portions[0]).toMatchObject({ en: '1 egg', g: 50 });
  });
});

describe('search', () => {
  const first = (q: string, lang: 'en' | 'fr' = 'en') => searchFoods(q, lang)[0]?.id;

  it('finds the owner foods by the names they use, accents and language ignored', () => {
    expect(first('msemen')).toBe('d:msemen');
    expect(first('beghrir')).toBe('d:beghrir');
    expect(first('baghrir', 'fr')).toBe('d:beghrir');
    expect(first('kouskous')).toBe('d:couscous');
    expect(first('rfissa')).toBe('d:rfissa');
    expect(first('pates au thon', 'fr')).toBe('d:pasta-tuna');
    expect(first('amlou')).toBe('d:amlou');
    expect(first('lben')).toBe('d:lben');
    expect(first('boiled egg')).toBe('c:22010');
    expect(first('oeuf dur', 'fr')).toBe('c:22010');
    expect(['c:13033', 'c:13032']).toContain(first('zitoun'));
    expect(first('fromage blanc', 'fr')).toMatch(/^c:196/);
  });

  it('puts the barbecue meats under "barbecue"', () => {
    const ids = searchFoods('barbecue', 'en').map((x) => x.id);
    for (const id of ['d:kefta', 'c:25505', 'c:25504', 'c:30155', 'c:21501']) expect(ids).toContain(id);
  });

  it("the user's own foods come first", () => {
    const mine = [{ id: 'u:1', en: 'Mom msemen', fr: 'Msemen de maman', kcal: 300, p: 6, c: 45, f: 11, portions: [] }];
    expect(searchFoods('msemen', 'en', mine)[0].id).toBe('u:1');
  });

  it('needs every word', () => {
    expect(searchFoods('chicken rice', 'en')[0].id).toBe('d:chicken-rice');
    expect(searchFoods('', 'en')).toEqual([]);
  });
});

describe('amounts', () => {
  it('scales per-100 g values to the amount eaten and adds them up', () => {
    const egg = bundledFood('c:22010')!;
    const two = macrosFor(egg, 100);
    expect(two.kcal).toBe(134);
    const day = sumMacros([macrosFor(egg, 50), macrosFor(egg, 50)]);
    expect(day.kcal).toBeCloseTo(134);
    expect(day.p).toBeCloseTo(egg.p);
  });
});

describe('Open Food Facts products', () => {
  it('reads the values per 100 g and the serving', () => {
    const x = fromOff({
      code: '6111242100992',
      product_name: 'Lben',
      brands: 'Centrale Danone, Danone',
      serving_quantity: '200',
      serving_size: '200 ml',
      nutriments: { 'energy-kcal_100g': 46, proteins_100g: 3.1, carbohydrates_100g: 4.6, fat_100g: 1.5 },
    })!;
    expect(x).toMatchObject({ id: 'b:6111242100992', fr: 'Lben', brand: 'Centrale Danone', kcal: 46, p: 3.1, c: 4.6, f: 1.5 });
    expect(x.portions[0].g).toBe(200);
  });

  it('falls back to kJ, and refuses products without a name or nutrition', () => {
    expect(fromOff({ code: '1', product_name: 'X', nutriments: { energy_100g: 418.4, fat_100g: 1 } })!.kcal).toBe(100);
    expect(fromOff({ code: '1', nutriments: { 'energy-kcal_100g': 50, fat_100g: 1 } })).toBeNull();
    expect(fromOff({ code: '1', product_name: 'X', nutriments: {} })).toBeNull();
  });
});
