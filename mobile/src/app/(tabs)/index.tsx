import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Thumb } from '@/components/media';
import { RoutineCard } from '@/components/routine';
import { Button, Card, Chip, ChipRow, IconButton, Press, Txt } from '@/components/ui';
import { WeekDots } from '@/components/week';
import { useQuery } from '@/db/db';
import { muscleGroupOf } from '@/db/progress';
import {
  activeWorkout,
  daysSuggestion,
  getPlan,
  getProfile,
  getState,
  keepDays,
  pickWorkout,
  plannedWork,
  planWeek,
  removeExtra,
  routineExtraSeconds,
  routinePrefs,
  routinesFor,
  setRoutinePrefs,
  startWorkout,
  switchDays,
  thisWeek,
  todayExtras,
  todayKey,
  workoutDetail,
} from '@/db/workouts';
import { exercise, exName, type Exercise } from '@/data/library';
import { fmtKg, useLang, useT } from '@/i18n';
import { useNow } from '@/lib/clock';
import { estimateMinutes, splitOf, targets, type Slot } from '@/plan/plan';
import type { ExerciseState } from '@/plan/progression';
import { C, F, GUTTER } from '@/theme';

export default function Today() {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [picking, setPicking] = useState(false);
  const profile = useQuery(() => getProfile());
  const active = useQuery(() => {
    const w = activeWorkout();
    return w ? workoutDetail(w.id) : null;
  });
  const data = useQuery(() => {
    if (!profile) return null;
    const plan = getPlan()!;
    const key = todayKey(plan);
    const extras = todayExtras()
      .filter((id) => !plan.days[key].slots.some((s) => s.exerciseId === id))
      .map((id) => exercise(id))
      .filter((e): e is Exercise => !!e);
    const states = Object.fromEntries(
      [...plan.days[key].slots.map((s) => s.exerciseId), ...extras.map((e) => e.id)].map((id) => [id, getState(id)]),
    );
    const prefs = routinePrefs();
    const work = plannedWork(plan, key);
    const r = routinesFor(work);
    const routines = { warmup: prefs.warmup ? r.warmup : [], cooldown: prefs.cooldown ? r.cooldown : [] };
    const asked = prefs.warmup !== null || prefs.cooldown !== null;
    const extraS = routineExtraSeconds(work);
    return { plan, key, extras, states, planWeek: planWeek(), week: thisWeek(plan, profile), suggestion: daysSuggestion(profile), routines, asked, extraS };
  }, [profile]);

  if (!profile || !data) return <Redirect href="/setup" />;

  const { plan, key, extras, states, planWeek: weekNo, week, suggestion, routines, asked, extraS } = data;
  const day = plan.days[key];
  const weekday = week.today;
  // 'done' once a workout is finished today; 'train' when today is one of the week's suggested days.
  const kind = week.days[weekday].kind;
  const weekDone = week.done >= week.target;
  const name = t.plan.dayNames[key];
  const groups = [...new Set(day.slots.map((s) => muscleGroupOf(exercise(s.exerciseId)?.t)).filter(Boolean))] as string[];
  const tg = targets(profile);
  const noHistory = day.slots.every((s) => !states[s.exerciseId]);

  const start = () => {
    startWorkout(plan, key, name);
    router.push('/workout');
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: GUTTER, paddingBottom: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Txt v="small">{t.today.weekOf(t.common.weekdaysLong[weekday], weekNo)}</Txt>
            {kind !== 'train' && !active ? (
              <Txt v="label" color={C.accent} style={{ marginTop: 10 }}>
                {t.today.upNext}
              </Txt>
            ) : null}
            <Txt v="h1" accessibilityRole="header">
              {active ? t.today.inProgress : name}
            </Txt>
          </View>
          <IconButton name="gear" label={t.today.settings} onPress={() => router.push('/settings')} />
        </View>

        {active ? (
          <ActiveCard name={active.workout.day_key ? t.plan.dayNames[active.workout.day_key] : active.workout.name} detail={active} />
        ) : (
          <>
            <WeekDots week={week} onPress={() => router.navigate('/plan')} />
            <Txt v="small" style={{ marginTop: 8 }}>
              {[t.week.progress(week.done, week.target), week.tight ? t.week.tight : week.behind ? t.week.behind : ''].filter(Boolean).join(' · ')}
            </Txt>

            {suggestion ? (
              <Card style={{ marginTop: 14, padding: 16, borderWidth: 1.5, borderColor: C.accent }}>
                <Txt v="h3">{t.week.suggestTitle(suggestion)}</Txt>
                <Txt v="small" color={C.soft} style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
                  {t.week.suggestText(profile.days, suggestion, t.plan.splits[splitOf(suggestion)])}
                </Txt>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <Button small variant="outline" label={t.week.suggestNo} style={{ flex: 1 }} onPress={keepDays} />
                  <Button small label={t.week.suggestYes(suggestion)} style={{ flex: 1 }} onPress={() => switchDays(suggestion)} />
                </View>
              </Card>
            ) : null}

            {kind !== 'train' ? (
              <Card style={{ marginTop: 14, flexDirection: 'row', gap: 12, padding: 16 }}>
                <Icon name={kind === 'done' || weekDone ? 'check' : kind === 'walk' ? 'today' : 'clock'} size={22} color={C.accent} />
                <View style={{ flex: 1 }}>
                  <Txt v="bodyStrong">
                    {kind === 'done' ? t.week.doneToday : weekDone ? t.week.weekDone : kind === 'walk' ? t.today.walkDay : t.today.restDay}
                  </Txt>
                  <Txt v="small" style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
                    {kind === 'done'
                      ? t.week.doneTodayText
                      : weekDone
                        ? t.week.weekDoneText(week.target)
                        : kind === 'walk'
                          ? t.today.walkText(tg.steps)
                          : t.today.restText}
                  </Txt>
                </View>
              </Card>
            ) : null}

            <View style={styles.summary}>
              <View style={styles.pill}>
                <Icon name="clock" size={14} color={C.muted} />
                <Txt v="small">{t.today.approx(estimateMinutes([...day.slots, ...extras.map(() => ({ sets: 2, restS: 60 }))], extraS))}</Txt>
              </View>
              <View style={styles.pill}>
                <Txt v="small">{t.plan.exercisesCount(day.slots.length + extras.length)}</Txt>
              </View>
              <Txt v="small" style={{ flexShrink: 1 }} numberOfLines={1}>
                {groups.map((g) => t.progress.groups[g as keyof typeof t.progress.groups]).join(' · ')}
              </Txt>
            </View>

            <Press
              accessibilityRole="button"
              accessibilityState={{ expanded: picking }}
              onPress={() => setPicking(!picking)}
              style={[styles.pill, styles.other, picking && { backgroundColor: C.surface2 }]}>
              <Icon name="swap" size={16} color={C.accent} />
              <Txt v="smallStrong" color={C.text}>
                {t.week.other}
              </Txt>
              <Icon name="down" size={14} color={C.muted} />
            </Press>
            {picking ? (
              <View style={{ marginTop: 10 }}>
                <ChipRow>
                  {plan.rotation.map((k) => (
                    <Chip
                      key={k}
                      label={t.plan.dayNames[k]}
                      selected={k === key}
                      onPress={() => {
                        pickWorkout(plan, k);
                        setPicking(false);
                      }}
                    />
                  ))}
                </ChipRow>
              </View>
            ) : null}

            {noHistory ? (
              <View style={[styles.hint]}>
                <Icon name="info" size={18} color={C.accent} />
                <Txt v="small" color={C.soft} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
                  {t.today.first}
                </Txt>
              </View>
            ) : null}

            {!asked ? (
              <Card style={{ marginTop: 14, padding: 16, borderWidth: 1.5, borderColor: C.accent }}>
                <Txt v="h3">{t.routine.ask.title}</Txt>
                <Txt v="small" color={C.soft} style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
                  {t.routine.ask.text}
                </Txt>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <Button small variant="outline" label={t.routine.ask.no} style={{ flex: 1 }} onPress={() => setRoutinePrefs(false, false)} />
                  <Button small label={t.routine.ask.yes} style={{ flex: 1 }} onPress={() => setRoutinePrefs(true, true)} />
                </View>
              </Card>
            ) : null}

            {routines.warmup.length ? (
              <View style={{ marginTop: 14 }}>
                <RoutineCard kind="warmup" moves={routines.warmup} />
              </View>
            ) : null}

            <View style={{ gap: 8, marginTop: 14 }} accessibilityLabel={t.tabs.exercises}>
              {day.slots.map((s) => (
                <PlannedRow key={s.key} slot={s} e={exercise(s.exerciseId)!} state={states[s.exerciseId]} />
              ))}
              {extras.length ? (
                <Txt v="label" style={{ marginTop: 10 }}>
                  {t.today.added}
                </Txt>
              ) : null}
              {extras.map((e) => (
                <Press key={e.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} style={styles.row}>
                  <Thumb id={e.id} size={64} />
                  <Txt v="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
                    {exName(e, lang)}
                  </Txt>
                  <IconButton name="x" label={`${t.today.remove} ${exName(e, lang)}`} onPress={() => removeExtra(e.id)} style={{ backgroundColor: C.surface2 }} />
                </Press>
              ))}
            </View>

            {routines.cooldown.length ? (
              <View style={{ marginTop: 14 }}>
                <RoutineCard kind="cooldown" moves={routines.cooldown} />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 12 }}>
        {active ? (
          <Button label={t.today.resume} icon="play" onPress={() => router.push('/workout')} />
        ) : (
          <Button label={t.today.start} icon="play" onPress={start} />
        )}
      </View>
    </View>
  );
}

function PlannedRow({ slot, e, state }: { slot: Slot; e: Exercise; state?: ExerciseState }) {
  const t = useT();
  const lang = useLang();
  const kg = state?.kg ?? 0;
  const each = e.eq === 'dumbbell' || e.eq === 'kettlebell';
  return (
    <Press accessibilityRole="button" onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} style={[styles.row, { alignItems: 'flex-start', paddingVertical: 10, height: undefined, minHeight: 84 }]}>
      <Thumb id={e.id} size={64} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="bodyStrong" numberOfLines={2}>
          {exName(e, lang)}
        </Txt>
        <Txt v="small" style={{ marginTop: 2 }}>
          {`${slot.sets} × ${slot.repsMin}–${slot.repsMax}`}
          {kg > 0 ? (
            <>
              {' · '}
              <Txt v="smallStrong" color={C.accent}>{`${fmtKg(kg, lang)} kg`}</Txt>
              {each ? ` ${t.today.eachHand}` : ''}
              {state?.reason === 'same' ? ` · ${t.today.same}` : ''}
            </>
          ) : null}
        </Txt>
        {state?.reason === 'up' && kg > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <View style={styles.up}>
              <Icon name="up" size={12} color={C.onAccent} strokeWidth={3} />
              <Txt style={{ fontFamily: F.bold, fontSize: 11, lineHeight: 14 }} color={C.onAccent}>
                {t.today.hintUp}
              </Txt>
            </View>
            <Txt style={{ fontSize: 12, lineHeight: 15, flexShrink: 1 }} color={C.muted} numberOfLines={1}>
              {t.today.hitLast(state.lastReps)}
            </Txt>
          </View>
        ) : null}
        {state?.reason === 'deload' ? (
          <Txt style={{ fontSize: 12, lineHeight: 15, marginTop: 4 }} color={C.warn}>
            {t.today.deload}
          </Txt>
        ) : null}
      </View>
    </Press>
  );
}

