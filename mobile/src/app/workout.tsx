import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { ClipOnCard } from '@/components/attachments';
import { ExerciseVideo } from '@/components/media';
import { RoutineStage } from '@/components/routine';
import { Button, IconButton, Press, showToast, Txt } from '@/components/ui';
import { setSetting, useQuery, useSetting } from '@/db/db';
import {
  activeWorkout,
  addSet,
  deleteSet,
  finishWorkout,
  getState,
  lastTime,
  logSet,
  routinePrefs,
  routinesFor,
  setRoutineStatus,
  workoutDetail,
  type WorkoutDetail,
} from '@/db/workouts';
import { exercise, exName, type Exercise } from '@/data/library';
import { fmtKg, useLang, useT } from '@/i18n';
import { useNow } from '@/lib/clock';
import { adjustRest, hush, say, skipRest, startRest, stopRoutine, useRest, useRoutineKey } from '@/lib/coach';
import { STEP_KG } from '@/plan/progression';
import { C, F, GUTTER } from '@/theme';

type WE = WorkoutDetail['exercises'][number];

export default function WorkoutScreen() {
  useKeepAwake();
  const detail = useQuery(() => {
    const w = activeWorkout();
    return w ? workoutDetail(w.id) : null;
  });
  if (!detail) return <Redirect href="/" />;
  return <Logger detail={detail} />;
}

function unitOf(e: Exercise | undefined): 'reps' | 'secs' | 'mins' {
  if (e?.k === 'cardio') return 'mins';
  if (e?.k === 'hold' || e?.k === 'stretch') return 'secs';
  return 'reps';
}

