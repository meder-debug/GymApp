import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Txt } from '@/components/ui';
import { myFoodByBarcode, type Meal } from '@/db/food';
import { lookupBarcode } from '@/food/foods';
import { useT } from '@/i18n';
import { C, GUTTER } from '@/theme';

type State = { kind: 'scanning' } | { kind: 'looking'; code: string } | { kind: 'notFound'; code: string } | { kind: 'offline'; code: string };

/** Scans a food barcode, then looks it up: the user's own foods first, then Open Food Facts. */
export default function Scan() {
  const { meal, date } = useLocalSearchParams<{ meal: Meal; date: string }>();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: 'scanning' });
  const busy = useRef(false);

  const onScan = async ({ data }: BarcodeScanningResult) => {
    if (busy.current) return;
    busy.current = true;
    const code = data.trim();
    setState({ kind: 'looking', code });
    const mine = myFoodByBarcode(code);
    const found = mine ?? (await lookupBarcode(code));
    if (mine || ('food' in found && found.food)) {
      const id = mine ? mine.id : (found as { food: { id: string } }).food.id;
      router.replace({ pathname: '/food/amount', params: { id, meal, date } });
      return;
    }
    setState({ kind: 'error' in found && found.error === 'offline' ? 'offline' : 'notFound', code });
  };

  const again = () => {
    busy.current = false;
    setState({ kind: 'scanning' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={state.kind === 'scanning' ? onScan : undefined}
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 16 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <IconButton name="back" label={t.common.back} onPress={() => router.back()} style={{ backgroundColor: 'rgba(0,0,0,0.55)' }} />
          <Txt v="title" style={styles.shadow}>
            {t.food.scanTitle}
          </Txt>
        </View>

        {!permission ? null : !permission.granted ? (
          <View style={styles.center}>
            <Txt v="body" style={{ textAlign: 'center' }}>
              {t.food.cameraNeeded}
            </Txt>
            <Button label={t.food.allowCamera} style={{ marginTop: 16, alignSelf: 'stretch' }} onPress={requestPermission} />
          </View>
        ) : (
          <>
            <View style={styles.center} pointerEvents="none">
              <View style={styles.frame} />
              <Txt v="bodyStrong" style={[styles.shadow, { marginTop: 18, textAlign: 'center' }]}>
                {t.food.scanHint}
              </Txt>
            </View>
            {state.kind !== 'scanning' ? (
              <View style={styles.sheet}>
                {state.kind === 'looking' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <ActivityIndicator color={C.accent} />
                    <Txt v="bodyStrong">{t.food.lookingUp}</Txt>
                  </View>
                ) : (
                  <>
                    <Txt v="bodyStrong">{state.kind === 'offline' ? t.food.offline : t.food.notFound(state.code)}</Txt>
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                      <Button label={t.food.scanAgain} variant="outline" small style={{ flex: 1 }} onPress={again} />
                      {state.kind === 'notFound' ? (
                        <Button
                          label={t.food.createIt}
                          small
                          style={{ flex: 1 }}
                          onPress={() => router.replace({ pathname: '/food/new', params: { meal, date, barcode: state.code } })}
                        />
                      ) : null}
                    </View>
                  </>
                )}
              </View>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 260, height: 150, borderRadius: 18, borderWidth: 3, borderColor: C.accent },
  shadow: { textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 6 },
  sheet: { padding: 16, borderRadius: 20, backgroundColor: C.surface },
});