function ActiveCard({ name, detail }: { name: string; detail: NonNullable<ReturnType<typeof workoutDetail>> }) {
  const t = useT();
  const lang = useLang();
  const done = detail.exercises.reduce((n, e) => n + e.sets.length, 0);
  const total = detail.exercises.reduce((n, e) => n + e.sets_target, 0);
  const now = useNow(15000);
  const mins = Math.max(1, Math.round((now - detail.workout.started_at) / 60000));
  return (
    <Card style={{ marginTop: 14, padding: 16, borderRadius: 20, borderWidth: 1.5, borderColor: C.accent }}>
      <Txt v="h2">{name}</Txt>
      <Txt v="small" style={{ marginTop: 4 }}>{`${t.common.min(mins)} · ${t.progress.setsCount(done)} / ${total}`}</Txt>
      <View style={{ gap: 6, marginTop: 12 }}>
        {detail.exercises.map((we) => {
          const e = exercise(we.exercise_id);
          const complete = we.sets.length >= we.sets_target;
          return (
            <View key={we.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={complete ? 'check' : 'chevron'} size={16} color={complete ? C.accent : C.faint} />
              <Txt v="body" color={complete ? C.muted : C.text} numberOfLines={1} style={{ flex: 1 }}>
                {exName(e, lang)}
              </Txt>
              <Txt v="small">{`${we.sets.length}/${we.sets_target}`}</Txt>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: C.surface },
  other: { alignSelf: 'flex-start', height: 44, paddingHorizontal: 14, borderRadius: 22, gap: 8, marginTop: 10 },
  hint: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: C.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 84, paddingHorizontal: 10, borderRadius: 16, backgroundColor: C.surface },
  up: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingHorizontal: 6, borderRadius: 6, backgroundColor: C.accent },
});
