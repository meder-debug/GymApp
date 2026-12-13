import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, Header, IconButton, Txt } from '@/components/ui';
import { deleteLog, getFood, logFood, logRow, MEALS, updateLog, type Meal } from '@/db/food';
import { todayISO } from '@/db/workouts';
import { foodName, macrosFor, sourceOf, type Food } from '@/food/foods';
import { useLang, useT, type Lang } from '@/i18n';
import { C, F, GUTTER } from '@/theme';

/** "2 × 1 egg" from the count and the portion name ("1 egg"). */
function portionLabel(count: number, name: string, lang: Lang) {
  return count === 1 ? name : `${lang === 'fr' ? String(count).replace('.', ',') : count} × ${name}`;
}

export default function Amount() {
  const params = useLocalSearchParams<{ id?: string; logId?: string; meal?: Meal; date?: string; grams?: string; portion?: string }>();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const row = params.logId ? logRow(Number(params.logId)) : null;
  const food: Food | undefined = row
    ? (getFood(row.food_id) ?? { id: row.food_id, en: row.name, fr: row.name, kcal: row.kcal, p: row.protein, c: row.carbs, f: row.fat, portions: [] })
    : params.id
      ? getFood(params.id)
      : undefined;

  // Start from the amount used last time (editing, or a recent food), else the first portion, else 100 g.
  const startGrams = row?.grams ?? (params.grams ? Number(params.grams) : undefined);
  const startPortion = row?.portion ?? params.portion ?? null;
  const initial = (() => {
    const ps = food?.portions ?? [];
    if (startGrams === undefined) return ps.length ? { mode: 0 as number | 'g', count: 1, grams: '100' } : { mode: 'g' as const, count: 1, grams: '100' };
    const i = ps.findIndex((p) => startPortion?.endsWith(p[lang]) || startPortion === p.en || startPortion === p.fr);
    if (i >= 0) return { mode: i as number | 'g', count: Math.round((startGrams / ps[i].g) * 2) / 2 || 1, grams: `${Math.round(startGrams)}` };
    return { mode: 'g' as const, count: 1, grams: `${Math.round(startGrams)}` };
  })();
  const [mode, setMode] = useState<number | 'g'>(initial.mode);
  const [count, setCount] = useState(initial.count);
  const [gramsText, setGramsText] = useState(initial.grams);
  const [meal, setMeal] = useState<Meal>(row?.meal ?? params.meal ?? 'snack');

  if (!food) return null;
  const portion = mode === 'g' ? null : food.portions[mode];
  const grams = portion ? portion.g * count : Number(gramsText.replace(',', '.')) || 0;
  const m = macrosFor(food, grams);
  const label = portion ? portionLabel(count, portion[lang], lang) : null;
  const date = row?.date ?? params.date ?? todayISO();

  const save = () => {
    if (grams <= 0) return;
    if (row) {
      updateLog(row.id, meal, grams, label);
      router.back();
      return;
    }
    logFood(date, meal, food, grams, label, lang);
    // New foods come through "Add" (then scan / create, which replace themselves): close both screens.
    router.dismiss(2);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior="height">
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <Header onBack={() => router.back()} backLabel={t.common.back} />
        <Txt v="h1" style={{ marginTop: 12, fontSize: 32, lineHeight: 36 }} accessibilityRole="header">
          {foodName(food, lang)}
        </Txt>
        <Txt v="small" style={{ marginTop: 4 }}>
          {[food.brand, t.food.sources[sourceOf(food.id)], t.food.per100(Math.round(food.kcal))].filter(Boolean).join(' · ')}
        </Txt>

        <Txt v="label" style={{ marginTop: 22, marginBottom: 8 }}>
          {t.food.amount}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {food.portions.map((p, i) => (
            <Chip key={i} label={`${p[lang]} (${Math.round(p.g)} g)`} selected={mode === i} onPress={() => setMode(i)} />
          ))}
          <Chip label={t.food.grams} selected={mode === 'g'} onPress={() => setMode('g')} />
        </View>

        {portion ? (
          <View style={styles.stepper}>
            <IconButton name="minus" label="−" onPress={() => setCount((c) => Math.max(0.5, c - 0.5))} style={styles.stepBtn} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Txt style={{ fontFamily: F.condBold, fontSize: 36, lineHeight: 40 }}>{String(count).replace('.', lang === 'fr' ? ',' : '.')}</Txt>
              <Txt v="small">{`${portion[lang]} · ${Math.round(grams)} g`}</Txt>
            </View>
            <IconButton name="plus" label="+" onPress={() => setCount((c) => c + 0.5)} style={styles.stepBtn} />
          </View>
        ) : (
          <View style={styles.field}>
            <TextInput
              value={gramsText}
              onChangeText={(v) => setGramsText(v.replace(/[^0-9.,]/g, ''))}
              keyboardType="decimal-pad"
              accessibilityLabel={t.food.grams}
              selectTextOnFocus
              maxLength={6}
              style={styles.input}
            />
            <Txt v="bodyStrong" color={C.muted}>
              {t.food.gramsShort}
            </Txt>
          </View>
        )}

        <View style={styles.totals}>
          <View style={{ flex: 1.3 }}>
            <Txt style={{ fontFamily: F.condBold, fontSize: 40, lineHeight: 44 }}>{Math.round(m.kcal)}</Txt>
            <Txt v="small">{t.food.kcal}</Txt>
          </View>
          <Stat label={t.food.protein} value={m.p} />
          <Stat label={t.food.carbs} value={m.c} />
          <Stat label={t.food.fat} value={m.f} />
        </View>

        <Txt v="label" style={{ marginTop: 22, marginBottom: 8 }}>
          {t.food.meal}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {MEALS.map((x) => (
            <Chip key={x} label={t.food.meals[x]} selected={meal === x} onPress={() => setMeal(x)} />
          ))}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 12 }}>
        {row ? (
          <Button
            label={t.food.remove}
            variant="danger"
            style={{ flex: 1 }}
            onPress={() => {
              deleteLog(row.id);
              router.back();
            }}
          />
        ) : null}
        <Button label={row ? t.food.save : t.food.addTo(t.food.meals[meal])} disabled={grams <= 0} style={{ flex: row ? 1.4 : 1 }} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt style={{ fontFamily: F.condBold, fontSize: 22, lineHeight: 26 }}>{`${Math.round(value)} g`}</Txt>
      <Txt style={{ fontSize: 12, lineHeight: 15 }} color={C.muted}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 10, borderRadius: 16, backgroundColor: C.surface },
  stepBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.surface2 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 60, marginTop: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.raised },
  input: { flex: 1, minWidth: 0, color: C.text, fontFamily: F.condBold, fontSize: 32, padding: 0 },
  totals: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 18, padding: 16, borderRadius: 16, backgroundColor: C.surface },
});
