import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LineChart } from '@/components/LineChart';
import { Button, Card, Chip, ChipRow, Txt } from '@/components/ui';
import { useQuery } from '@/db/db';
import { setsPerMuscle, strengthGains, workoutsSince } from '@/db/progress';
import { getProfile, history, logWeight, planWeek, todayISO, weights } from '@/db/workouts';
import { exercise, exName } from '@/data/library';
import { fmtKg, useLang, useT } from '@/i18n';
import { C, F, GUTTER } from '@/theme';

type Range = 'w4' | 'm3' | 'all';
const DAY = 86400000;

export default function Progress() {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<Range>('m3');
  const today = new Date().setHours(0, 0, 0, 0); // stable for the day, so the queries are not re-run each render
  const since = range === 'w4' ? today - 27 * DAY : range === 'm3' ? today - 90 * DAY : 0;
  const sinceISO = since ? todayISO(new Date(since)) : undefined;

  const all = useQuery(() => weights());
  const inRange = useQuery(() => weights(sinceISO), [sinceISO]);
  const gains = useQuery(() => strengthGains(since), [since]);
  const done4 = useQuery(() => workoutsSince(today - 27 * DAY).length, [today]);
  const perMuscle = useQuery(() => setsPerMuscle());
  const recent = useQuery(() => history(8));
  const profile = useQuery(() => getProfile());
  const week = useQuery(() => planWeek());
  const planned = (profile?.days ?? 3) * Math.min(4, week);

  const current = all.length ? all[all.length - 1].kg : null;
  const change = all.length > 1 ? current! - all[0].kg : 0;
  const chart = weeklyIfLong(inRange, t.common.months);
  const maxSets = Math.max(1, ...perMuscle.map(([, n]) => n));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: GUTTER, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
      <Txt v="small">{t.progress.weeksIn(week)}</Txt>
      <Txt v="h1" accessibilityRole="header">
        {t.progress.title}
      </Txt>
      <View style={{ marginTop: 12 }}>
        <ChipRow>
          {(['w4', 'm3', 'all'] as const).map((r) => (
            <Chip key={r} label={t.progress.ranges[r]} selected={range === r} onPress={() => setRange(r)} />
          ))}
        </ChipRow>
      </View>

      <Card style={styles.section}>
        <Txt v="h3">{t.progress.weight}</Txt>
        {current != null ? (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
            <Txt style={{ fontFamily: F.condBold, fontSize: 34, lineHeight: 38 }}>{`${fmtKg(current, lang)} kg`}</Txt>
            {all.length > 1 ? (
              <Txt v="smallStrong" color={change <= 0 ? C.accent : C.soft}>
                {t.progress.since(Math.round(change * 10) / 10)}
              </Txt>
            ) : null}
          </View>
        ) : null}
        {chart.points.length > 1 ? (
          <View style={{ marginTop: 10 }}>
            <LineChart points={chart.points} labels={chart.labels} label={`${t.progress.weight}: ${chart.points.map((p) => fmtKg(p, lang)).join(', ')} kg`} />
          </View>
        ) : (
          <Txt v="small" style={{ marginTop: 8 }}>
            {t.progress.oneWeight}
          </Txt>
        )}
        <WeightLogger />
      </Card>

      <Card style={styles.section}>
        <Txt v="h3">{t.progress.stronger}</Txt>
        {gains.length === 0 ? (
          <Txt v="small" style={{ marginTop: 6 }}>
            {t.progress.strongerEmpty}
          </Txt>
        ) : (
          <View style={{ marginTop: 8, gap: 2 }}>
            {gains.map((g) => (
              <View key={g.id} style={styles.gainRow}>
                <Txt v="body" style={{ flex: 1 }} numberOfLines={1}>
                  {exName(exercise(g.id), lang)}
                </Txt>
                <Txt v="small">{`${fmtKg(g.first, lang)} → ${fmtKg(g.last, lang)} kg`}</Txt>
                <Txt v="smallStrong" color={g.gain > 0 ? C.accent : C.muted} style={{ width: 64, textAlign: 'right' }}>
                  {g.gain > 0 ? `+${fmtKg(g.gain, lang)} kg` : g.gain < 0 ? `−${fmtKg(-g.gain, lang)} kg` : '='}
                </Txt>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card style={styles.section}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Txt v="h3">{t.progress.workouts}</Txt>
          <Txt v="smallStrong" color={C.accent}>
            {t.progress.ofPlanned(done4, planned)}
          </Txt>
        </View>
        <View style={styles.squares} accessible accessibilityLabel={t.progress.ofPlanned(done4, planned)}>
          {Array.from({ length: Math.max(planned, done4) }, (_, i) => (
            <View key={i} style={[styles.square, { backgroundColor: i < done4 ? C.accent : C.raised }]} />
          ))}
        </View>
      </Card>

      <Card style={styles.section}>
        <Txt v="h3">{t.progress.sets}</Txt>
        <View style={{ gap: 10, marginTop: 10 }}>
          {perMuscle.map(([g, n]) => (
            <View key={g} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Txt v="small" color={C.soft} style={{ width: 84 }}>
                {t.progress.groups[g]}
              </Txt>
              <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: C.raised, overflow: 'hidden' }}>
                <View style={{ width: `${(n / maxSets) * 100}%`, height: 8, borderRadius: 4, backgroundColor: C.accent }} />
              </View>
              <Txt v="smallStrong" style={{ width: 24, textAlign: 'right' }}>
                {n}
              </Txt>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.section}>
        <Txt v="h3">{t.progress.recent}</Txt>
        {recent.length === 0 ? (
          <Txt v="small" style={{ marginTop: 6 }}>
            {t.progress.noWorkouts}
          </Txt>
        ) : (
          <View style={{ marginTop: 8 }}>
            {recent.map((w) => {
              const d = new Date(w.finished_at ?? w.started_at);
              const mins = w.finished_at ? Math.max(1, Math.round((w.finished_at - w.started_at) / 60000)) : 0;
              return (
                <View key={w.id} style={styles.gainRow}>
                  <View style={{ width: 52 }}>
                    <Txt v="smallStrong">{t.common.weekdays[(d.getDay() + 6) % 7]}</Txt>
                    <Txt style={{ fontSize: 12, lineHeight: 15 }} color={C.muted}>{`${d.getDate()} ${t.common.months[d.getMonth()]}`}</Txt>
                  </View>
                  <Txt v="body" style={{ flex: 1 }} numberOfLines={1}>
                    {w.day_key ? t.plan.dayNames[w.day_key] : w.name}
                  </Txt>
                  <Txt v="small">{`${t.common.min(mins)} · ${t.progress.setsCount(w.sets)}`}</Txt>
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

/** Daily points, or weekly averages when there are many, with short date labels. */
function weeklyIfLong(rows: { date: string; kg: number }[], months: string[]) {
  const label = (iso: string) => {
    const [, m, d] = iso.split('-').map(Number);
    return `${d} ${months[m - 1]}`;
  };
  if (rows.length <= 12) return { points: rows.map((r) => r.kg), labels: rows.map((r) => label(r.date)) };
  const weeks = new Map<string, number[]>();
  for (const r of rows) {
    const d = new Date(`${r.date}T00:00:00`);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const k = todayISO(d);
    weeks.set(k, [...(weeks.get(k) ?? []), r.kg]);
  }
  const keys = [...weeks.keys()].sort();
  return {
    points: keys.map((k) => Math.round((weeks.get(k)!.reduce((a, b) => a + b, 0) / weeks.get(k)!.length) * 10) / 10),
    labels: keys.map(label),
  };
}

function WeightLogger() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const kg = Number(value.replace(',', '.'));
  const ok = kg >= 30 && kg <= 300;
  if (!open) return <Button small variant="surface" icon="plus" label={t.progress.logWeight} style={{ marginTop: 12 }} onPress={() => setOpen(true)} />;
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={value}
          onChangeText={(v) => setValue(v.replace(/[^0-9.,]/g, ''))}
          keyboardType="decimal-pad"
          placeholder="kg"
          placeholderTextColor={C.faint}
          accessibilityLabel={t.progress.weightLabel}
          autoFocus
          maxLength={5}
          style={styles.input}
        />
        <Button
          small
          label={t.common.save}
          disabled={!ok}
          style={{ flex: 1 }}
          onPress={() => {
            logWeight(todayISO(), Math.round(kg * 10) / 10);
            setValue('');
            setOpen(false);
          }}
        />
      </View>
      <Txt v="small">{t.progress.weightHint}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 14, padding: 16, borderRadius: 20 },
  gainRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderBottomWidth: 1, borderBottomColor: C.line },
  squares: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  square: { width: 28, height: 28, borderRadius: 8 },
  input: { width: 110, height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, color: C.text, textAlign: 'center', fontFamily: F.condBold, fontSize: 22, padding: 0 },
});
