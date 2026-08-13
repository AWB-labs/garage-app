import type { Language } from './language';

/**
 * CLDR cardinal plural categories.
 *
 * English uses two of these. Arabic uses all six, and the difference is not
 * cosmetic: "2 cars" is a dual form with its own word ending, 3 to 10 take one
 * ending, 11 to 99 take another, and zero has a phrasing of its own. Writing
 * Arabic with an English one/other pair produces text that is wrong roughly
 * half the time it renders, so the dictionary requires all six and this picks
 * between them.
 *
 * Rules are the CLDR ones, transcribed rather than pulled from Intl.PluralRules,
 * which Hermes does not ship on every platform.
 */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export interface EnPlural {
  one: string;
  other: string;
}

export interface ArPlural {
  zero: string;
  one: string;
  two: string;
  few: string;
  many: string;
  other: string;
}

export type PluralForms = EnPlural | ArPlural;

export function pluralCategory(language: Language, count: number): PluralCategory {
  const n = Math.abs(count);
  if (language === 'ar') {
    if (n === 0) return 'zero';
    if (n === 1) return 'one';
    if (n === 2) return 'two';
    const mod100 = n % 100;
    if (mod100 >= 3 && mod100 <= 10) return 'few';
    if (mod100 >= 11 && mod100 <= 99) return 'many';
    return 'other';
  }
  return n === 1 ? 'one' : 'other';
}

/** Picks a form, falling back down the chain rather than rendering undefined. */
export function selectPlural(forms: PluralForms, language: Language, count: number): string {
  const bag = forms as Partial<ArPlural>;
  const category = pluralCategory(language, count);
  return bag[category] ?? bag.other ?? bag.one ?? '';
}
