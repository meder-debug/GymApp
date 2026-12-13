import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button, Chip, IconButton, Press, Txt } from '@/components/ui';
import { setSetting, useSetting } from '@/db/db';
import { getProfile, routinePrefs, saveProfile, setRoutinePrefs } from '@/db/workouts';
import { useLang, useT, type LangSetting } from '@/i18n';
import type { Avoid, Equipment, Goal, Level, Limit, Profile, Sex } from '@/plan/plan';
import { C, F, GUTTER } from '@/theme';

const GOALS: Goal[] = ['fat', 'muscle', 'both', 'strength', 'general'];
const LEVELS: Level[] = ['new', 'some', 'exp'];
const EQUIPMENT: Equipment[] = ['gym', 'dumbbells', 'bodyweight'];
const LIMITS: Limit[] = ['knees', 'lowerBack', 'shoulders', 'wrists'];
const AVOIDS: Avoid[] = ['floor', 'jump'];
const STEPS = 5;

export default function Setup() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = getProfile();
  const [step, setStep] = useState(existing || edit ? 1 : 0);
  const [sex, setSex] = useState<Sex | null>(existing?.sex ?? null);
  const [age, setAge] = useState(existing ? `${existing.age}` : '');
  const [height, setHeight] = useState(existing ? `${existing.heightCm}` : '');
  const [weight, setWeight] = useState(existing ? `${existing.weightKg}`.replace('.', ',') : '');
  const [goal, setGoal] = useState<Goal>(existing?.goal ?? 'both');
  const [days, setDays] = useState(existing?.days ?? 3);
  const [level, setLevel] = useState<Level>(existing?.level ?? 'new');
  const [equipment, setEquipment] = useState<Equipment>(existing?.equipment ?? 'gym');
  const [limits, setLimits] = useState<Limit[]>(existing?.limits ?? []);
  const [avoid, setAvoid] = useState<Avoid[]>(existing?.avoid ?? []);
  const [prefs] = useState(routinePrefs);
  const [warmup, setWarmup] = useState(prefs.warmup ?? true);
  const [cooldown, setCooldown] = useState(prefs.cooldown ?? true);

  const num = (s: string) => Number(s.replace(',', '.'));
  const aboutOk = !!sex && num(age) >= 14 && num(age) <= 90 && num(height) >= 120 && num(height) <= 230 && num(weight) >= 35 && num(weight) <= 250;
  const aboutTyped = age !== '' && height !== '' && weight !== '';

  const finish = () => {
    const p: Profile = {
      sex: sex!,
      age: Math.round(num(age)),
      heightCm: Math.round(num(height)),
      weightKg: Math.round(num(weight) * 10) / 10,
      goal,
      days,
      level,
      equipment,
      limits,
      avoid,
      missing: existing?.missing ?? [],
    };
    saveProfile(p);
    setRoutinePrefs(warmup, cooldown);
    if (existing) router.back();
    else router.replace('/plan');
  };

  if (step === 0) return <Welcome onStart={() => setStep(1)} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior="height">
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: GUTTER, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          {step > 1 || existing ? (
            <IconButton name="back" label={t.common.back} onPress={() => (step > 1 ? setStep(step - 1) : router.back())} />
          ) : (
            <View style={{ width: 44 }} />
          )}
          <View style={styles.bars}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={[styles.bar, { backgroundColor: i < step ? C.accent : C.raised }]} />
            ))}
          </View>
          <Txt v="small">{t.setup.stepOf(step, STEPS)}</Txt>
        </View>

        {step === 1 ? (
          <>
            <Title title={t.setup.about.title} sub={t.setup.about.sub} />
            <Label>{t.setup.about.sex}</Label>
            <View style={styles.row2}>
              <Choice label={t.setup.about.man} on={sex === 'm'} onPress={() => setSex('m')} />
              <Choice label={t.setup.about.woman} on={sex === 'f'} onPress={() => setSex('f')} />
            </View>
            <View style={[styles.row2, { marginTop: 18 }]}>
              <Field label={t.setup.about.age} unit={t.setup.about.years} value={age} onChange={setAge} />
              <Field label={t.setup.about.height} unit={t.setup.about.cm} value={height} onChange={setHeight} />
            </View>
            <View style={[styles.row2, { marginTop: 12 }]}>
              <Field label={t.setup.about.weight} unit={t.common.kg} value={weight} onChange={setWeight} decimal />
              <View style={{ flex: 1 }} />
            </View>
            {aboutTyped && !aboutOk && sex ? (
              <Txt v="small" color={C.warn} style={{ marginTop: 12 }}>
                {t.setup.about.check}
              </Txt>
            ) : null}
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Title title={t.setup.goal.title} sub={t.setup.goal.sub} />
            <Label>{t.setup.goal.label}</Label>
            <View style={{ gap: 8 }}>
              {GOALS.map((g) => (
                <Option key={g} label={t.setup.goal.goals[g].label} hint={t.setup.goal.goals[g].hint} on={goal === g} onPress={() => setGoal(g)} />
              ))}
            </View>
            <Label style={{ marginTop: 22 }}>{t.setup.goal.days}</Label>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[2, 3, 4, 5, 6].map((n) => (
                <Press
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={t.setup.goal.daysAria(n)}
                  accessibilityState={{ selected: days === n }}
                  onPress={() => setDays(n)}
                  style={[styles.day, { backgroundColor: days === n ? C.accent : C.surface }]}>
                  <Txt style={{ fontFamily: F.condBold, fontSize: 24 }} color={days === n ? C.onAccent : C.text}>
                    {n}
                  </Txt>
                </Press>
              ))}
            </View>
            <Txt v="small" style={{ marginTop: 8 }}>
              {t.setup.goal.splits[days]}
            </Txt>
            <Label style={{ marginTop: 22 }}>{t.setup.goal.level}</Label>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {LEVELS.map((l) => (
                <Choice key={l} label={t.setup.goal.levels[l].label} on={level === l} onPress={() => setLevel(l)} />
              ))}
            </View>
            <Txt v="small" style={{ marginTop: 8 }}>
              {t.setup.goal.levels[level].text}
            </Txt>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Title title={t.setup.equipment.title} sub={t.setup.equipment.sub} />
            <View style={{ gap: 8 }}>
              {EQUIPMENT.map((q) => (
                <Option key={q} label={t.setup.equipment.options[q].label} hint={t.setup.equipment.options[q].hint} on={equipment === q} onPress={() => setEquipment(q)} />
              ))}
            </View>
            <Label style={{ marginTop: 22 }}>{t.setup.equipment.leaveOut}</Label>
            <View style={{ gap: 8 }}>
              {AVOIDS.map((a) => (
                <Option
                  key={a}
                  check
                  label={t.setup.equipment.avoid[a].label}
                  hint={t.setup.equipment.avoid[a].hint}
                  on={avoid.includes(a)}
                  onPress={() => setAvoid((x) => (x.includes(a) ? x.filter((y) => y !== a) : [...x, a]))}
                />
              ))}
            </View>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <Title title={t.setup.limits.title} sub={t.setup.limits.sub} />
            <View style={{ gap: 8 }}>
              {LIMITS.map((l) => (
                <Option
                  key={l}
                  check
                  label={t.setup.limits.options[l]}
                  on={limits.includes(l)}
                  onPress={() => setLimits((x) => (x.includes(l) ? x.filter((y) => y !== l) : [...x, l]))}
                />
              ))}
              <Option check label={t.setup.limits.none} on={limits.length === 0} onPress={() => setLimits([])} />
            </View>
            <View style={styles.note}>
              <Icon name="info" size={18} color={C.accent} />
              <Txt v="small" color={C.soft} style={{ flex: 1 }}>
                {t.setup.limits.note}
              </Txt>
            </View>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <Title title={t.routine.setupTitle} sub={t.routine.setupSub} />
            <View style={{ gap: 8 }}>
              <Option check label={t.routine.warmOption.label} hint={t.routine.warmOption.hint} on={warmup} onPress={() => setWarmup(!warmup)} />
              <Option check label={t.routine.coolOption.label} hint={t.routine.coolOption.hint} on={cooldown} onPress={() => setCooldown(!cooldown)} />
            </View>
            <View style={styles.note}>
              <Icon name="info" size={18} color={C.accent} />
              <Txt v="small" color={C.soft} style={{ flex: 1 }}>
                {t.routine.setupNote}
              </Txt>
            </View>
          </>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 12 }}>
        <Button
          label={step < STEPS ? t.common.continue : existing ? t.setup.save : t.setup.build}
          disabled={step === 1 && !aboutOk}
          onPress={() => (step < STEPS ? setStep(step + 1) : finish())}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function Welcome({ onStart }: { onStart: () => void }) {
  const t = useT();
  const lang = useLang();
  const setting = useSetting<LangSetting>('lang', 'auto');
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 12, paddingHorizontal: GUTTER }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        {(['en', 'fr'] as const).map((l) => (
          <Chip key={l} label={l === 'en' ? 'English' : 'Français'} selected={(setting === 'auto' ? lang : setting) === l} onPress={() => setSetting('lang', l)} />
        ))}
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Txt style={{ fontFamily: F.condBold, fontSize: 88, lineHeight: 92 }} color={C.accent}>
          Élan
        </Txt>
        <Txt v="h2" style={{ marginTop: 8 }}>
          {t.welcome.tagline}
        </Txt>
        <View style={{ gap: 14, marginTop: 28 }}>
          {t.welcome.points.map((p) => (
            <View key={p} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={styles.dot}>
                <Icon name="check" size={16} color={C.onAccent} strokeWidth={3} />
              </View>
              <Txt v="body" style={{ flex: 1 }}>
                {p}
              </Txt>
            </View>
          ))}
        </View>
      </View>
      <Txt v="small" style={{ textAlign: 'center', marginBottom: 12 }}>
        {t.welcome.privacy}
      </Txt>
      <Button label={t.welcome.start} onPress={onStart} />
    </View>
  );
}

