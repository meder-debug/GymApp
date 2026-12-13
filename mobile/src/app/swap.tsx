import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Thumb } from '@/components/media';
import { Button, IconButton, Press, Txt } from '@/components/ui';
import { db } from '@/db/db';
import { moveToEnd, swapExercise, type WorkoutExerciseRow } from '@/db/workouts';
import { exercise, exName, muscleLabel, subtitle, type Exercise } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { alternatives } from '@/plan/swap';
import { C, F, GUTTER } from '@/theme';

export default function Swap() {
  const { weId } = useLocalSearchParams<{ weId: string }>();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const we = db.getFirstSync<WorkoutExerciseRow>('SELECT * FROM workout_exercises WHERE id = ?', Number(weId));
  const cur = we ? exercise(we.exercise_id) : undefined;
  const alts = useMemo(() => (cur ? alternatives(cur) : []), [cur]);
  if (!we || !cur) return null;

  const freeWeight = (x: Exercise) => (cur.g === 'machine' || cur.g === 'cable') && (x.g === 'dumbbell' || x.g === 'barbell');

  return (
    <View style={{ flex: 1 }}>
      <Pressable accessibilityLabel={t.common.close} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} onPress={() => router.back()} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Txt v="h2" accessibilityRole="header">
                {t.swap.taken(exName(cur, lang))}
              </Txt>
              <Txt v="small" style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
                {t.swap.sub}
              </Txt>
            </View>
            <IconButton name="x" label={t.common.close} onPress={() => router.back()} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12, alignItems: 'center' }}>
            <Txt v="label" style={{ marginRight: 2 }}>
              {t.swap.works}
            </Txt>
            {[cur.t, ...cur.s.slice(0, 2)].map((m) => (
              <View key={m} style={styles.tag}>
                <Txt v="small" color={C.soft}>
                  {muscleLabel(m, lang)}
                </Txt>
              </View>
            ))}
          </View>
          <View style={{ gap: 8, marginTop: 14 }}>
            {alts.length === 0 ? (
              <Txt v="body" color={C.muted}>
                {t.swap.none}
              </Txt>
            ) : null}
            {alts.map((x, i) => (
              <View key={x.id} style={[styles.row, i === 0 && { borderWidth: 1.5, borderColor: C.accent }]}>
                <Press accessibilityRole="button" onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: x.id, from: 'workout' } })}>
                  <Thumb id={x.id} size={60} />
                </Press>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Txt v="bodyStrong" numberOfLines={2} style={{ flexShrink: 1 }}>
                      {exName(x, lang)}
                    </Txt>
                    {i === 0 ? (
                      <View style={styles.best}>
                        <Txt style={{ fontFamily: F.bold, fontSize: 11, lineHeight: 14 }} color={C.onAccent}>
                          {t.swap.best}
                        </Txt>
                      </View>
                    ) : null}
                  </View>
                  <Txt v="small" numberOfLines={1} style={{ marginTop: 2 }}>
                    {subtitle(x, lang) + (freeWeight(x) ? ` · ${t.swap.light}` : '')}
                  </Txt>
                </View>
                <Press
                  accessibilityRole="button"
                  accessibilityLabel={`${t.swap.use} ${exName(x, lang)}`}
                  onPress={() => {
                    swapExercise(we.id, x.id);
                    router.back();
                  }}
                  style={styles.use}>
                  <Txt v="bodyStrong" color={C.accent}>
                    {t.swap.use}
                  </Txt>
                </Press>
              </View>
            ))}
          </View>
          <Button
            label={t.swap.later}
            variant="outline"
            style={{ marginTop: 16 }}
            onPress={() => {
              moveToEnd(we.id);
              router.back();
            }}
          />
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%', backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, borderTopWidth: 1, borderColor: C.line },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, marginBottom: 14 },
  tag: { height: 28, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: C.surface },
  best: { height: 20, paddingHorizontal: 6, borderRadius: 6, backgroundColor: C.accent, justifyContent: 'center' },
  use: { height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: C.accent, justifyContent: 'center' },
});
