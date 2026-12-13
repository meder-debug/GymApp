import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClipOnCard } from '@/components/attachments';
import { Icon, type IconName } from '@/components/icons';
import { ExerciseVideo, Thumb } from '@/components/media';
import { Button, Header, Press, showToast, Txt } from '@/components/ui';
import { useQuery } from '@/db/db';
import { activeWorkout, addToToday, isPlannedToday, todayExtras } from '@/db/workouts';
import { equipLabel, exercise, exName, machine, mistakes, muscleLabel, steps, type Tempo } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { useNow } from '@/lib/clock';
import { hush, say, startCount, stopCount, useCount } from '@/lib/coach';
import { C, F, GUTTER } from '@/theme';

export default function ExercisePage() {
  const { id, from, reps } = useLocalSearchParams<{ id: string; from?: string; reps?: string }>();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const e = exercise(id);
  const [slow, setSlow] = useState(false);
  const [listening, setListening] = useState(false);
  const [counting, setCounting] = useState(false);
  const inToday = useQuery(() => isPlannedToday(id) || (!activeWorkout() && todayExtras().includes(id)), [id]);

  useEffect(
    () => () => {
      hush();
      stopCount();
    },
    [],
  );

  if (!e) return null;
  const m = machine(e.m);
  const stepList = steps(e, lang);
  const mistakeList = mistakes(e, lang);
  const words = t.exercise;

  const listen = () => {
    if (listening) {
      hush();
      setListening(false);
      return;
    }
    stopCount();
    setCounting(false);
    setListening(true);
    say(`${exName(e, lang)}. ${stepList.join(' ')}`, t.coach.lang, { force: true, onDone: () => setListening(false) });
  };

  const add = () => {
    const where = addToToday(e.id);
    showToast(where === 'workout' ? t.exercise.addedWorkout : where === 'already' ? t.exercise.already : t.exercise.addedToday);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: 24 }}>
        <Header
          onBack={() => router.back()}
          backLabel={t.common.back}
          title={`${muscleLabel(e.t, lang)} · ${equipLabel(e.eq, lang)}`}
        />

        <View style={styles.video}>
          <ExerciseVideo id={e.id} rate={slow ? 0.5 : 1} style={StyleSheet.absoluteFill} />
          <Press
            accessibilityRole="button"
            accessibilityState={{ selected: slow }}
            onPress={() => setSlow((x) => !x)}
            style={[styles.slow, slow && { backgroundColor: C.accent }]}>
            <Txt v="smallStrong" color={slow ? C.onAccent : C.text}>
              {slow ? t.exercise.normal : t.exercise.slow}
            </Txt>
          </Press>
          <Txt style={styles.credit}>{t.exercise.attribution}</Txt>
        </View>

        <Txt v="h1" style={{ marginTop: 16, fontSize: 34 }} accessibilityRole="header">
          {exName(e, lang)}
        </Txt>
        <View style={styles.chips}>
          <View style={[styles.tag, { borderWidth: 1.5, borderColor: C.accent }]}>
            <Txt v="smallStrong">{`${muscleLabel(e.t, lang)} · ${t.exercise.main}`}</Txt>
          </View>
          {e.s.slice(0, 3).map((s) => (
            <View key={s} style={[styles.tag, { borderWidth: 1, borderColor: C.border }]}>
              <Txt v="small" color={C.soft}>
                {muscleLabel(s, lang)}
              </Txt>
            </View>
          ))}
          <View style={[styles.tag, { backgroundColor: C.surface }]}>
            <Txt v="small" color={C.soft}>
              {equipLabel(e.eq, lang)}
            </Txt>
          </View>
          {e.tags?.includes('floor') ? (
            <View style={[styles.tag, { backgroundColor: C.surface }]}>
              <Txt v="small" color={C.soft}>
                {t.exercise.floorTag}
              </Txt>
            </View>
          ) : null}
          {e.tags?.includes('jump') ? (
            <View style={[styles.tag, { backgroundColor: C.surface }]}>
              <Txt v="small" color={C.soft}>
                {t.exercise.jumpTag}
              </Txt>
            </View>
          ) : null}
        </View>

        {m && !m.free ? (
          <Press accessibilityRole="button" onPress={() => router.push({ pathname: '/machine/[id]', params: { id: m.id } })} style={styles.find}>
            <Thumb id={m.photo} size={104} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt v="title">{t.exercise.find}</Txt>
              <Txt v="small" style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
                {m.f[lang]}
              </Txt>
            </View>
          </Press>
        ) : null}
        <ClipOnCard id={e.a} />

        <View style={styles.actions}>
          <Action icon={listening ? 'speakerOff' : 'speaker'} title={listening ? t.exercise.stop : t.exercise.listen} sub={t.exercise.listenSub} onPress={listen} />
          {e.k === 'strength' && e.tp ? (
            <Action
              icon="metronome"
              title={t.exercise.count}
              sub={t.exercise.countSub}
              selected={counting}
              onPress={() => {
                hush();
                stopCount();
                setListening(false);
                setCounting((c) => !c);
              }}
            />
          ) : null}
        </View>
        {counting && e.tp ? <RepCounter tempo={e.tp} total={Number(reps) || 12} /> : null}

        {e.k === 'cardio' || e.k === 'hold' || e.k === 'stretch' ? (
          <View style={[styles.note]}>
            <Icon name="info" size={18} color={C.accent} />
            <Txt v="small" color={C.soft} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
              {e.k === 'cardio' ? words.cardioNote : e.k === 'hold' ? words.holdNote : words.stretchNote}
            </Txt>
          </View>
        ) : null}

        <Txt v="h3" style={{ marginTop: 24, marginBottom: 10 }} accessibilityRole="header">
          {t.exercise.how}
        </Txt>
        <View style={{ gap: 12 }}>
          {stepList.map((s, i) => (
            <View key={i} style={styles.step}>
              <View style={styles.stepNum}>
                <Txt style={{ fontFamily: F.bold, fontSize: 14 }} color={C.accent}>
                  {i + 1}
                </Txt>
              </View>
              <Txt v="body" style={{ flex: 1 }}>
                {s}
              </Txt>
            </View>
          ))}
        </View>

        {mistakeList.length ? (
          <>
            <Txt v="h3" style={{ marginTop: 24, marginBottom: 10 }} accessibilityRole="header">
              {t.exercise.mistakes}
            </Txt>
            <View style={{ gap: 10 }}>
              {mistakeList.map((s, i) => (
                <View key={i} style={styles.step}>
                  <View style={[styles.stepNum, { backgroundColor: C.warnBg }]}>
                    <Icon name="x" size={14} color={C.warn} strokeWidth={3} />
                  </View>
                  <Txt v="body" style={{ flex: 1 }}>
                    {s}
                  </Txt>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {e.tp ? <TempoCard tempo={e.tp} /> : null}
      </ScrollView>
      {from !== 'workout' ? (
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 12 }}>
          <Button
            label={inToday ? t.exercise.already : t.exercise.add}
            icon={inToday ? 'check' : 'plus'}
            variant={inToday ? 'outline' : 'primary'}
            disabled={inToday}
            onPress={add}
          />
        </View>
      ) : null}
    </View>
  );
}

function Action({ icon, title, sub, onPress, selected }: { icon: IconName; title: string; sub: string; onPress: () => void; selected?: boolean }) {
  return (
    <Press accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress} style={[styles.action, selected && { borderWidth: 1.5, borderColor: C.accent }]}>
      <Icon name={icon} size={22} color={C.accent} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="bodyStrong">{title}</Txt>
        <Txt style={{ fontSize: 12, lineHeight: 15 }} color={C.muted} numberOfLines={1}>
          {sub}
        </Txt>
      </View>
    </Press>
  );
}

