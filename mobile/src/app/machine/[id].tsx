import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AttachmentTile } from '@/components/attachments';
import { ExerciseRow, ExerciseVideo } from '@/components/media';
import { Card, Header, Txt } from '@/components/ui';
import { byPopularity, exercise, machine, machineAttachments, machineMuscles, type Exercise } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { C, GUTTER } from '@/theme';

export default function MachinePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const m = machine(id);
  const list = useMemo(
    () => (m ? m.ids.map((i) => exercise(i)).filter((e): e is Exercise => !!e).sort(byPopularity(lang)) : []),
    [m, lang],
  );
  const handles = useMemo(() => (m ? machineAttachments(m) : []), [m]);
  if (!m) return null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        initialNumToRender={8}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 24, gap: 8 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Header onBack={() => router.back()} backLabel={t.common.back} title={t.library.byMachine} />
            <ExerciseVideo id={m.photo} style={{ marginTop: 14, height: 240, borderRadius: 20 }} />
            <Txt v="h1" style={{ marginTop: 16 }} accessibilityRole="header">
              {m.n[lang]}
            </Txt>
            <Txt v="small" style={{ marginTop: 2 }}>
              {machineMuscles(m, lang)}
            </Txt>
            <Card style={{ marginTop: 14 }}>
              <Txt v="title">{t.machine.find}</Txt>
              <Txt v="body" color={C.muted} style={{ marginTop: 4 }}>
                {m.f[lang]}
              </Txt>
            </Card>
            {handles.length ? (
              <>
                <Txt v="label" style={{ marginTop: 20, marginBottom: 8 }}>
                  {t.machine.handles}
                </Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {handles.map((a) => (
                    <AttachmentTile key={a.id} a={a} />
                  ))}
                </View>
              </>
            ) : null}
            <Txt v="label" style={{ marginTop: 20 }}>
              {m.free ? t.machine.withIt(list.length) : t.machine.onIt(list.length)}
            </Txt>
          </View>
        }
        renderItem={({ item }) => <ExerciseRow e={item} />}
      />
    </View>
  );
}
