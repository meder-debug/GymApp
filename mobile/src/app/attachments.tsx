import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AttachmentTile } from '@/components/attachments';
import { Header, Txt } from '@/components/ui';
import { ATTACHMENTS } from '@/data/library';
import { useT } from '@/i18n';
import { C, GUTTER } from '@/theme';

/** The guide to what hangs next to the cable machines. */
export default function Attachments() {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 24 }}>
      <Header onBack={() => router.back()} backLabel={t.common.back} />
      <Txt v="h1" style={{ marginTop: 12 }} accessibilityRole="header">
        {t.attach.title}
      </Txt>
      <Txt v="body" color={C.muted} style={{ marginTop: 6 }}>
        {t.attach.sub}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
        {ATTACHMENTS.map((a) => (
          <AttachmentTile key={a.id} a={a} />
        ))}
      </View>
    </ScrollView>
  );
}