function TempoCard({ tempo }: { tempo: Tempo }) {
  const t = useT();
  const parts = t.exercise.tempoParts[tempo];
  const flex = tempo === 'lower' ? [2.5, 0.8, 1] : [1, 1, 2.5];
  const colors = tempo === 'lower' ? ['#5A6168', '#9BA3AB', C.accent] : [C.accent, '#9BA3AB', '#5A6168'];
  return (
    <View style={[styles.tempo]} accessible accessibilityLabel={`${t.exercise.tempo}: ${parts.join(', ')}`}>
      <Txt v="bodyStrong">{t.exercise.tempo}</Txt>
      <View style={{ flexDirection: 'row', gap: 2, marginTop: 10, height: 8 }}>
        {parts.map((_, i) => (
          <View key={i} style={{ flex: flex[i], borderRadius: 4, backgroundColor: colors[i] }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 2, marginTop: 6 }}>
        {parts.map((p, i) => (
          <Txt key={i} style={{ flex: flex[i], fontSize: 12, lineHeight: 15 }} color={C.muted}>
            {p}
          </Txt>
        ))}
      </View>
      <Txt v="small" style={{ marginTop: 10 }}>
        {t.exercise.breath[tempo]}
      </Txt>
    </View>
  );
}

function RepCounter({ tempo, total }: { tempo: Tempo; total: number }) {
  const t = useT();
  const c = useCount();
  const now = useNow(100);
  const lowerFirst = tempo === 'lower';
  const progress = c.running && c.phaseMs ? Math.max(0, Math.min(1, (now - c.phaseStart) / c.phaseMs)) : 0;
  return (
    <View style={styles.counter}>
      {c.running || c.rep > 0 ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
            <Txt v="num" style={{ fontSize: 64, lineHeight: 68 }}>
              {c.rep}
            </Txt>
            <Txt v="title" color={C.muted}>
              / {total}
            </Txt>
            <View style={{ flex: 1 }} />
            <Txt v="h2" color={C.accent}>
              {c.running ? t.exercise.phases[tempo][c.phase] : ''}
            </Txt>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.raised, overflow: 'hidden', marginTop: 6 }}>
            <View style={{ width: `${progress * 100}%`, height: 6, backgroundColor: C.accent }} />
          </View>
        </>
      ) : (
        <Txt v="body" color={C.soft}>
          {t.exercise.countReady(total)}
        </Txt>
      )}
      <Button
        small
        style={{ marginTop: 12 }}
        variant={c.running ? 'outline' : 'primary'}
        icon={c.running ? 'pause' : 'play'}
        label={c.running ? t.exercise.countStop : t.exercise.countStart}
        onPress={() =>
          c.running
            ? stopCount()
            : startCount(total, lowerFirst, { slow: t.coach.slow, down: t.coach.down, done: t.coach.countDone, lang: t.coach.lang })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  video: { marginTop: 14, height: 262, borderRadius: 20, overflow: 'hidden', backgroundColor: C.media },
  slow: { position: 'absolute', left: 12, bottom: 12, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.raised, justifyContent: 'center' },
  credit: { position: 'absolute', right: 10, bottom: 6, fontSize: 10, lineHeight: 12, color: '#6B7178', fontFamily: F.body },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  tag: { height: 28, paddingHorizontal: 10, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  find: { flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 16, padding: 12, borderRadius: 16, backgroundColor: C.surface },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  action: { flex: 1, height: 64, borderRadius: 16, backgroundColor: C.surface, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  counter: { marginTop: 10, padding: 16, borderRadius: 16, backgroundColor: C.surface },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 16, padding: 14, borderRadius: 16, backgroundColor: C.surface },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  tempo: { marginTop: 22, backgroundColor: C.surface, borderRadius: 16, padding: 16 },
});
