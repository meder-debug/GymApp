import type { BottomTabBarProps } from 'expo-router/tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { C, F } from '@/theme';

import { Icon, type IconName } from './icons';
import { Press, Txt } from './ui';

const TABS: Record<string, { icon: IconName; key: 'today' | 'plan' | 'food' | 'exercises' | 'progress' }> = {
  index: { icon: 'today', key: 'today' },
  plan: { icon: 'plan', key: 'plan' },
  food: { icon: 'food', key: 'food' },
  exercises: { icon: 'grid', key: 'exercises' },
  progress: { icon: 'progress', key: 'progress' },
};

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', height: 72 + insets.bottom, paddingBottom: insets.bottom, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.tabBg }}>
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const on = state.index === i;
        const color = on ? C.accent : '#8C949C';
        return (
          <Press
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.tabs[tab.key]}
            onPress={() => {
              const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!on && !e.defaultPrevented) navigation.navigate(route.name);
            }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Icon name={tab.icon} size={24} color={color} />
            <Txt style={{ fontSize: 12, lineHeight: 15, fontFamily: on ? F.bold : F.semibold }} color={color} numberOfLines={1}>
              {t.tabs[tab.key]}
            </Txt>
          </Press>
        );
      })}
    </View>
  );
}
