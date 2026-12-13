import { getLocales } from 'expo-localization';

import { useSetting } from '@/db/db';

import { en, fr, type Strings } from './strings';

export type Lang = 'en' | 'fr';
export type LangSetting = 'auto' | Lang;

export function deviceLang(): Lang {
  return getLocales()[0]?.languageCode === 'fr' ? 'fr' : 'en';
}

export function resolveLang(setting: LangSetting): Lang {
  return setting === 'auto' ? deviceLang() : setting;
}

/** The current language, from Settings (default: the phone's language). */
export function useLang(): Lang {
  return resolveLang(useSetting<LangSetting>('lang', 'auto'));
}

export function stringsFor(lang: Lang): Strings {
  return lang === 'fr' ? fr : en;
}

export function useT(): Strings {
  return stringsFor(useLang());
}

/** 47.5 -> "47.5" (en) or "47,5" (fr). */
export function fmtKg(kg: number, lang: Lang) {
  const s = Number.isInteger(kg) ? `${kg}` : `${Math.round(kg * 100) / 100}`;
  return lang === 'fr' ? s.replace('.', ',') : s;
}
