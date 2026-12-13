import { useSyncExternalStore, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, F, GUTTER } from '@/theme';

import { Icon, type IconName } from './icons';

type Variant = 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'bodyStrong' | 'small' | 'smallStrong' | 'label' | 'num' | 'numSmall';
const TEXT: Record<Variant, TextStyle> = {
  h1: { fontFamily: F.condBold, fontSize: 36, lineHeight: 40 },
  h2: { fontFamily: F.condBold, fontSize: 28, lineHeight: 31 },
  h3: { fontFamily: F.bold, fontSize: 18, lineHeight: 24 },
  title: { fontFamily: F.semibold, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: F.semibold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.muted },
  smallStrong: { fontFamily: F.semibold, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: F.bold, fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase', color: C.muted },
  num: { fontFamily: F.condBold, fontSize: 48, lineHeight: 52 },
  numSmall: { fontFamily: F.condBold, fontSize: 24, lineHeight: 28 },
};

export function Txt({ v = 'body', color, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  return <Text {...rest} style={[{ color: C.text }, TEXT[v], color ? { color } : null, style]} />;
}

export function Press({ style, children, ...rest }: PressableProps & { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable {...rest} style={({ pressed }) => [style, pressed && !rest.disabled ? { opacity: 0.7 } : null]}>
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  small,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'outline' | 'surface' | 'ghost' | 'danger';
  icon?: IconName;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fg = variant === 'primary' ? C.onAccent : variant === 'ghost' ? C.muted : variant === 'danger' ? C.danger : C.text;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={[
        s.button,
        small && { height: 44, borderRadius: 12 },
        variant === 'primary' && { backgroundColor: C.accent },
        variant === 'surface' && { backgroundColor: C.surface2 },
        (variant === 'outline' || variant === 'danger') && { borderWidth: 1, borderColor: variant === 'danger' ? '#5A2E2A' : C.border },
        disabled && { opacity: 0.4 },
        style,
      ]}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Txt v={variant === 'primary' ? 'bodyStrong' : 'bodyStrong'} color={fg} style={{ fontFamily: variant === 'primary' ? F.bold : F.semibold, fontSize: small ? 15 : 17 }}>
        {label}
      </Txt>
    </Press>
  );
}

export function IconButton({ name, label, onPress, style, color }: { name: IconName; label: string; onPress?: () => void; style?: StyleProp<ViewStyle>; color?: string }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={[s.iconButton, style]}>
      <Icon name={name} size={22} color={color ?? C.text} />
    </Press>
  );
}

export function Chip({ label, selected, onPress, style }: { label: string; selected?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[s.chip, { backgroundColor: selected ? C.accent : C.surface }, style]}>
      <Txt style={{ fontFamily: selected ? F.bold : F.semibold, fontSize: 14 }} color={selected ? C.onAccent : C.text}>
        {label}
      </Txt>
    </Press>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GUTTER, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: GUTTER }}>
      {children}
    </ScrollView>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.segmented}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Press key={o.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.key)} style={[s.segment, on && { backgroundColor: C.raised }]}>
            <Txt style={{ fontFamily: on ? F.bold : F.semibold, fontSize: 15 }} color={on ? C.text : C.muted}>
              {o.label}
            </Txt>
          </Press>
        );
      })}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** A full screen with the dark ground, safe-area padding and optional scrolling. */
export function Screen({
  children,
  scroll = true,
  footer,
  padTop = true,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  padTop?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: padTop ? insets.top + 12 : 12, paddingHorizontal: GUTTER, paddingBottom: 24 };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={[pad, contentStyle]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 12, backgroundColor: C.bg }}>{footer}</View> : null}
    </View>
  );
}

export function Header({ title, onBack, right, backLabel }: { title?: string; onBack: () => void; right?: ReactNode; backLabel: string }) {
  return (
    <View style={s.header}>
      <IconButton name="back" label={backLabel} onPress={onBack} />
      <Txt v="smallStrong" color={C.muted} style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </Txt>
      {right}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.line }} />;
}

// ---------- Toast ----------
let toast: { text: string; id: number } | null = null;
const toastListeners = new Set<() => void>();
export function showToast(text: string) {
  const id = Date.now();
  toast = { text, id };
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    if (toast?.id === id) {
      toast = null;
      toastListeners.forEach((l) => l());
    }
  }, 2200);
}
export function ToastHost() {
  const t = useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toast,
  );
  const insets = useSafeAreaInsets();
  if (!t) return null;
  return (
    <View pointerEvents="none" style={[s.toast, { bottom: insets.bottom + 96 }]}>
      <Icon name="check" size={18} color={C.accent} />
      <Txt v="bodyStrong">{t.text}</Txt>
    </View>
  );
}

export const s = StyleSheet.create({
  button: { height: 56, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  iconButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: C.surface },
  segment: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.surface, borderRadius: 16, padding: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 44 },
  toast: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.surface2, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, borderWidth: 1, borderColor: C.border,
  },
});
