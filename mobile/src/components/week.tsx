import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Press, Txt } from '@/components/ui';
import type { Week } from '@/db/workouts';
import { useT } from '@/i18n';
import type { WeekDay } from '@/plan/schedule';
import { C, F } from '@/theme';

/** What a day of the strip says to a screen reader. */
function useDayText() {
  const t = useT();
  return (d: WeekDay) =>
    d.kind === 'done'
      ? `${d.key ? t.plan.dayNames[d.key] : t.today.freeWorkout}, ${t.week.done}`
      : d.kind === 'train'
        ? t.plan.dayNames[d.key]
        : d.kind === 'walk'
          ? t.plan.walk
          : t.plan.rest;
}

/** This week on Today: a tick for each workout done, a ring for each one planned. Opens the Plan tab. */
export function WeekDots({ week, onPress }: { week: Week; onPress?: () => void }) {
  const t = useT();
  const text = useDayText();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${t.week.progress(week.done, week.target)}. ${week.days.map((d, i) => `${t.common.weekdaysLong[i]}: ${text(d)}`).join('. ')}`}
      onPress={onPress}
      style={styles.dots}>
      {week.days.map((d, i) => {
        const today = i === week.today;
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <Txt style={{ fontSize: 11, lineHeight: 14, fontFamily: today ? F.bold : F.semibold }} color={today ? C.accent : C.faint}>
              {t.common.weekdays[i]}
            </Txt>
            <View style={styles.dot}>
              {d.kind === 'done' ? (
                <View style={[styles.ring, { backgroundColor: C.accent }]}>
                  <Icon name="check" size={16} color={C.onAccent} strokeWidth={3} />
                </View>
              ) : d.kind === 'train' ? (
                <View style={[styles.ring, { borderWidth: 2, borderColor: today ? C.accent : C.borderStrong }]} />
              ) : (
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.raised }} />
              )}
            </View>
          </View>
        );
      })}
    </Press>
  );
}

/** This week on the Plan tab: the workout of each day, with a tick once done. */
export function WeekColumns({ week }: { week: Week }) {
  const t = useT();
  const text = useDayText();
  return (
    <View style={styles.week}>
      {week.days.map((d, i) => {
        const today = i === week.today;
        const workout = d.kind === 'done' || d.kind === 'train';
        const [a, b] =
          d.kind === 'done' || d.kind === 'train'
            ? d.key
              ? t.plan.dayShort[d.key]
              : [t.today.freeWorkout, '']
            : [d.kind === 'walk' ? t.plan.walk : t.plan.rest, ''];
        return (
          <View
            key={i}
            accessible
            accessibilityLabel={`${t.common.weekdaysLong[i]}: ${text(d)}`}
            style={[styles.dayCol, workout && { backgroundColor: C.surface2 }, d.kind === 'done' && { backgroundColor: C.accent }, today && { borderColor: C.accent }]}>
            <Txt style={{ fontSize: 11, lineHeight: 14, fontFamily: F.semibold }} color={d.kind === 'done' ? C.onAccent : today ? C.accent : C.faint}>
              {t.common.weekdays[i]}
            </Txt>
            <Txt
              style={{ fontSize: 12, lineHeight: 15, fontFamily: workout ? F.bold : F.medium, marginTop: 4 }}
              color={d.kind === 'done' ? C.onAccent : workout ? C.text : C.muted}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {a}
            </Txt>
            {d.kind === 'done' ? (
              <Icon name="check" size={14} color={C.onAccent} strokeWidth={3} />
            ) : b ? (
              <Txt style={{ fontSize: 12, lineHeight: 15, fontFamily: F.bold }} color={C.accent}>
                {b}
              </Txt>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', marginTop: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: C.surface },
  dot: { height: 28, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', gap: 4 },
  dayCol: { flex: 1, minHeight: 72, borderRadius: 12, backgroundColor: C.surface, alignItems: 'center', paddingTop: 8, paddingHorizontal: 2, borderWidth: 1.5, borderColor: 'transparent' },
});
