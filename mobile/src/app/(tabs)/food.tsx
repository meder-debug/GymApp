import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { NoPlan } from '@/components/NoPlan';
import { Card, IconButton, Press, showToast, Txt } from '@/components/ui';
import { db, useQuery } from '@/db/db';
import { copyMeal, dailyKcal, dayLog, MEALS, rowMacros, rowName, type LogRow, type Meal } from '@/db/food';
import { getProfile, todayISO } from '@/db/workouts';
import { sumMacros } from '@/food/foods';
import { useLang, useT, type Lang } from '@/i18n';
import { targets } from '@/plan/plan';
import { C, F, GUTTER } from '@/theme';

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return todayISO(d);
};
const n0 = (x: number, lang: Lang) => Math.round(x).toLocaleString(lang);

export default function FoodScreen() {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const profile = useQuery(() => getProfile());
  const latestKg = useQuery(() => db.getFirstSync<{ kg: number }>('SELECT kg FROM body_weights ORDER BY date DESC LIMIT 1')?.kg ?? null);
  const rows = useQuery(() => dayLog(date), [date]);
  const prevRows = useQuery(() => dayLog(shift(date, -1)), [date]);
  const week = useQuery(() => dailyKcal(shift(today, -6), today), [today]);

  if (!profile) return <NoPlan />;
  const tg = targets({ ...profile, weightKg: latestKg ?? profile.weightKg });
  const total = sumMacros(rows.map(rowMacros));
  const left = tg.kcal - total.kcal;
  const dayLabel =
    date === today ? t.food.today : date === shift(today, -1) ? t.food.yesterday : date === shift(today, 1) ? t.food.tomorrow : fmtDate(date, t.common.weekdaysLong, t.common.months);
  const add = (meal: Meal) => router.push({ pathname: '/food/add', params: { meal, date } });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: GUTTER, paddingBottom: 24 }}>
      <Txt v="h1" accessibilityRole="header">
        {t.food.title}
      </Txt>

      <View style={styles.dayRow}>
        <IconButton name="back" label={t.food.prevDay} onPress={() => setDate(shift(date, -1))} />
        <Txt v="h3" style={{ flex: 1, textAlign: 'center' }}>
          {dayLabel}
        </Txt>
        <IconButton name="chevron" label={t.food.nextDay} onPress={() => date < today && setDate(shift(date, 1))} style={date >= today ? { opacity: 0.3 } : undefined} />
      </View>

      <Card style={{ marginTop: 12, padding: 16, borderRadius: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Txt v="num" style={{ fontSize: 44, lineHeight: 46 }}>
            {n0(total.kcal, lang)}
          </Txt>
          <Txt v="small" style={{ marginBottom: 6, flex: 1 }}>
            {t.food.eatenOf(n0(tg.kcal, lang))}
          </Txt>
          <Txt v="smallStrong" color={left < 0 ? C.warn : C.accent} style={{ marginBottom: 6 }}>
            {left < 0 ? t.food.over(n0(-left, lang)) : t.food.left(n0(left, lang))}
          </Txt>
        </View>
        <Bar value={total.kcal} max={tg.kcal} height={10} />
        <View style={{ flexDirection: 'row', gap: 14, marginTop: 16 }}>
          <Macro label={t.food.protein} value={total.p} max={tg.proteinG} />
          <Macro label={t.food.carbs} value={total.c} max={tg.carbsG} />
          <Macro label={t.food.fat} value={total.f} max={tg.fatG} />
        </View>
      </Card>

      {MEALS.map((meal) => {
        const items = rows.filter((r) => r.meal === meal);
        const kcal = sumMacros(items.map(rowMacros)).kcal;
        const canCopy = !items.length && prevRows.some((r) => r.meal === meal);
        return (
          <Card key={meal} style={{ marginTop: 12, padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Txt v="h3">{t.food.meals[meal]}</Txt>
                {items.length ? <Txt v="small">{`${n0(kcal, lang)} ${t.food.kcal}`}</Txt> : null}
              </View>
              <Press accessibilityRole="button" accessibilityLabel={t.food.addTo(t.food.meals[meal])} onPress={() => add(meal)} style={styles.addBtn}>
                <Icon name="plus" size={18} color={C.onAccent} strokeWidth={2.5} />
                <Txt style={{ fontFamily: F.bold, fontSize: 14 }} color={C.onAccent}>
                  {t.food.add}
                </Txt>
              </Press>
            </View>
            {items.length ? (
              <View style={{ marginTop: 8 }}>
                {items.map((r) => (
                  <Item key={r.id} r={r} lang={lang} />
                ))}
              </View>
            ) : canCopy ? (
              <Press
                accessibilityRole="button"
                onPress={() => {
                  const n = copyMeal(shift(date, -1), date, meal);
                  showToast(n ? t.food.copied(n) : t.food.nothingYesterday);
                }}
                style={styles.copy}>
                <Icon name="swap" size={16} color={C.accent} />
                <Txt v="smallStrong" color={C.accent}>
                  {t.food.copyYesterday}
                </Txt>
              </Press>
            ) : null}
          </Card>
        );
      })}

      {week.length ? (
        <Card style={{ marginTop: 12, padding: 16 }}>
          <Txt v="h3">{t.food.week}</Txt>
          <WeekBars data={week} today={today} target={tg.kcal} weekdays={t.common.weekdays} />
          <Txt v="small" style={{ marginTop: 10 }}>
            {t.food.average(n0(week.reduce((s, d) => s + d.kcal, 0) / week.length, lang))}
          </Txt>
        </Card>
      ) : null}

      <Txt v="small" style={{ marginTop: 16, fontSize: 12, lineHeight: 16 }}>
        {t.food.note}
      </Txt>
    </ScrollView>
  );
}

function fmtDate(iso: string, weekdays: readonly string[], months: readonly string[]) {
  const d = new Date(`${iso}T12:00:00`);
  return `${weekdays[(d.getDay() + 6) % 7]} ${d.getDate()} ${months[d.getMonth()]}`;
}

function Item({ r, lang }: { r: LogRow; lang: Lang }) {
  const t = useT();
  const m = rowMacros(r);
  return (
    <Press
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/food/amount', params: { logId: `${r.id}` } })}
      style={styles.item}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="body" numberOfLines={1}>
          {rowName(r, lang)}
        </Txt>
        <Txt v="small" numberOfLines={1}>
          {`${r.portion ?? `${Math.round(r.grams)} ${t.food.gramsShort}`} · P ${Math.round(m.p)} · C ${Math.round(m.c)} · F ${Math.round(m.f)}`}
        </Txt>
      </View>
      <Txt v="bodyStrong">{n0(m.kcal, lang)}</Txt>
    </Press>
  );
}

function Bar({ value, max, height = 6 }: { value: number; max: number; height?: number }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: C.raised, overflow: 'hidden', marginTop: 10 }}>
      <View style={{ width: `${share * 100}%`, height, backgroundColor: value > max * 1.05 ? C.warn : C.accent }} />
    </View>
  );
}

