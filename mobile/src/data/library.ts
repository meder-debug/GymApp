import type { Lang } from '@/i18n';

import raw from './generated/library.json';

export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'forearms'
  | 'abs' | 'obliques' | 'lowerBack'
  | 'glutes' | 'quads' | 'hamstrings' | 'calves' | 'innerThigh' | 'outerThigh'
  | 'cardio';
export type EquipGroup = 'machine' | 'cable' | 'dumbbell' | 'barbell' | 'bodyweight' | 'other';
export type Kind = 'strength' | 'stretch' | 'cardio' | 'hold';
export type Tempo = 'push' | 'pull' | 'lift' | 'squeeze' | 'lower';
type L10n = { en: string; fr: string | null };
type L10nList = { en: string[]; fr: string[] };

export type Exercise = {
  id: string;
  n: L10n;
  t: Muscle;
  s: Muscle[];
  eq: string;
  g: EquipGroup;
  k: Kind;
  st: L10nList;
  /** `floor`: lying, sitting or kneeling on the floor (needs a mat). `jump`: jumps, hops, sprints. */
  tags?: ('stretching' | 'fullBody' | 'floor' | 'jump')[];
  tp?: Tempo;
  p?: number;
  mi?: L10nList;
  m?: string;
  /** The cable handle or bar it uses (ATTACHMENTS). */
  a?: string;
};

export type MachineRegion = 'upper' | 'lower' | 'core' | 'cable' | 'cardio' | 'free';
export type Machine = {
  id: string;
  region: MachineRegion;
  n: { en: string; fr: string };
  f: { en: string; fr: string };
  photo: string;
  ids: string[];
  free?: boolean;
};

/** A cable handle or bar: rope, V-handle, long bar... */
export type Attachment = {
  id: string;
  n: { en: string; fr: string };
  /** What it looks like. */
  look: { en: string; fr: string };
  /** What it is for. */
  use: { en: string; fr: string };
};

const lib = raw as unknown as { exercises: Exercise[]; machines: Machine[]; attachments: Attachment[] };

export const EXERCISES: Exercise[] = lib.exercises;
export const MACHINES: Machine[] = lib.machines;
export const ATTACHMENTS: Attachment[] = lib.attachments;
/** The machines a gym may or may not have (Settings → "Machines in my gym"; free weights are always there). */
export const GYM_MACHINES: Machine[] = MACHINES.filter((m) => !m.free);
const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
const MACHINE_BY_ID = new Map(MACHINES.map((m) => [m.id, m]));
const ATTACHMENT_BY_ID = new Map(ATTACHMENTS.map((a) => [a.id, a]));

export function exercise(id: string): Exercise | undefined {
  return BY_ID.get(id);
}
export function machine(id: string | undefined): Machine | undefined {
  return id ? MACHINE_BY_ID.get(id) : undefined;
}
export function attachment(id: string | undefined): Attachment | undefined {
  return id ? ATTACHMENT_BY_ID.get(id) : undefined;
}
/** The handles and bars used on a machine, in the guide's order (the lat pulldown: long bar, V-handle...). */
export function machineAttachments(m: Machine): Attachment[] {
  const used = new Set(m.ids.map((i) => BY_ID.get(i)?.a).filter(Boolean));
  return ATTACHMENTS.filter((a) => used.has(a.id));
}
/** Exercises that use this handle or bar, the common ones first. */
export function attachmentExercises(a: Attachment, lang: Lang): Exercise[] {
  return EXERCISES.filter((e) => e.a === a.id).sort(byPopularity(lang));
}

export function exName(e: Exercise | undefined, lang: Lang): string {
  if (!e) return '';
  return (lang === 'fr' && e.n.fr) || e.n.en;
}
export function steps(e: Exercise, lang: Lang): string[] {
  return lang === 'fr' && e.st.fr.length ? e.st.fr : e.st.en;
}
export function mistakes(e: Exercise, lang: Lang): string[] {
  if (!e.mi) return [];
  return lang === 'fr' && e.mi.fr.length ? e.mi.fr : e.mi.en;
}

