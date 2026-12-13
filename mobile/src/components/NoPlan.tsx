import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { C, GUTTER } from '@/theme';

import { Button, Txt } from './ui';

export function NoPlan() {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 16, paddingHorizontal: GUTTER, justifyContent: 'center' }}>
      <Txt v="h1">{t.today.noPlanTitle}</Txt>
      <Txt v="body" color={C.muted} style={{ marginTop: 8 }}>
        {t.today.noPlanText}
      </Txt>
      <Button label={t.today.noPlanButton} style={{ marginTop: 20 }} onPress={() => router.push('/setup')} />
    </View>
  );
}