function Macro({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt style={{ fontSize: 12, lineHeight: 15 }} color={C.muted}>
        {label}
      </Txt>
      <Txt style={{ fontFamily: F.condBold, fontSize: 20, lineHeight: 24 }}>
        {`${Math.round(value)}`}
        <Txt style={{ fontFamily: F.body, fontSize: 13 }} color={C.muted}>{` / ${max} g`}</Txt>
      </Txt>
      <Bar value={value} max={max} height={5} />
    </View>
  );
}

function WeekBars({ data, today, target, weekdays }: { data: { date: string; kcal: number }[]; today: string; target: number; weekdays: readonly string[] }) {
  const days = Array.from({ length: 7 }, (_, i) => shift(today, i - 6));
  const top = Math.max(target * 1.2, ...data.map((d) => d.kcal));
  const H = 80;
  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ height: H, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: (target / top) * H, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.borderStrong }} />
        {days.map((d) => {
          const k = data.find((x) => x.date === d)?.kcal ?? 0;
          return <View key={d} style={{ flex: 1, height: Math.max(2, (k / top) * H), borderRadius: 4, backgroundColor: k > target * 1.05 ? C.warn : k ? C.accent : C.raised }} />;
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        {days.map((d) => (
          <Txt key={d} style={{ flex: 1, textAlign: 'center', fontSize: 11, lineHeight: 14 }} color={d === today ? C.text : C.muted}>
            {weekdays[(new Date(`${d}T12:00:00`).getDay() + 6) % 7]}
          </Txt>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.accent },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.line },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, minHeight: 36, alignSelf: 'flex-start' },
});