function Logger({ detail }: { detail: WorkoutDetail }) {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const voice = useSetting('voice', true);
  const rest = useRest();
  const [picked, setPicked] = useState<number | null>(null);
  const [cooling, setCooling] = useState(false);
  const exs = detail.exercises;
  const wid = detail.workout.id;
  const prefs = useQuery(() => routinePrefs());
  const routines = useQuery(
    () => routinesFor(exs.map((x) => ({ exerciseId: x.exercise_id, sets: x.sets_target }))),
    [exs.map((x) => `${x.exercise_id}:${x.sets_target}`)],
  );
  const runKey = useRoutineKey();
  const firstOpen = exs.findIndex((x) => x.sets.length < x.sets_target);
  const cur = Math.min(picked ?? (firstOpen >= 0 ? firstOpen : exs.length - 1), Math.max(0, exs.length - 1));
  const we = exs[cur];
  const e = we ? exercise(we.exercise_id) : undefined;
  const allDone = firstOpen < 0;
  const name = detail.workout.day_key ? t.plan.dayNames[detail.workout.day_key] : t.today.freeWorkout;

  const finish = () => {
    const done = exs.reduce((n, x) => n + x.sets.length, 0);
    const left = exs.reduce((n, x) => n + Math.max(0, x.sets_target - x.sets.length), 0);
    const end = () => {
      skipRest();
      stopRoutine();
      const r = finishWorkout(detail.workout.id);
      if (r === 'saved') {
        say(t.coach.workoutDone, t.coach.lang);
        showToast(t.workout.saved);
      }
      router.back();
    };
    if (done === 0) {
      Alert.alert(t.workout.discardTitle, t.workout.discardText, [
        { text: t.workout.keepGoing, style: 'cancel' },
        { text: t.workout.end, style: 'destructive', onPress: end },
      ]);
    } else {
      Alert.alert(t.workout.finishTitle, t.workout.finishText(left), [
        { text: t.workout.keepGoing, style: 'cancel' },
        { text: t.workout.finish, onPress: end },
      ]);
    }
  };

  const anySet = exs.some((x) => x.sets.length > 0);
  const coolPending = !!prefs.cooldown && detail.workout.cooldown === 0 && routines.cooldown.length > 0;
  const top = <TopBar name={name} startedAt={detail.workout.started_at} onFinish={finish} />;

  if (runKey === `${wid}:warmup` || (exs.length && prefs.warmup && detail.workout.warmup === 0 && !anySet && routines.warmup.length)) {
    return (
      <RoutineStage
        kind="warmup"
        routineKey={`${wid}:warmup`}
        moves={routines.warmup}
        header={top}
        onFinished={() => setRoutineStatus(wid, 'warmup', 1)}
        onLeave={{ label: t.routine.skip, onPress: () => setRoutineStatus(wid, 'warmup', 2) }}
        onSkip={(done) => {
          hush();
          stopRoutine();
          setRoutineStatus(wid, 'warmup', done > 0 ? 1 : 2);
        }}
        doneLabel={t.routine.startLifting}
        onDone={() => {
          hush();
          stopRoutine();
        }}
      />
    );
  }
  if (runKey === `${wid}:cooldown` || cooling) {
    return (
      <RoutineStage
        kind="cooldown"
        routineKey={`${wid}:cooldown`}
        moves={routines.cooldown}
        header={top}
        onFinished={() => setRoutineStatus(wid, 'cooldown', 1)}
        onLeave={{ label: t.routine.backToSets, onPress: () => setCooling(false) }}
        onSkip={(done) => {
          hush();
          stopRoutine();
          setCooling(false);
          setRoutineStatus(wid, 'cooldown', done > 0 ? 1 : 2);
        }}
        doneLabel={t.workout.finishWorkout}
        onDone={finish}
      />
    );
  }

  if (!we || !e) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 16, paddingHorizontal: GUTTER }}>
        <TopBar name={name} startedAt={detail.workout.started_at} onFinish={finish} />
        <Txt v="body" color={C.muted} style={{ marginTop: 24 }}>
          {t.workout.empty}
        </Txt>
      </View>
    );
  }

  const onLogged = (kg: number, reps: number) => {
    const doneNow = we.sets.length + 1;
    const exDone = doneNow >= we.sets_target;
    const nextIdx = exDone ? exs.findIndex((x, i) => i !== cur && x.sets.length < x.sets_target) : cur;
    if (exDone) {
      setPicked(null);
      showToast(t.workout.exDone(exName(e, lang)));
    }
    if (nextIdx < 0) {
      skipRest();
      if (coolPending) say(t.coach.stretchNext, t.coach.lang);
      return; // last set of the workout: nothing to rest for
    }
    const nextWe = exs[nextIdx];
    const nextE = exercise(nextWe.exercise_id);
    const setNo = exDone ? nextWe.sets.length + 1 : doneNow + 1;
    const setsTotal = exDone ? nextWe.sets_target : we.sets_target;
    const nextKg = exDone ? (nextWe.target_kg ?? 0) : kg;
    const nextReps = exDone ? nextWe.reps_max : we.reps_max;
    const go =
      unitOf(exDone ? nextE : e) !== 'reps'
        ? t.coach.ready(exName(nextE, lang))
        : nextKg > 0
          ? t.coach.goWeight(setNo, setsTotal, nextReps, nextKg)
          : t.coach.go(setNo, setsTotal, nextReps);
    const label = exDone ? t.workout.nextEx(exName(nextE, lang)) : t.workout.nextSet(setNo, setsTotal);
    const speech = exDone ? `${t.coach.nextUp(exName(nextE, lang))} ${go}` : go;
    startRest(we.rest_s, label, speech, t.coach.ten, t.coach.lang);
    say(exDone ? `${t.coach.nextUp(exName(nextE, lang))} ${t.coach.rest(we.rest_s)}` : t.coach.rest(we.rest_s), t.coach.lang);
    void reps;
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior="height">
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        <TopBar name={name} startedAt={detail.workout.started_at} onFinish={finish} />

        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {exs.map((x, i) => {
              const complete = x.sets.length >= x.sets_target;
              return (
                <Press
                  key={x.id}
                  accessibilityRole="button"
                  accessibilityLabel={exName(exercise(x.exercise_id), lang)}
                  onPress={() => setPicked(i)}
                  hitSlop={{ top: 12, bottom: 12 }}
                  style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: complete ? C.accent : i === cur ? 'rgba(200,240,60,0.45)' : C.raised }}
                />
              );
            })}
          </View>
          <Txt style={{ marginTop: 6, fontSize: 12, lineHeight: 15 }} color={C.muted}>
            {t.workout.exerciseOf(cur + 1, exs.length)}
          </Txt>
        </View>

        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 14 }}>
          <Press
            accessibilityRole="button"
            accessibilityLabel={t.workout.how}
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id, from: 'workout', reps: `${we.reps_max}` } })}>
            <ExerciseVideo key={e.id} id={e.id} style={{ width: 84, height: 84, borderRadius: 16 }} />
          </Press>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt v="h2" numberOfLines={2}>
              {exName(e, lang)}
            </Txt>
            <Txt v="small" style={{ fontSize: 14, marginTop: 2 }}>
              {unitOf(e) === 'reps'
                ? t.workout.scheme(we.sets_target, we.reps_min, we.reps_max, t.common.restTime(we.rest_s))
                : t.workout.schemeTime(we.sets_target, we.reps_min, we.reps_max, unitOf(e) === 'mins' ? 'min' : 's')}
            </Txt>
            <Press
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id, from: 'workout', reps: `${we.reps_max}` } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4, alignSelf: 'flex-start', minHeight: 28 }}>
              <Txt v="smallStrong" color={C.accent} style={{ fontSize: 14 }}>
                {t.workout.how}
              </Txt>
              <Icon name="chevron" size={16} color={C.accent} />
            </Press>
          </View>
        </View>
        {e.a ? (
          <View style={{ marginTop: 8 }}>
            <ClipOnCard id={e.a} compact />
          </View>
        ) : null}

        <ProgressionHint we={we} e={e} />
        <SetTable key={`${we.id}`} we={we} e={e} workoutId={detail.workout.id} onLogged={onLogged} />

        {rest.rest ? <RestCard voice={voice} /> : null}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 12 }}>
        {we.sets.length < we.sets_target ? (
          <Button
            label={t.workout.taken}
            icon="swap"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/swap', params: { weId: `${we.id}` } })}
          />
        ) : null}
        {(allDone || cur === exs.length - 1) && coolPending ? (
          <Button
            label={t.routine.coolDown}
            style={{ flex: 1 }}
            onPress={() => {
              hush();
              skipRest();
              setCooling(true);
            }}
          />
        ) : allDone || cur === exs.length - 1 ? (
          <Button label={t.workout.finishWorkout} style={{ flex: 1 }} onPress={finish} />
        ) : (
          <Button
            label={t.workout.next}
            style={{ flex: 1 }}
            onPress={() => {
              hush();
              setPicked(cur + 1);
            }}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function TopBar({ name, startedAt, onFinish }: { name: string; startedAt: number; onFinish: () => void }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 44 }}>
      <IconButton name="down" label={t.workout.minimise} onPress={() => router.back()} />
      <View style={{ flex: 1 }}>
        <Txt v="title">{name}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Icon name="clock" size={14} color={C.muted} />
          <Elapsed since={startedAt} />
        </View>
      </View>
      <Press accessibilityRole="button" onPress={onFinish} style={styles.finish}>
        <Txt v="bodyStrong">{t.workout.finish}</Txt>
      </Press>
    </View>
  );
}

