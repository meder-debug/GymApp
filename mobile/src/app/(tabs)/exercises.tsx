import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AttachmentArt } from '@/components/attachments';
import { Icon } from '@/components/icons';
import { ExerciseRow, Thumb } from '@/components/media';
import { Chip, ChipRow, Press, Segmented, Txt } from '@/components/ui';
import {
  EQUIP_GROUPS,
  EXERCISES,
  GROUP_LABEL,
  inTile,
  MACHINES,
  machineMuscles,
  MUSCLE_SECTIONS,
  muscleLabel,
  search,
  type EquipGroup,
  type Machine,
  type MachineRegion,
} from '@/data/library';
import { useLang, useT } from '@/i18n';
import { C, F, GUTTER } from '@/theme';

type Mode = 'muscle' | 'machine';
const REGIONS: ('all' | MachineRegion)[] = ['all', 'upper', 'lower', 'core', 'cable', 'cardio', 'free'];

export default function Library() {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('muscle');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | EquipGroup>('all');
  const [region, setRegion] = useState<'all' | MachineRegion>('all');
  const results = useMemo(() => search(query, lang), [query, lang]);
  const searching = query.trim().length > 0;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: GUTTER, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
      <Txt v="h1" accessibilityRole="header">
        {t.library.title}
      </Txt>
      <View style={{ marginTop: 14 }}>
        <Segmented
          options={[
            { key: 'muscle', label: t.library.byMuscle },
            { key: 'machine', label: t.library.byMachine },
          ]}
          value={mode}
          onChange={setMode}
        />
      </View>
      <View style={styles.search}>
        <Icon name="search" size={20} color={C.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t.library.search}
          placeholderTextColor={C.faint}
          accessibilityLabel={t.library.search}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
        />
        {searching ? (
          <Press accessibilityLabel={t.common.close} onPress={() => setQuery('')} hitSlop={10}>
            <Icon name="x" size={18} color={C.muted} />
          </Press>
        ) : null}
      </View>

      {searching ? (
        <SearchResults exercises={results.exercises} machines={results.machines} />
      ) : mode === 'muscle' ? (
        <>
          <View style={{ marginTop: 12 }}>
            <ChipRow>
              {(['all', ...EQUIP_GROUPS] as const).map((g) => (
                <Chip key={g} label={GROUP_LABEL[g][lang]} selected={group === g} onPress={() => setGroup(g)} />
              ))}
            </ChipRow>
          </View>
          {MUSCLE_SECTIONS.map((sec) => (
            <View key={sec.key} style={{ marginTop: 18 }}>
              <Txt v="label" style={{ marginBottom: 8 }}>
                {t.library.sections[sec.key]}
              </Txt>
              <View style={styles.tiles}>
                {sec.tiles.map((tile) => {
                  const n = EXERCISES.filter((e) => (group === 'all' || e.g === group) && inTile(e, tile, true)).length;
                  return (
                    <Press
                      key={tile}
                      accessibilityRole="button"
                      accessibilityLabel={`${muscleLabel(tile, lang)}, ${t.library.count(n)}`}
                      onPress={() => router.push({ pathname: '/muscle/[key]', params: { key: tile, group } })}
                      style={styles.tile}>
                      <Txt v="bodyStrong" numberOfLines={1}>
                        {muscleLabel(tile, lang)}
                      </Txt>
                      <Txt style={{ fontSize: 12, lineHeight: 15 }} color={C.faint}>
                        {n}
                      </Txt>
                    </Press>
                  );
                })}
              </View>
            </View>
          ))}
        </>
      ) : (
        <>
          <View style={{ marginTop: 12 }}>
            <ChipRow>
              {REGIONS.map((r) => (
                <Chip key={r} label={t.library.regions[r]} selected={region === r} onPress={() => setRegion(r)} />
              ))}
            </ChipRow>
          </View>
          <View style={[styles.grid, { marginTop: 16 }]}>
            {MACHINES.filter((m) => region === 'all' || m.region === region).map((m) => (
              <MachineCard key={m.id} m={m} />
            ))}
            {region === 'all' || region === 'cable' ? <HandlesCard /> : null}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function MachineCard({ m }: { m: Machine }) {
  const lang = useLang();
  return (
    <Press accessibilityRole="button" onPress={() => router.push({ pathname: '/machine/[id]', params: { id: m.id } })} style={styles.card}>
      <Thumb id={m.photo} size="100%" radius={0} style={{ height: 118, width: '100%' }} />
      <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 }}>
        <Txt v="bodyStrong" numberOfLines={2}>
          {m.n[lang]}
        </Txt>
        <Txt style={{ fontSize: 12, lineHeight: 16, marginTop: 2 }} color={C.muted} numberOfLines={1}>
          {machineMuscles(m, lang)}
        </Txt>
      </View>
    </Press>
  );
}

/** The guide to the cable handles and bars, next to the machines. */
function HandlesCard() {
  const t = useT();
  return (
    <Press accessibilityRole="button" onPress={() => router.push('/attachments')} style={styles.card}>
      <AttachmentArt id="close-grip" width="100%" style={{ height: 118, borderRadius: 0, aspectRatio: undefined }} />
      <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 }}>
        <Txt v="bodyStrong" numberOfLines={2}>
          {t.attach.title}
        </Txt>
        <Txt style={{ fontSize: 12, lineHeight: 16, marginTop: 2 }} color={C.muted} numberOfLines={1}>
          {t.attach.cardSub}
        </Txt>
      </View>
    </Press>
  );
}

function SearchResults({ exercises, machines }: { exercises: typeof EXERCISES; machines: Machine[] }) {
  const t = useT();
  if (!exercises.length && !machines.length) {
    return (
      <Txt v="body" color={C.muted} style={{ marginTop: 24 }}>
        {t.library.none}
      </Txt>
    );
  }
  return (
    <View style={{ marginTop: 16, gap: 8 }}>
      {machines.length ? (
        <>
          <Txt v="label">{t.library.machines}</Txt>
          <View style={styles.grid}>
            {machines.slice(0, 4).map((m) => (
              <MachineCard key={m.id} m={m} />
            ))}
          </View>
        </>
      ) : null}
      {exercises.length ? <Txt v="label" style={{ marginTop: machines.length ? 8 : 0 }}>{`${t.library.exercises} · ${exercises.length}`}</Txt> : null}
      {exercises.slice(0, 60).map((e) => (
        <ExerciseRow key={e.id} e={e} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, marginTop: 14, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.surface },
  searchInput: { flex: 1, minWidth: 0, height: 44, color: C.text, fontSize: 16, fontFamily: F.body, padding: 0 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.6%', flexGrow: 1, maxWidth: '33%', height: 56, borderRadius: 14, backgroundColor: C.surface, paddingHorizontal: 14, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48.5%', flexGrow: 1, maxWidth: '50%', borderRadius: 16, backgroundColor: C.surface, overflow: 'hidden' },
});