export const MUSCLE_LABEL: Record<Muscle | 'stretching' | 'fullBody', { en: string; fr: string }> = {
  chest: { en: 'Chest', fr: 'Pectoraux' },
  back: { en: 'Back', fr: 'Dos' },
  shoulders: { en: 'Shoulders', fr: 'Épaules' },
  biceps: { en: 'Biceps', fr: 'Biceps' },
  triceps: { en: 'Triceps', fr: 'Triceps' },
  forearms: { en: 'Forearms', fr: 'Avant-bras' },
  abs: { en: 'Abs', fr: 'Abdos' },
  obliques: { en: 'Obliques', fr: 'Obliques' },
  lowerBack: { en: 'Lower back', fr: 'Lombaires' },
  glutes: { en: 'Glutes', fr: 'Fessiers' },
  quads: { en: 'Quads', fr: 'Quadriceps' },
  hamstrings: { en: 'Hamstrings', fr: 'Ischios' },
  calves: { en: 'Calves', fr: 'Mollets' },
  innerThigh: { en: 'Inner thigh', fr: 'Adducteurs' },
  outerThigh: { en: 'Outer thigh', fr: 'Abducteurs' },
  cardio: { en: 'Cardio', fr: 'Cardio' },
  stretching: { en: 'Stretching', fr: 'Étirements' },
  fullBody: { en: 'Full body', fr: 'Corps entier' },
};
export function muscleLabel(m: keyof typeof MUSCLE_LABEL, lang: Lang) {
  return MUSCLE_LABEL[m][lang];
}

