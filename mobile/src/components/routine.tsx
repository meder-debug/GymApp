import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { exercise, exName } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { nextInRoutine, pauseRoutine, resumeRoutine, startRoutine, useRoutine } from '@/lib/coach';
import { READY_S, routineSeconds, type Move } from '@/plan/routine';
import { C, GUTTER } from '@/theme';

import { Icon } from './icons';
import { ExerciseVideo, Thumb } from './media';
import { Button, Card, Press, Txt } from './ui';

export type RoutineKind = 'warmup' | 'cooldown';

const minutesOf = (moves: Move[]) => Math.max(1, Math.round(routineSeconds(moves) / 60));
const clock = (s: number) => `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, '0')}`;
const openMove = (id: string) => router.push({ pathname: '/exercise/[id]', params: { id, from: 'workout' } });

function useWords(kind: RoutineKind) {
  const t = useT();
  const lang = useLang();
  const cues = kind === 'warmup' ? t.routine.warmCues : t.routine.coolCues;
  return {
    name: (id: string) => exName(exercise(id), lang),
    cue: (id: string) => cues[id] ?? '',
    dur: (m: Move) => (m.sides ? t.routine.eachSide(m.seconds) : t.routine.dur(m.seconds)),
  };
}

/** The warm-up or cool-down on Today: what's coming, with pictures. */
export function RoutineCard({ kind, moves }: { kind: RoutineKind; moves: Move[] }) {
  const t = useT();
  const w = useWords(kind);
  if (!moves.length) return null;
  return (
    <Card style={{ paddingVertical: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt v="label" color={C.accent}>
          {kind === 'warmup' ? t.routine.warmup : t.routine.cooldown}
        </Txt>
        <Txt v="small">{t.today.approx(minutesOf(moves))}</Txt>
      </View>
      {moves.map((m) => (
        <Press key={m.id} accessibilityRole="button" onPress={() => openMove(m.id)} style={styles.cardRow}>
          <Thumb id={m.id} size={44} radius={10} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt v="body" numberOfLines={2}>
              {w.name(m.id)}
            </Txt>
            <Txt v="small">{w.dur(m)}</Txt>
          </View>
        </Press>
      ))}
    </Card>
  );
}

/**
 * A guided routine inside the workout screen: the list before it starts, then each move with its
 * animation, a "get ready" countdown and a timer, then a done screen.
 */
export function RoutineStage({
  kind,
  routineKey,
  moves,
  header,
  onFinished,
  onLeave,
  onSkip,
  doneLabel,
  onDone,
}: {
  kind: RoutineKind;
  /** Ties the running timer to this workout ("12:warmup"). */
  routineKey: string;
  moves: Move[];
  header: ReactNode;
  /** Called once when the last move ends. */
  onFinished: () => void;
  /** The outline button before it starts: skip the warm-up, or back to the sets. */
  onLeave: { label: string; onPress: () => void };
  /** "Skip the rest" while it runs; `done` is how many moves were finished. */
  onSkip: (done: number) => void;
  doneLabel: string;
  onDone: () => void;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const w = useWords(kind);
  const { run: anyRun, left } = useRoutine();
  const run = anyRun?.key === routineKey ? anyRun : null;
  const state = !run ? 'idle' : run.phase === 'done' ? 'done' : 'running';
  const list: Move[] = run ? run.moves : moves;

  useEffect(() => {
    if (state === 'done') onFinished();
    // Once per finish; onFinished is a fresh function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const start = () =>
    startRoutine(
      routineKey,
      moves.map((m, i) => ({
        ...m,
        intro: (i === 0 ? t.coach.intro : t.coach.nextIntro)(w.name(m.id), t.coach.dur(m.seconds, m.sides), w.cue(m.id)),
      })),
      { go: t.coach.goShort, switchSides: t.coach.switchSides, done: kind === 'warmup' ? t.coach.warmDone : t.coach.coolDone, lang: t.coach.lang },
      READY_S,
    );

  const cur = run && state === 'running' ? list[run.index] : null;
  let phaseLabel = '';
  let shown = left;
  let total = run?.total ?? 1;
  if (run && cur) {
    if (run.pausedLeft != null) phaseLabel = t.routine.paused;
    else if (run.phase === 'ready') phaseLabel = t.routine.getReady;
    else if (cur.sides) phaseLabel = left > cur.seconds ? t.routine.firstSide : t.routine.otherSide;
    else phaseLabel = t.routine.go;
    if (run.phase === 'work' && cur.sides) {
      shown = left > cur.seconds ? left - cur.seconds : left;
      total = cur.seconds;
    }
  }
  const frac = total ? Math.min(1, shown / total) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: 16 }}>
        {header}

        {state === 'idle' ? (
          <>
            <Txt v="label" color={C.accent} style={{ marginTop: 18 }}>
              {kind === 'warmup' ? t.routine.warmup : t.routine.cooldown}
            </Txt>
            <Txt v="h1" accessibilityRole="header" style={{ marginTop: 2 }}>
              {kind === 'warmup' ? t.routine.warmTitle : t.routine.coolTitle}
            </Txt>
            <Txt v="body" color={C.muted} style={{ marginTop: 6 }}>
              {kind === 'warmup' ? t.routine.warmSub(minutesOf(moves)) : t.routine.coolSub(minutesOf(moves))}
            </Txt>
          </>
        ) : null}

        {cur && run ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
              <Txt v="label" color={C.accent}>
                {kind === 'warmup' ? t.routine.warmup : t.routine.cooldown}
              </Txt>
              <Txt v="small">{t.routine.moveOf(run.index + 1, list.length)}</Txt>
            </View>
            <View style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
              {list.map((m, i) => (
                <View key={m.id} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < run.index ? C.accent : i === run.index ? 'rgba(200,240,60,0.45)' : C.raised }} />
              ))}
            </View>
            <Press accessibilityRole="button" accessibilityLabel={t.workout.how} onPress={() => openMove(cur.id)} style={{ marginTop: 14 }}>
              <ExerciseVideo key={cur.id} id={cur.id} style={styles.video} />
            </Press>
            <Txt v="h2" style={{ marginTop: 12 }}>
              {w.name(cur.id)}
            </Txt>
            <Txt v="body" color={C.soft} style={{ marginTop: 4 }}>
              {w.cue(cur.id)}
            </Txt>
            <View style={styles.timer}>
              <View style={{ width: 120 }}>
                <Txt v="label" color={run.phase === 'ready' || run.pausedLeft != null ? C.muted : C.accent}>
                  {phaseLabel}
                </Txt>
                <Txt v="num" accessibilityLiveRegion="polite">
                  {clock(shown)}
                </Txt>
              </View>
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.raised, overflow: 'hidden' }}>
                <View style={{ width: `${frac * 100}%`, height: 6, borderRadius: 3, backgroundColor: run.phase === 'ready' ? C.muted : C.accent }} />
              </View>
            </View>
          </>
        ) : null}

        {state === 'done' ? (
          <View style={{ marginTop: 28, alignItems: 'flex-start' }}>
            <View style={styles.bigCheck}>
              <Icon name="check" size={30} color={C.onAccent} strokeWidth={3} />
            </View>
            <Txt v="h1" accessibilityRole="header" style={{ marginTop: 14 }}>
              {kind === 'warmup' ? t.routine.warmDone : t.routine.coolDone}
            </Txt>
            <Txt v="body" color={C.soft} style={{ marginTop: 6 }}>
              {kind === 'warmup' ? t.routine.lightSet : t.routine.coolDoneText}
            </Txt>
          </View>
        ) : null}

        <View style={{ gap: 8, marginTop: state === 'idle' ? 18 : 16 }}>
          {list.map((m, i) => {
            const done = state === 'done' || (!!run && i < run.index);
            const now = state === 'running' && run?.index === i;
            return (
              <Press key={m.id} accessibilityRole="button" onPress={() => openMove(m.id)} style={[styles.row, now && styles.rowNow]}>
                <Thumb id={m.id} size={state === 'idle' ? 64 : 44} radius={10} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="bodyStrong" numberOfLines={2} color={done ? C.muted : C.text}>
                    {w.name(m.id)}
                  </Txt>
                  {state === 'idle' ? (
                    <Txt v="small" numberOfLines={3} style={{ marginTop: 2 }}>
                      {w.cue(m.id)}
                    </Txt>
                  ) : null}
                </View>
                {done ? (
                  <View style={styles.doneDot}>
                    <Icon name="check" size={14} color={C.onAccent} strokeWidth={3} />
                  </View>
                ) : (
                  <Txt v="smallStrong" color={C.muted} style={{ maxWidth: 96, textAlign: 'right' }}>
                    {w.dur(m)}
                  </Txt>
                )}
              </Press>
            );
          })}
        </View>

        {state === 'running' && run ? (
          <Press accessibilityRole="button" onPress={() => onSkip(run.index)} style={styles.skip}>
            <Txt v="smallStrong" color={C.muted} style={{ fontSize: 14 }}>
              {t.routine.skipRest}
            </Txt>
          </Press>
        ) : null}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 12 }}>
        {state === 'idle' ? (
          <>
            <Button label={onLeave.label} variant="outline" style={{ flex: 1 }} onPress={onLeave.onPress} />
            <Button label={kind === 'warmup' ? t.routine.start : t.routine.startCool} icon="play" style={{ flex: 1.4 }} onPress={start} />
          </>
        ) : null}
        {state === 'running' && run ? (
          <>
            <Button
              label={run.pausedLeft != null ? t.routine.resume : t.routine.pause}
              icon={run.pausedLeft != null ? 'play' : 'pause'}
              variant="outline"
              style={{ flex: 1 }}
              onPress={run.pausedLeft != null ? resumeRoutine : pauseRoutine}
            />
            <Button
              label={run.phase === 'ready' ? t.routine.startNow : run.index === list.length - 1 ? t.routine.lastMove : t.routine.nextMove}
              style={{ flex: 1.4 }}
              onPress={nextInRoutine}
            />
          </>
        ) : null}
        {state === 'done' ? <Button label={doneLabel} style={{ flex: 1 }} onPress={onDone} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  video: { width: '100%', height: 210, borderRadius: 20 },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: 'transparent' },
  rowNow: { borderColor: C.accent },
  doneDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  skip: { alignSelf: 'flex-start', height: 44, justifyContent: 'center', paddingHorizontal: 8, marginTop: 4 },
  bigCheck: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});