function Elapsed({ since }: { since: number }) {
  const t = useT();
  const now = useNow(1000);
  const s = Math.max(0, Math.floor((now - since) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const text = h ? `${h}:${`${m}`.padStart(2, '0')}:${`${s % 60}`.padStart(2, '0')}` : `${m}:${`${s % 60}`.padStart(2, '0')}`;
  return (
    <Txt v="small" accessibilityLabel={`${t.workout.elapsed} ${text}`}>
      {text}
    </Txt>
  );
}

function ProgressionHint({ we, e }: { we: WE; e: Exercise }) {
  const t = useT();
  const st = useQuery(() => getState(we.exercise_id), [we.exercise_id]);
  if (unitOf(e) !== 'reps') return null;
  let text: string;
  let up = false;
  if (e.g === 'bodyweight' && !(st && st.kg > 0)) text = t.workout.bodyweight;
  else if (!st) text = t.workout.first;
  else if (st.reason === 'up' && st.kg > 0) {
    text = t.workout.up(st.kg - STEP_KG, Math.max(...st.lastReps));
    up = true;
  } else if (st.reason === 'deload') text = t.workout.deload(st.kg);
  else text = st.kg > 0 ? t.workout.same(st.kg) : t.workout.bodyweight;
  return (
    <View style={styles.hint}>
      <View style={[styles.hintIcon, !up && { backgroundColor: C.surface2 }]}>
        <Icon name={up ? 'up' : 'info'} size={14} color={up ? C.onAccent : C.accent} strokeWidth={up ? 3 : 2} />
      </View>
      <Txt style={{ flex: 1, fontSize: 13, lineHeight: 18 }}>{text}</Txt>
    </View>
  );
}

function SetTable({ we, e, workoutId, onLogged }: { we: WE; e: Exercise; workoutId: number; onLogged: (kg: number, reps: number) => void }) {
  const t = useT();
  const lang = useLang();
  const last = useQuery(() => lastTime(we.exercise_id, workoutId), [we.exercise_id, workoutId]);
  const unit = unitOf(e);
  const rows = Math.max(we.sets_target, we.sets.length + (we.sets.length >= we.sets_target ? 0 : 1));
  const current = we.sets.length;
  const prevKg = we.sets.length ? we.sets[we.sets.length - 1].kg : (we.target_kg ?? last[current]?.kg ?? last[0]?.kg ?? null);
  const [kg, setKg] = useState('');
  const [reps, setReps] = useState('');
  const kgHint = prevKg != null && prevKg > 0 ? fmtKg(prevKg, lang) : '–';
  const repsHint = `${last[current]?.reps && unit === 'reps' ? Math.max(last[current].reps, we.reps_min) : we.reps_max}`;

  const done = () => {
    const k = kg.trim() ? Number(kg.replace(',', '.')) : (prevKg ?? 0);
    const r = reps.trim() ? Number(reps) : Number(repsHint);
    if (!Number.isFinite(k) || k < 0 || k > 1000 || !Number.isFinite(r) || r <= 0 || r > 500) return;
    logSet(we.id, current, Math.round(k * 100) / 100, Math.round(r));
    setKg('');
    setReps('');
    onLogged(k, r);
  };

  const undo = (id: number) =>
    Alert.alert(t.workout.undoTitle, t.workout.undoText, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.workout.undo, style: 'destructive', onPress: () => deleteSet(id) },
    ]);

  const unitLabel = unit === 'reps' ? t.workout.reps : unit === 'secs' ? t.workout.secs : t.workout.mins;
  return (
    <View style={{ marginTop: 14 }}>
      <View style={[styles.grid, { paddingHorizontal: 10 }]}>
        <Txt style={[styles.th, { width: 34 }]}>{t.workout.set}</Txt>
        <Txt style={[styles.th, { flex: 1 }]} numberOfLines={1}>
          {t.workout.last}
        </Txt>
        <Txt style={[styles.th, { width: 66, textAlign: 'center' }]}>{unit === 'reps' ? t.workout.kg : ''}</Txt>
        <Txt style={[styles.th, { width: 66, textAlign: 'center' }]}>{unitLabel}</Txt>
        <View style={{ width: 44 }} />
      </View>
      <View style={{ gap: 8, marginTop: 8 }}>
        {Array.from({ length: rows }, (_, i) => {
          const s = we.sets[i];
          const l = last[i];
          const lastText = l ? (unit === 'reps' && l.kg > 0 ? `${fmtKg(l.kg, lang)} × ${l.reps}` : `${l.reps}`) : '–';
          if (s) {
            return (
              <View key={i} style={[styles.grid, styles.setRow]}>
                <Txt style={styles.setNo}>{i + 1}</Txt>
                <Txt v="small" style={styles.last} numberOfLines={1}>
                  {lastText}
                </Txt>
                <Txt style={styles.val}>{unit === 'reps' ? (s.kg > 0 ? fmtKg(s.kg, lang) : '–') : ''}</Txt>
                <Txt style={styles.val}>{s.reps}</Txt>
                <Press accessibilityRole="button" accessibilityLabel={`${t.workout.done}. ${t.workout.undo}`} onPress={() => undo(s.id)} style={styles.doneDot}>
                  <Icon name="check" size={16} color={C.onAccent} strokeWidth={3} />
                </Press>
              </View>
            );
          }
          if (i === current) {
            return (
              <View key={i} style={[styles.grid, styles.setRow, styles.currentRow]}>
                <Txt style={styles.setNo}>{i + 1}</Txt>
                <Txt v="small" style={styles.last} numberOfLines={1}>
                  {lastText}
                </Txt>
                {unit === 'reps' ? (
                  <TextInput
                    value={kg}
                    onChangeText={(v) => setKg(v.replace(/[^0-9.,]/g, ''))}
                    placeholder={kgHint}
                    placeholderTextColor={C.faint}
                    keyboardType="decimal-pad"
                    accessibilityLabel={t.workout.weightAria(i + 1)}
                    selectTextOnFocus
                    maxLength={6}
                    style={styles.input}
                  />
                ) : (
                  <View style={{ width: 66 }} />
                )}
                <TextInput
                  value={reps}
                  onChangeText={(v) => setReps(v.replace(/[^0-9]/g, ''))}
                  placeholder={repsHint}
                  placeholderTextColor={C.faint}
                  keyboardType="number-pad"
                  accessibilityLabel={t.workout.repsAria(i + 1)}
                  selectTextOnFocus
                  maxLength={3}
                  style={styles.input}
                />
                <Press accessibilityRole="button" accessibilityLabel={t.workout.markDone(i + 1)} onPress={done} style={styles.todo} hitSlop={4} />
              </View>
            );
          }
          return (
            <View key={i} style={[styles.grid, styles.setRow, { opacity: 0.55 }]}>
              <Txt style={styles.setNo}>{i + 1}</Txt>
              <Txt v="small" style={styles.last} numberOfLines={1}>
                {lastText}
              </Txt>
              <Txt style={[styles.val, { color: C.muted }]}>{unit === 'reps' ? kgHint : ''}</Txt>
              <Txt style={[styles.val, { color: C.muted }]}>–</Txt>
              <View style={[styles.todo, { width: 32, height: 32, marginHorizontal: 6 }]} />
            </View>
          );
        })}
      </View>
      <Press accessibilityRole="button" onPress={() => addSet(we.id)} style={styles.addSet}>
        <Icon name="plus" size={16} color={C.muted} />
        <Txt v="smallStrong" color={C.muted} style={{ fontSize: 14 }}>
          {t.workout.addSet}
        </Txt>
      </Press>
    </View>
  );
}

