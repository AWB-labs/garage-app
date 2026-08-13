import { I18nManager } from 'react-native';

/**
 * The languages Garage speaks. Adding one means adding its column to every
 * namespace in src/i18n/strings, which the compiler enforces: a missing key is
 * a type error, not a string that quietly renders in English.
 */
export type Language = 'en' | 'ar';

export const LANGUAGES: Language[] = ['en', 'ar'];

/** What Settings offers. 'system' follows the phone and keeps following it. */
export type LanguagePreference = 'system' | Language;

/** Arabic is the only right-to-left language here. Kept as a predicate so the
 *  next RTL language is one line rather than a search for `=== 'ar'`. */
export const isRTLLanguage = (language: Language): boolean => language === 'ar';

/**
 * The phone's language, as a language Garage has.
 *
 * `I18nManager` already carries the locale identifier as a constant, read once
 * at startup, so this costs nothing and needs no native module: expo-localization
 * would be a new dependency for a string we are already holding. Intl is the
 * fallback because the constant is optional in the TurboModule spec.
 */
export function deviceLanguage(): Language {
  const tags = [
    I18nManager.getConstants().localeIdentifier,
    safeIntlLocale(),
  ];
  for (const tag of tags) {
    if (!tag) continue;
    // 'ar_EG', 'ar-EG', 'ar' all start the same way; 'arn' (Mapudungun) does not.
    const primary = tag.replace('_', '-').split('-')[0]?.toLowerCase();
    if (primary === 'ar') return 'ar';
    if (primary === 'en') return 'en';
  }
  return 'en';
}

function safeIntlLocale(): string | undefined {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return undefined;
  }
}

/** Turns the stored preference into the language actually being rendered. */
export function resolveLanguage(preference: LanguagePreference): Language {
  return preference === 'system' ? deviceLanguage() : preference;
}
