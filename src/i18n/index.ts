import { arEG, enUS } from 'date-fns/locale';
import React from 'react';

import { useSettingsStore } from '@/stores/settings';
import { resolveLanguage, type Language } from './language';
import { selectPlural, type PluralForms } from './plural';
import { ar, en } from './strings';

export * from './language';
export * from './plural';

export type Dictionary = typeof en;
export type StringKey = keyof Dictionary;

/** A plural entry's `other` form carries the full set of placeholders. */
type OtherForm<V> = V extends string
  ? V
  : V extends { other: infer O }
    ? O extends string
      ? O
      : never
    : never;

type PlaceholdersIn<S extends string> = S extends `${string}{${infer P}}${infer Rest}`
  ? P | PlaceholdersIn<Rest>
  : never;

type ParamNames<K extends StringKey> = Dictionary[K] extends string
  ? PlaceholdersIn<OtherForm<Dictionary[K]>>
  : PlaceholdersIn<OtherForm<Dictionary[K]>> | 'count';

export type TParams<K extends StringKey> = Record<ParamNames<K>, string | number>;

/**
 * `t('garage.carCount', { count: 3 })`.
 *
 * The parameter list is derived from the English string, so a placeholder the
 * call site forgot to pass, or passes under the wrong name, does not compile.
 * Keys with no placeholders take no second argument at all.
 */
export type TFunction = <K extends StringKey>(
  key: K,
  ...rest: [ParamNames<K>] extends [never] ? [] : [params: TParams<K>]
) => string;

const TABLES: Record<Language, Record<string, string | PluralForms>> = {
  en,
  ar,
};

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  // An unknown placeholder is left standing rather than replaced with
  // "undefined": a visible {name} in a screenshot gets reported, a silent
  // "undefined" reads like a real word.
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === undefined ? whole : String(value);
  });
}

/** The engine. Everything else here is a binding onto it. */
export function translate(
  language: Language,
  key: string,
  params?: Record<string, string | number>
): string {
  const value = TABLES[language][key] ?? TABLES.en[key];
  if (value === undefined) {
    if (__DEV__) console.warn(`[i18n] missing key: ${key}`);
    return key;
  }
  const template =
    typeof value === 'string' ? value : selectPlural(value, language, Number(params?.count ?? 0));
  return interpolate(template, params);
}

/** The language actually being rendered, with 'system' already resolved. */
export function currentLanguage(): Language {
  return resolveLanguage(useSettingsStore.getState().language);
}

/**
 * For code that runs outside a component: Alert bodies, store actions, the
 * sync engine's status lines, the PDF builder. Reads the language at call
 * time, which is what you want for a string that is about to be shown once.
 */
export const t: TFunction = ((key: string, params?: Record<string, string | number>) =>
  translate(currentLanguage(), key, params)) as TFunction;

export function useLanguage(): Language {
  const preference = useSettingsStore((s) => s.language);
  return resolveLanguage(preference);
}

/** The component-facing `t`. Re-renders the subtree when the language changes. */
export function useT(): TFunction {
  const language = useLanguage();
  return React.useMemo(
    () =>
      ((key: string, params?: Record<string, string | number>) =>
        translate(language, key, params)) as TFunction,
    [language]
  );
}

/**
 * date-fns locale for the active language. ar-EG rather than ar: Egyptian month
 * names (يناير) rather than Levantine (كانون الثاني), and Latin digits, which is
 * what the numeral rule in DESIGN.md asks for.
 */
export function dateLocale(language: Language) {
  return language === 'ar' ? arEG : enUS;
}

export function useDateLocale() {
  return dateLocale(useLanguage());
}
