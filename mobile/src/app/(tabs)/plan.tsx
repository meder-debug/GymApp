import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Thumb } from '@/components/media';
import { NoPlan } from '@/components/NoPlan';
import { Button, Card, IconButton, Press, Txt } from '@/components/ui';
import { WeekColumns } from '@/components/week';
import { db, useQuery } from '@/db/db';
import { getPlan, getProfile, routineExtraSeconds, thisWeek } from '@/db/workouts';
import { exercise, exName } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { estimateMinutes, targets } from '@/plan/plan';
import { C, F, GUTTER } from '@/theme';

export default function PlanScreen() {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const profile = useQuery(() => getProfile());
  const plan = useQuery(() => (profile ? getPlan() : null), [profile]);
  const latestKg = useQuery(() => db.getFirstSync<{ kg: number }>('SELECT kg FROM body_weights ORDER BY date DESC LIMIT 1')?.kg ?? null);
  // Warm-up and cool-down time for each workout of the plan.
  const extraS = useQuery(() => {
    if (!plan) return {} as Record<string, number>;
    const days = plan.days;
    return Object.fromEntries(
      Object.values(days).map((d) => [d.key, routineExtraSeconds(d.slots.map((s) => ({ exerciseId: s.exerciseId, sets: s.sets })))]),
    ) as Record<string, number>;
  }, [profile]);
  const week = useQuery(() => (profile && plan ? thisWeek(plan, profile) : null), [profile]);

  if (!profile || !plan || !week) return <NoPlan />;
  const p = { ...profile, weightKg: latestKg ?? profile.weightKg };
  const tg = targets(p);
  const firstDay = plan.days[plan.rotation[0]];
  const minutes = estimateMinutes(firstDay.slots, extraS[firstDay.key]);
  const sc = plan.scheme;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: GUTTER, paddingBottom: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Txt v="small">
            {t.plan.builtFor(t.setup.goal.goals[profile.goal].label, profile.days, t.setup.goal.levels[profile.level].label)}
          </Txt>
          <Txt v="h1" accessibilityRole="header">
            {t.plan.title}
          </Txt>
        </View>
        <IconButton name="gear" label={t.settings.title} onPress={() => router.push('/settings')} />
      </View>

      <Card style={{ marginTop: 16, padding: 16, borderRadius: 20 }}>
        <Txt v="label" color={C.accent}>
          {t.plan.split}
        </Txt>
        <Txt v="h2" style={{ marginTop: 2 }}>
          {t.plan.splits[plan.split]}
        </Txt>
        <View style={styles.stats}>
          <Stat value={`${sc.sets} × ${sc.repsMin}–${sc.repsMax}`} label={t.plan.setsReps} />
          <Stat value={t.common.restTime(sc.restS)} label={t.plan.restBetween} />
          <Stat value={`≈ ${minutes} min`} label={t.plan.perWorkout} />
        </View>
      </Card>

      <Txt v="h3" style={{ marginTop: 22, marginBottom: 10 }}>
        {t.plan.thisWeek}
      </Txt>
      <WeekColumns week={week} />
      <Txt v="small" style={{ marginTop: 8 }}>
        {`${t.week.progress(week.done, week.target)} · ${t.week.caption}`}
      </Txt>

      <Txt v="h3" style={{ marginTop: 22, marginBottom: 10 }}>
        {t.plan.workouts}
      </Txt>
      <View style={{ gap: 10 }}>
        {plan.rotation.map((k) => {
          const d = plan.days[k];
          return (
            <Card key={k} style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <Txt v="h2" style={{ fontSize: 24, lineHeight: 28 }}>
                  {t.plan.dayNames[k]}
                </Txt>
                <Txt v="small">{`${t.plan.exercisesCount(d.slots.length)} · ≈ ${estimateMinutes(d.slots, extraS[k])} min`}</Txt>
              </View>
              <View style={{ marginTop: 10, gap: 8 }}>
                {d.slots.map((s) => {
                  const e = exercise(s.exerciseId)!;
                  return (
                    <Press
                      key={s.key}
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Thumb id={e.id} size={40} radius={8} />
                      <Txt v="body" style={{ flex: 1 }} numberOfLines={1}>
                        {exName(e, lang)}
                      </Txt>
                      <Txt v="small">{`${s.sets} × ${s.repsMin}–${s.repsMax}`}</Txt>
                    </Press>
                  );
                })}
              </View>
              {d.rotating && d.later.length ? (
                <View style={styles.later}>
                  <Icon name="swap" size={16} color={C.muted} />
                  <Txt v="small" style={{ flex: 1 }}>
                    {t.plan.later(d.rotating, d.later.map((id) => exName(exercise(id), lang)).join(' · '))}
                  </Txt>
                </View>
              ) : null}
            </Card>
          );
        })}
      </View>

      <Card style={{ marginTop: 16, flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 16 }}>
        <View style={styles.badge}>
          <Icon name="up" size={16} color={C.onAccent} strokeWidth={3} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt v="bodyStrong">{t.plan.stronger}</Txt>
          <Txt v="small" style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
            {t.plan.strongerText(sc.repsMax)}
          </Txt>
        </View>
      </Card>

      <Card style={{ marginTop: 16, padding: 16, borderRadius: 20 }}>
        <Txt v="h3">{tg.cutting ? t.plan.fatTitle : t.plan.dailyTitle}</Txt>
        <View style={styles.stats}>
          <Stat value={`≈ ${tg.kcal.toLocaleString(lang)}`} label={t.plan.kcal} big />
          <Stat value={`${tg.proteinG} g`} label={t.plan.protein} big />
          <Stat value={tg.steps.toLocaleString(lang)} label={t.plan.steps} big />
        </View>
        <Txt v="small" style={{ marginTop: 12 }}>
          {tg.cutting ? t.plan.estimate(p.weightKg, p.heightCm, p.age) : `${t.plan.maintenanceNote} ${t.plan.estimate(p.weightKg, p.heightCm, p.age)}`}
        </Txt>
      </Card>

      <Button label={t.plan.change} variant="outline" style={{ marginTop: 20 }} onPress={() => router.push({ pathname: '/setup', params: { edit: '1' } })} />
    </ScrollView>
  );
}

function Stat({ value, label, big }: { value: string; label: string; big?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt style={{ fontFamily: F.condBold, fontSize: big ? 26 : 22, lineHeight: big ? 30 : 26 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      <Txt style={{ fontSize: 12, lineHeight: 15 }} color={C.muted}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 12, marginTop: 14 },
  badge: { width: 28, height: 28, borderRadius: 8, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  later: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
});