function Title({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={{ marginTop: 18, marginBottom: 18 }}>
      <Txt v="h1" accessibilityRole="header">
        {title}
      </Txt>
      <Txt v="body" color={C.muted} style={{ marginTop: 6 }}>
        {sub}
      </Txt>
    </View>
  );
}

function Label({ children, style }: { children: ReactNode; style?: object }) {
  return (
    <Txt v="label" style={[{ marginBottom: 8 }, style]}>
      {children}
    </Txt>
  );
}

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.choice, { backgroundColor: on ? C.accent : C.surface }]}>
      <Txt style={{ fontFamily: on ? F.bold : F.semibold, fontSize: 15 }} color={on ? C.onAccent : C.text}>
        {label}
      </Txt>
    </Press>
  );
}

function Option({ label, hint, on, onPress, check }: { label: string; hint?: string; on: boolean; onPress: () => void; check?: boolean }) {
  return (
    <Press
      accessibilityRole={check ? 'checkbox' : 'radio'}
      accessibilityState={check ? { checked: on } : { selected: on }}
      onPress={onPress}
      style={[styles.option, { borderColor: on ? C.accent : C.raised }]}>
      <View style={{ flex: 1 }}>
        <Txt v="bodyStrong" style={{ fontSize: 16 }}>
          {label}
        </Txt>
        {hint ? (
          <Txt v="small" style={{ marginTop: 2 }}>
            {hint}
          </Txt>
        ) : null}
      </View>
      <View style={[check ? styles.box : styles.radio, { borderColor: on ? C.accent : C.borderStrong, backgroundColor: on ? C.accent : 'transparent' }]}>
        {on ? <Icon name="check" size={14} color={C.onAccent} strokeWidth={3} /> : null}
      </View>
    </Press>
  );
}

function Field({ label, unit, value, onChange, decimal }: { label: string; unit: string; value: string; onChange: (v: string) => void; decimal?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Label>{label}</Label>
      <View style={styles.field}>
        <TextInput
          value={value}
          onChangeText={(v) => onChange(v.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, ''))}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          accessibilityLabel={`${label} (${unit})`}
          maxLength={5}
          style={styles.input}
          placeholderTextColor={C.faint}
        />
        <Txt v="small">{unit}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 44 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  row2: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: 1.5, backgroundColor: C.surface },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  day: { flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.raised },
  input: { flex: 1, minWidth: 0, color: C.text, fontFamily: F.condBold, fontSize: 24, padding: 0 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 18, padding: 14, borderRadius: 16, backgroundColor: C.surface },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
