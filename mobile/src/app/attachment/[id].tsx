import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AttachmentArt } from '@/components/attachments';
import { ExerciseRow } from '@/components/media';
import { Card, Header, Txt } from '@/components/ui';
import { attachment, attachmentExercises } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { C, GUTTER } from '@/theme';

/** One handle or bar: a drawing, what it looks like, what it's for, how to clip it, its exercises. */
export default function AttachmentPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const a = attachment(id);
  const list = useMemo(() => (a ? attachmentExercises(a, lang) : []), [a, lang]);
  if (!a) return null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        initialNumToRender={8}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 24, gap: 8 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Header onBack={() => router.back()} backLabel={t.common.back} title={t.attach.title} />
            <AttachmentArt id={a.id} width="100%" style={{ marginTop: 14, borderRadius: 20, padding: 24 }} />
            <Txt v="h1" style={{ marginTop: 16 }} accessibilityRole="header">
              {a.n[lang]}
            </Txt>
            <Card style={{ marginTop: 14 }}>
              <Txt v="title">{t.attach.look}</Txt>
              <Txt v="body" color={C.muted} style={{ marginTop: 4 }}>
                {a.look[lang]}
              </Txt>
            </Card>
            <Card style={{ marginTop: 10 }}>
              <Txt v="title">{t.attach.use}</Txt>
              <Txt v="body" color={C.muted} style={{ marginTop: 4 }}>
                {a.use[lang]}
              </Txt>
            </Card>
            <Card style={{ marginTop: 10 }}>
              <Txt v="title">{t.attach.how}</Txt>
              <Txt v="body" color={C.muted} style={{ marginTop: 4 }}>
                {t.attach.howText}
              </Txt>
            </Card>
            <Txt v="label" style={{ marginTop: 20 }}>
              {t.attach.exercises(list.length)}
            </Txt>
          </View>
        }
        renderItem={({ item }) => <ExerciseRow e={item} />}
      />
    </View>
  );
}
