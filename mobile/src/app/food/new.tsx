import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Header, Txt } from '@/components/ui';
import { saveMyFood, type Meal } from '@/db/food';
import { useT } from '@/i18n';
import { C, F, GUTTER } from '@/theme';

const num = (s: string) => Number(s.replace(',', '.'));

/** A food of the user's own (a home recipe, a product without data online), per 100 g. */
export default function NewFood() {
  const params = useLocalSearchParams<{ meal: Meal; date: string; barcode?: string; name?: string }>();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(params.name ?? '');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [portionName, setPortionName] = useState('');
  const [portionG, setPortionG] = useState('');
  const ok = name.trim().length > 0 && num(kcal) > 0 && num(kcal) < 1000;

  const save = () => {
    if (!ok) return;
    const id = saveMyFood({
      name: name.trim(),
      barcode: params.barcode,
      kcal: num(kcal),
      p: num(p) || 0,
      c: num(c) || 0,
      f: num(f) || 0,
      portionName: portionName.trim() || undefined,
      portionG: num(portionG) || undefined,
    });
    router.replace({ pathname: '/food/amount', params: { id, meal: params.meal, date: params.date } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior="height">
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <Header onBack={() => router.back()} backLabel={t.common.back} />
        <Txt v="h1" style={{ marginTop: 12 }} accessibilityRole="header">
          {t.food.newTitle}
        </Txt>
        <Txt v="body" color={C.muted} style={{ marginTop: 6 }}>
          {params.barcode ? `${t.food.newSub} (${params.barcode})` : t.food.newSub}
        </Txt>

        <Field label={t.food.name} value={name} onChange={setName} text />
        <View style={styles.row2}>
          <Field label={t.food.kcalLabel} value={kcal} onChange={setKcal} />
          <Field label={t.food.proteinLabel} value={p} onChange={setP} />
        </View>
        <View style={styles.row2}>
          <Field label={t.food.carbsLabel} value={c} onChange={setC} />
          <Field label={t.food.fatLabel} value={f} onChange={setF} />
        </View>
        <View style={styles.row2}>
          <View style={{ flex: 1.6 }}>
            <Field label={t.food.portionName} value={portionName} onChange={setPortionName} text />
          </View>
          <Field label={t.food.portionG} value={portionG} onChange={setPortionG} />
        </View>
        {!ok && (name || kcal) ? (
          <Txt v="small" color={C.warn} style={{ marginTop: 12 }}>
            {t.food.invalid}
          </Txt>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 12 }}>
        <Button label={t.food.save} disabled={!ok} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, text }: { label: string; value: string; onChange: (v: string) => void; text?: boolean }) {
  return (
    <View style={{ flex: 1, marginTop: 14 }}>
      <Txt v="label" style={{ marginBottom: 6 }} numberOfLines={2}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(text ? v : v.replace(/[^0-9.,]/g, ''))}
        keyboardType={text ? 'default' : 'decimal-pad'}
        accessibilityLabel={label}
        maxLength={text ? 60 : 6}
        style={[styles.input, text ? { fontFamily: F.body, fontSize: 17 } : null]}
        placeholderTextColor={C.faint}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row2: { flexDirection: 'row', gap: 10 },
  input: { height: 52, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.raised, color: C.text, fontFamily: F.condBold, fontSize: 22 },
});
