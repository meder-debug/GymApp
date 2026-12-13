import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseRow } from '@/components/media';
import { Chip, ChipRow, Header, Txt } from '@/components/ui';
import { byPopularity, EQUIP_GROUPS, EXERCISES, GROUP_LABEL, inTile, muscleLabel, type EquipGroup, type Exercise, type MuscleTile } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { C, GUTTER } from '@/theme';

type Item = { type: 'head'; key: string; label: string } | { type: 'ex'; key: string; e: Exercise };

export default function MuscleList() {
  const { key, group: initial } = useLocalSearchParams<{ key: MuscleTile; group?: string }>();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [group, setGroup] = useState<'all' | EquipGroup>((initial as EquipGroup) || 'all');

  const { items, count } = useMemo(() => {
    const ok = (e: Exercise) => group === 'all' || e.g === group;
    const main = EXERCISES.filter((e) => ok(e) && inTile(e, key, true)).sort(byPopularity(lang));
    const also = EXERCISES.filter((e) => ok(e) && inTile(e, key, false)).sort(byPopularity(lang));
    const out: Item[] = [];
    if (main.length) {
      if (also.length) out.push({ type: 'head', key: 'h-main', label: t.library.main });
      main.forEach((e) => out.push({ type: 'ex', key: e.id, e }));
    }
    if (also.length) {
      out.push({ type: 'head', key: 'h-also', label: t.library.also });
      also.forEach((e) => out.push({ type: 'ex', key: `a${e.id}`, e }));
    }
    return { items: out, count: main.length + also.length };
  }, [key, group, lang, t]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: GUTTER }}>
        <Header onBack={() => router.back()} backLabel={t.common.back} title={t.library.title} />
        <Txt v="h1" style={{ marginTop: 12 }} accessibilityRole="header">
          {muscleLabel(key, lang)}
        </Txt>
        <Txt v="small" style={{ marginTop: 2 }}>
          {t.library.count(count)}
        </Txt>
        <View style={{ marginTop: 12, marginBottom: 8 }}>
          <ChipRow>
            {(['all', ...EQUIP_GROUPS] as const).map((g) => (
              <Chip key={g} label={GROUP_LABEL[g][lang]} selected={group === g} onPress={() => setGroup(g)} />
            ))}
          </ChipRow>
        </View>
      </View>
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 24, gap: 8 }}
        initialNumToRender={10}
        windowSize={7}
        ListEmptyComponent={
          <Txt v="body" color={C.muted} style={{ marginTop: 16 }}>
            {t.library.noneFilter}
          </Txt>
        }
        renderItem={({ item }) =>
          item.type === 'head' ? (
            <Txt v="label" style={{ marginTop: 10 }}>
              {item.label}
            </Txt>
          ) : (
            <ExerciseRow e={item.e} />
          )
        }
      />
    </View>
  );
}