export type MuscleTile = Muscle | 'stretching' | 'fullBody';
export const MUSCLE_SECTIONS: { key: 'upper' | 'core' | 'lower' | 'more'; tiles: MuscleTile[] }[] = [
  { key: 'upper', tiles: ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms'] },
  { key: 'core', tiles: ['abs', 'obliques', 'lowerBack'] },
  { key: 'lower', tiles: ['glutes', 'quads', 'hamstrings', 'calves', 'innerThigh', 'outerThigh'] },
  { key: 'more', tiles: ['cardio', 'stretching', 'fullBody'] },
];

const EQUIP_LABEL: Record<string, { en: string; fr: string }> = {
  'leverage machine': { en: 'Machine', fr: 'Machine' },
  'sled machine': { en: 'Machine', fr: 'Machine' },
  'smith machine': { en: 'Smith machine', fr: 'Smith machine' },
  cable: { en: 'Cable', fr: 'Poulie' },
  dumbbell: { en: 'Dumbbells', fr: 'Haltères' },
  barbell: { en: 'Barbell', fr: 'Barre' },
  'olympic barbell': { en: 'Barbell', fr: 'Barre' },
  'ez barbell': { en: 'EZ bar', fr: 'Barre EZ' },
  'trap bar': { en: 'Trap bar', fr: 'Barre hexagonale' },
  'body weight': { en: 'Bodyweight', fr: 'Poids du corps' },
  weighted: { en: 'Bodyweight + weight', fr: 'Poids du corps lesté' },
  assisted: { en: 'With support', fr: 'Avec appui' },
  band: { en: 'Band', fr: 'Élastique' },
  'resistance band': { en: 'Band', fr: 'Élastique' },
  kettlebell: { en: 'Kettlebell', fr: 'Kettlebell' },
  'stability ball': { en: 'Exercise ball', fr: 'Swiss ball' },
  'medicine ball': { en: 'Medicine ball', fr: 'Médecine-ball' },
  'bosu ball': { en: 'Bosu', fr: 'Bosu' },
  rope: { en: 'Rope', fr: 'Corde' },
  roller: { en: 'Foam roller', fr: 'Rouleau' },
  'wheel roller': { en: 'Ab wheel', fr: 'Roue abdominale' },
  'stationary bike': { en: 'Exercise bike', fr: 'Vélo' },
  'elliptical machine': { en: 'Elliptical', fr: 'Elliptique' },
  'stepmill machine': { en: 'Stair climber', fr: "Simulateur d'escalier" },
  'skierg machine': { en: 'Ski erg', fr: 'Ski erg' },
  'upper body ergometer': { en: 'Arm bike', fr: 'Ergomètre à bras' },
  hammer: { en: 'Sledgehammer', fr: 'Masse' },
  tire: { en: 'Tyre', fr: 'Pneu' },
};
export function equipLabel(eq: string, lang: Lang) {
  return EQUIP_LABEL[eq]?.[lang] ?? eq;
}

export const EQUIP_GROUPS: EquipGroup[] = ['machine', 'cable', 'dumbbell', 'barbell', 'bodyweight', 'other'];
export const GROUP_LABEL: Record<EquipGroup | 'all', { en: string; fr: string }> = {
  all: { en: 'All', fr: 'Tout' },
  machine: { en: 'Machine', fr: 'Machine' },
  cable: { en: 'Cable', fr: 'Poulie' },
  dumbbell: { en: 'Dumbbell', fr: 'Haltères' },
  barbell: { en: 'Barbell', fr: 'Barre' },
  bodyweight: { en: 'Bodyweight', fr: 'Poids du corps' },
  other: { en: 'Other', fr: 'Autre' },
};

/** "Machine · chest, triceps" */
export function subtitle(e: Exercise, lang: Lang, max = 2) {
  const muscles = [e.t, ...e.s].slice(0, max).map((m) => MUSCLE_LABEL[m][lang].toLowerCase());
  return `${equipLabel(e.eq, lang)} · ${muscles.join(', ')}`;
}

const GROUP_RANK: Record<EquipGroup, number> = { machine: 0, cable: 1, dumbbell: 2, barbell: 3, bodyweight: 4, other: 5 };
/** Common exercises first, then the easiest equipment for a beginner, then by name. */
export function byPopularity(lang: Lang) {
  return (a: Exercise, b: Exercise) =>
    (a.p ?? 999) - (b.p ?? 999) ||
    GROUP_RANK[a.g] - GROUP_RANK[b.g] ||
    exName(a, lang).localeCompare(exName(b, lang), lang);
}

export function inTile(e: Exercise, tile: MuscleTile, main: boolean): boolean {
  if (tile === 'stretching') return main && e.k === 'stretch';
  if (tile === 'fullBody') return main && !!e.tags?.includes('fullBody');
  if (e.k === 'stretch') return false;
  return main ? e.t === tile : e.t !== tile && e.s.includes(tile as Muscle);
}

function fold(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
const SEARCH_INDEX = new Map(
  EXERCISES.map((e) => [e.id, fold(`${e.n.en} ${e.n.fr ?? ''} ${e.eq} ${MUSCLE_LABEL[e.t].en} ${MUSCLE_LABEL[e.t].fr}`)]),
);
export function search(query: string, lang: Lang) {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return { exercises: [] as Exercise[], machines: [] as Machine[] };
  const exercises = EXERCISES.filter((e) => {
    const hay = SEARCH_INDEX.get(e.id)!;
    return words.every((w) => hay.includes(w));
  }).sort(byPopularity(lang));
  const machines = MACHINES.filter((m) => {
    const hay = fold(`${m.n.en} ${m.n.fr}`);
    return words.every((w) => hay.includes(w));
  });
  return { exercises, machines };
}

/** "Back · biceps": the two muscles a machine works most, for its card. */
export function machineMuscles(m: Machine, lang: Lang) {
  const count = new Map<Muscle, number>();
  for (const id of m.ids) {
    const e = BY_ID.get(id);
    if (e && e.k === 'strength') count.set(e.t, (count.get(e.t) ?? 0) + 1);
  }
  const top = [...count.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([mu]) => mu);
  if (top.length < 2) {
    // One main muscle (most machines): name it and what the signature exercise also works.
    const photo = BY_ID.get(m.photo);
    if (!photo || photo.k === 'cardio') return MUSCLE_LABEL.cardio[lang];
    top.splice(0, 2, photo.t, ...photo.s.slice(0, 1));
  }
  return top.map((mu, i) => (i === 0 ? MUSCLE_LABEL[mu][lang] : MUSCLE_LABEL[mu][lang].toLowerCase())).join(' · ');
}
