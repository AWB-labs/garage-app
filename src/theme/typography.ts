import type { TextStyle } from 'react-native';

import { useLanguage } from '@/i18n';
import { fontsFor, typeFor, type TypeRole } from './tokens';

/**
 * The type scale for the language being rendered. AppText uses this; so does
 * anything that has to style a raw Text or TextInput, which cannot go through
 * AppText.
 */
export function useTypeScale(): Record<TypeRole, TextStyle> {
  return typeFor(useLanguage());
}

/**
 * Font families for the language being rendered, including a resolved `label`
 * family. `mono` and `monoMedium` are the same Chivo Mono in both languages:
 * they are for numerals, and Garage sets Western digits in Arabic too.
 */
export function useTypeFonts() {
  return fontsFor(useLanguage());
}
