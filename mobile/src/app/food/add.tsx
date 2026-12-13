import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Header, Press, Txt } from '@/components/ui';
import { useQuery } from '@/db/db';
import { myFoods, recentFoods, type Meal } from '@/db/food';
import { bundled, foodName, searchFoods, searchOnline, sourceOf, type Food } from '@/food/foods';
import { useLang, useT } from '@/i18n';
import { C, F, GUTTER } from '@/theme';

type Row = { kind: 'label'; text: string } | { kind: 'food'; food: Food; grams?: number; portion?: string | null } | { kind: 'online' } | { kind: 'note'; text: string };

export default function AddFood() {
  const { meal, date } = useLocalSearchParams<{ meal: Meal; date: string }>();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [online, setOnline] = useState<{ q: string; state: 'loading' | 'done' | 'offline'; foods: Food[] } | null>(null);
  const mine = useQuery(() => myFoods());
  const recent = useQuery(() => recentFoods(20));
  const q = query.trim();

  const rows = useMemo<Row[]>(() => {
    if (!q) {
      const dishes = bundled().filter((x) => sourceOf(x.id) === 'dish');
      return [
        ...(recent.length ? [{ kind: 'label' as const, text: t.food.recent }, ...recent.map((r) => ({ kind: 'food' as const, ...r }))] : []),
        { kind: 'label', text: t.food.dishes },
        ...dishes.map((food) => ({ kind: 'food' as const, food })),
      ];
    }
    const local = searchFoods(q, lang, mine);
    const out: Row[] = local.length ? [{ kind: 'label', text: t.food.results }, ...local.map((food) => ({ kind: 'food' as const, food }))] : [{ kind: 'note', text: t.food.noResults }];
    if (online && online.q === q) {
      if (online.state === 'done') {
        out.push({ kind: 'label', text: t.food.sources.off });
        if (online.foods.length) out.push(...online.foods.map((food) => ({ kind: 'food' as const, food })));
        else out.push({ kind: 'note', text: t.food.onlineNone });
      }
      if (online.state === 'offline') out.push({ kind: 'note', text: t.food.offline });
      if (online.state === 'loading') out.push({ kind: 'online' });
    } else out.push({ kind: 'online' });
    return out;
  }, [q, lang, mine, recent, online, t]);

  const goOnline = async () => {
    const term = q;
    setOnline({ q: term, state: 'loading', foods: [] });
    const r = await searchOnline(term);
    setOnline({ q: term, state: r.error ? 'offline' : 'done', foods: r.foods });
  };

  const open = (food: Food, grams?: number, portion?: string | null) =>
    router.push({ pathname: '/food/amount', params: { id: food.id, meal, date, ...(grams ? { grams: `${grams}`, portion: portion ?? '' } : {}) } });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER }}>
        <Header onBack={() => router.back()} backLabel={t.common.back} title={t.food.addTo(t.food.meals[meal] ?? '')} />
        <View style={styles.search}>
          <Icon name="search" size={20} color={C.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.food.search}
            placeholderTextColor={C.faint}
            accessibilityLabel={t.food.search}
            style={styles.input}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
          />
          {query ? (
            <Press accessibilityLabel={t.common.close} onPress={() => setQuery('')} hitSlop={10}>
              <Icon name="x" size={18} color={C.muted} />
            </Press>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Action icon="barcode" label={t.food.scan} onPress={() => router.push({ pathname: '/food/scan', params: { meal, date } })} />
          <Action icon="plus" label={t.food.create} onPress={() => router.push({ pathname: '/food/new', params: { meal, date, name: q } })} />
        </View>
      </View>
      <FlatList
        data={rows}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(r, i) => (r.kind === 'food' ? `${r.food.id}-${i}` : `${r.kind}-${i}`)}
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: insets.bottom + 24 }}
        initialNumToRender={14}
        renderItem={({ item }) => {
          if (item.kind === 'label')
            return (
              <Txt v="label" style={{ marginTop: 16, marginBottom: 6 }}>
                {item.text}
              </Txt>
            );
          if (item.kind === 'note')
            return (
              <Txt v="small" style={{ marginTop: 14 }}>
                {item.text}
              </Txt>
            );
          if (item.kind === 'online')
            return (
              <Press accessibilityRole="button" onPress={goOnline} disabled={online?.state === 'loading'} style={styles.online}>
                {online?.state === 'loading' && online.q === q ? <ActivityIndicator color={C.accent} /> : <Icon name="globe" size={20} color={C.accent} />}
                <View style={{ flex: 1 }}>
                  <Txt v="bodyStrong">{online?.state === 'loading' && online.q === q ? t.food.searching : t.food.online}</Txt>
                  <Txt v="small">{t.food.onlineSub}</Txt>
                </View>
              </Press>
            );
          const x = item.food;
          const portion = x.portions[0];
          const sub = [
            x.brand,
            item.portion || (portion ? `${portion[lang]} · ${Math.round((x.kcal * portion.g) / 100)} kcal` : t.food.per100(Math.round(x.kcal))),
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <Press accessibilityRole="button" onPress={() => open(x, item.grams, item.portion)} style={styles.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt v="body" numberOfLines={2}>
                  {foodName(x, lang)}
                </Txt>
                <Txt v="small" numberOfLines={1}>
                  {sub}
                </Txt>
              </View>
              <Icon name="plus" size={20} color={C.accent} />
            </Press>
          );
        }}
      />
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: 'barcode' | 'plus'; label: string; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" onPress={onPress} style={styles.action}>
      <Icon name={icon} size={20} color={C.accent} />
      <Txt style={{ fontFamily: F.semibold, fontSize: 14, flexShrink: 1 }} numberOfLines={1}>
        {label}
      </Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, marginTop: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.surface },
  input: { flex: 1, minWidth: 0, height: 44, color: C.text, fontSize: 16, fontFamily: F.body, padding: 0 },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: 12, backgroundColor: C.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  online: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: C.surface },
});
