import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Thumb } from '@/components/media';
import { Header, Press, Txt } from '@/components/ui';
import { useQuery } from '@/db/db';
import { getProfile, updateProfile } from '@/db/workouts';
import { GYM_MACHINES, machineMuscles, type MachineRegion } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { C, GUTTER } from '@/theme';

const REGIONS: MachineRegion[] = ['upper', 'lower', 'core', 'cable', 'cardio'];

/** "Machines in my gym": untick what the gym doesn't have, and the plan works around it. */
export default function Gym() {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const missing = useQuery(() => getProfile()?.missing ?? []);
  const toggle = (id: string) =>
    updateProfile({ missing: missing.includes(id) ? missing.filter((x) => x !== id) : [...missing, id] });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 24 }}>
      <Header onBack={() => router.back()} backLabel={t.common.back} />
      <Txt v="h1" style={{ marginTop: 12 }} accessibilityRole="header">
        {t.gym.title}
      </Txt>
      <Txt v="body" color={C.muted} style={{ marginTop: 6 }}>
        {t.gym.sub}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
        <Txt v="smallStrong">{t.gym.have(GYM_MACHINES.length - missing.length, GYM_MACHINES.length)}</Txt>
        {missing.length ? (
          <Press accessibilityRole="button" onPress={() => updateProfile({ missing: [] })} style={styles.all}>
            <Txt v="smallStrong" color={C.accent}>
              {t.gym.all}
            </Txt>
          </Press>
        ) : null}
      </View>

      {REGIONS.map((r) => (
        <View key={r} style={{ marginTop: 20 }}>
          <Txt v="label" style={{ marginBottom: 8 }}>
            {t.library.regions[r]}
          </Txt>
          <View style={styles.group}>
            {GYM_MACHINES.filter((m) => m.region === r).map((m) => {
              const have = !missing.includes(m.id);
              return (
                <Press
                  key={m.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: have }}
                  accessibilityLabel={m.n[lang]}
                  onPress={() => toggle(m.id)}
                  style={styles.row}>
                  <Thumb id={m.photo} size={52} radius={10} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt v="bodyStrong" numberOfLines={2} color={have ? C.text : C.muted}>
                      {m.n[lang]}
                    </Txt>
                    <Txt style={{ fontSize: 12, lineHeight: 16 }} color={C.muted} numberOfLines={1}>
                      {machineMuscles(m, lang)}
                    </Txt>
                  </View>
                  <View style={[styles.box, { borderColor: have ? C.accent : C.borderStrong, backgroundColor: have ? C.accent : 'transparent' }]}>
                    {have ? <Icon name="check" size={14} color={C.onAccent} strokeWidth={3} /> : null}
                  </View>
                </Press>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: C.surface, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  all: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1.5, borderColor: C.accent, justifyContent: 'center' },
});
