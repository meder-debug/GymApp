import Constants from 'expo-constants';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Header, Press, Screen, showToast, Txt } from '@/components/ui';
import { setSetting, useQuery, useSetting } from '@/db/db';
import { exportBackup, pickBackup, resetAll, restoreBackup } from '@/db/backup';
import { getProfile, updateProfile } from '@/db/workouts';
import { GYM_MACHINES } from '@/data/library';
import type { Avoid } from '@/plan/plan';
import { useT, type LangSetting } from '@/i18n';
import { hush } from '@/lib/coach';
import { C, F } from '@/theme';

export default function Settings() {
  const t = useT();
  const lang = useSetting<LangSetting>('lang', 'auto');
  const voice = useSetting('voice', true);
  const beeps = useSetting('beeps', true);
  const warmup = useSetting<boolean | null>('warmup', null) === true;
  const cooldown = useSetting<boolean | null>('cooldown', null) === true;
  const profile = useQuery(() => getProfile());
  const avoid = profile?.avoid ?? [];
  const missing = profile?.missing ?? [];
  const toggleAvoid = (a: Avoid, on: boolean) =>
    updateProfile({ avoid: on ? [...avoid.filter((x) => x !== a), a] : avoid.filter((x) => x !== a) });

  const restore = async () => {
    const r = await pickBackup();
    if (r.result === 'cancelled') return;
    if (r.result === 'invalid' || !r.data) {
      Alert.alert(t.settings.invalid);
      return;
    }
    const data = r.data;
    Alert.alert(t.settings.restoreTitle, t.settings.restoreText(r.workouts ?? 0), [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.settings.restore,
        style: 'destructive',
        onPress: () => {
          restoreBackup(data);
          showToast(t.settings.restored);
        },
      },
    ]);
  };

  const reset = () =>
    Alert.alert(t.settings.resetTitle, t.settings.resetText, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => {
          resetAll();
          router.dismissAll();
          router.replace('/setup');
        },
      },
    ]);

  return (
    <Screen>
      <Header onBack={() => router.back()} backLabel={t.common.back} />
      <Txt v="h1" style={{ marginTop: 12 }} accessibilityRole="header">
        {t.settings.title}
      </Txt>

      <Section title={t.settings.language}>
        {(['auto', 'en', 'fr'] as const).map((l) => (
          <Row
            key={l}
            icon={l === 'auto' ? 'globe' : undefined}
            title={l === 'auto' ? t.settings.auto : l === 'en' ? 'English' : 'Français'}
            onPress={() => setSetting('lang', l)}
            right={lang === l ? <Icon name="check" size={20} color={C.accent} strokeWidth={3} /> : null}
            role="radio"
            selected={lang === l}
          />
        ))}
      </Section>

      <Section title={t.settings.coach}>
        <Row
          icon="speaker"
          title={t.settings.voice}
          sub={t.settings.voiceSub}
          onPress={() => {
            if (voice) hush();
            setSetting('voice', !voice);
          }}
          right={<Switch value={voice} onValueChange={(v) => setSetting('voice', v)} trackColor={{ true: C.accent, false: C.raised }} thumbColor={C.text} />}
          role="switch"
          selected={voice}
        />
        <Row
          icon="clock"
          title={t.settings.beeps}
          sub={t.settings.beepsSub}
          onPress={() => setSetting('beeps', !beeps)}
          right={<Switch value={beeps} onValueChange={(v) => setSetting('beeps', v)} trackColor={{ true: C.accent, false: C.raised }} thumbColor={C.text} />}
          role="switch"
          selected={beeps}
        />
        <Row
          icon="play"
          title={t.routine.warmup}
          sub={t.routine.settingsWarmSub}
          onPress={() => setSetting('warmup', !warmup)}
          right={<Switch value={warmup} onValueChange={(v) => setSetting('warmup', v)} trackColor={{ true: C.accent, false: C.raised }} thumbColor={C.text} />}
          role="switch"
          selected={warmup}
        />
        <Row
          icon="check"
          title={t.routine.cooldown}
          sub={t.routine.settingsCoolSub}
          onPress={() => setSetting('cooldown', !cooldown)}
          right={<Switch value={cooldown} onValueChange={(v) => setSetting('cooldown', v)} trackColor={{ true: C.accent, false: C.raised }} thumbColor={C.text} />}
          role="switch"
          selected={cooldown}
        />
      </Section>

      <Section title={t.settings.plan}>
        <Row icon="plan" title={t.settings.change} onPress={() => router.push({ pathname: '/setup', params: { edit: '1' } })} right={<Icon name="chevron" size={18} color={C.faint} />} />
      </Section>

      {profile ? (
        <Section title={t.settings.gym}>
          {profile.equipment === 'gym' ? (
            <Row
              icon="grid"
              title={t.settings.machines}
              sub={t.settings.machinesSub(GYM_MACHINES.length - missing.length, GYM_MACHINES.length)}
              onPress={() => router.push('/gym')}
              right={<Icon name="chevron" size={18} color={C.faint} />}
            />
          ) : null}
          <Row
            icon="mat"
            title={t.settings.noFloor}
            sub={t.settings.noFloorSub}
            onPress={() => toggleAvoid('floor', !avoid.includes('floor'))}
            right={<Switch value={avoid.includes('floor')} onValueChange={(v) => toggleAvoid('floor', v)} trackColor={{ true: C.accent, false: C.raised }} thumbColor={C.text} />}
            role="switch"
            selected={avoid.includes('floor')}
          />
          <Row
            icon="jump"
            title={t.settings.noJump}
            sub={t.settings.noJumpSub}
            onPress={() => toggleAvoid('jump', !avoid.includes('jump'))}
            right={<Switch value={avoid.includes('jump')} onValueChange={(v) => toggleAvoid('jump', v)} trackColor={{ true: C.accent, false: C.raised }} thumbColor={C.text} />}
            role="switch"
            selected={avoid.includes('jump')}
          />
        </Section>
      ) : null}

      <Section title={t.settings.data}>
        <Row icon="download" title={t.settings.export} sub={t.settings.exportSub} onPress={() => exportBackup(t.settings.shareTitle).catch(() => {})} />
        <Row icon="upload" title={t.settings.import} sub={t.settings.importSub} onPress={restore} />
        <Row icon="trash" title={t.settings.reset} onPress={reset} danger />
      </Section>

      <Section title={t.settings.about}>
        <View style={{ padding: 14, gap: 6 }}>
          <Txt v="bodyStrong">{t.settings.version(Constants.expoConfig?.version ?? '')}</Txt>
          <Txt v="small">{t.settings.credits}</Txt>
        </View>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 22 }}>
      <Txt v="label" style={{ marginBottom: 8 }}>
        {title}
      </Txt>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

function Row({
  icon,
  title,
  sub,
  onPress,
  right,
  danger,
  role = 'button',
  selected,
}: {
  icon?: IconName;
  title: string;
  sub?: string;
  onPress: () => void;
  right?: ReactNode;
  danger?: boolean;
  role?: 'button' | 'radio' | 'switch';
  selected?: boolean;
}) {
  return (
    <Press
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { selected } : role === 'switch' ? { checked: selected } : undefined}
      onPress={onPress}
      style={styles.row}>
      {icon ? <Icon name={icon} size={20} color={danger ? C.danger : C.muted} /> : <View style={{ width: 20 }} />}
      <View style={{ flex: 1 }}>
        <Txt style={{ fontFamily: F.semibold, fontSize: 15, lineHeight: 20 }} color={danger ? C.danger : C.text}>
          {title}
        </Txt>
        {sub ? <Txt v="small">{sub}</Txt> : null}
      </View>
      {right}
    </Press>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: C.surface, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
});