function RestCard({ voice }: { voice: boolean }) {
  const t = useT();
  const { rest, left } = useRest();
  if (!rest) return null;
  const mm = Math.floor(left / 60);
  const ss = `${left % 60}`.padStart(2, '0');
  const frac = rest.total ? Math.min(1, left / rest.total) : 0;
  return (
    <View accessibilityLabel={t.workout.rest} style={styles.rest}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Txt v="label" color={C.accent}>
            {t.workout.rest}
          </Txt>
          <Txt v="small" numberOfLines={1}>
            {rest.label}
          </Txt>
        </View>
        <Press
          accessibilityRole="switch"
          accessibilityState={{ checked: voice }}
          onPress={() => {
            if (voice) hush();
            setSetting('voice', !voice);
          }}
          style={styles.voice}>
          <Icon name={voice ? 'speaker' : 'speakerOff'} size={16} color={voice ? C.text : C.muted} />
          <Txt v="smallStrong" color={voice ? C.text : C.muted}>
            {voice ? t.workout.voiceOn : t.workout.voiceOff}
          </Txt>
        </Press>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Txt v="num" accessibilityLiveRegion="polite">{`${mm}:${ss}`}</Txt>
        <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.raised, overflow: 'hidden' }}>
          <View style={{ width: `${frac * 100}%`, height: 6, borderRadius: 3, backgroundColor: C.accent }} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button small variant="surface" label={t.workout.minus} style={{ flex: 1, paddingHorizontal: 4 }} onPress={() => adjustRest(-15)} />
        <Button small variant="surface" label={t.workout.plus} style={{ flex: 1, paddingHorizontal: 4 }} onPress={() => adjustRest(15)} />
        <Button small variant="surface" label={t.workout.skip} style={{ flex: 1, paddingHorizontal: 4 }} onPress={() => { hush(); skipRest(); }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  finish: { height: 40, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.surface },
  hintIcon: { width: 26, height: 26, borderRadius: 8, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  th: { fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase', color: C.faint, fontFamily: F.semibold },
  last: { flex: 1, fontSize: 14 },
  setRow: { height: 52, paddingHorizontal: 10, borderRadius: 12, backgroundColor: C.surface },
  currentRow: { height: 58, borderWidth: 2, borderColor: C.accent, paddingHorizontal: 8 },
  setNo: { width: 34, fontFamily: F.bold, fontSize: 16, color: C.text },
  val: { width: 66, textAlign: 'center', fontFamily: F.semibold, fontSize: 16, color: C.text },
  input: { width: 66, height: 42, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, color: C.text, textAlign: 'center', fontFamily: F.semibold, fontSize: 17, padding: 0 },
  doneDot: { width: 36, height: 36, marginHorizontal: 4, borderRadius: 18, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  todo: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: C.borderStrong },
  addSet: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 10, alignSelf: 'flex-start' },
  rest: { marginTop: 6, backgroundColor: C.surface, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.surface2 },
});
