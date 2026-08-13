import type { ArPlural, EnPlural } from './plural';

/**
 * One namespace of copy, in both languages.
 *
 * Keys are flat and dotted ('settings.title'), not nested. Flat keys make the
 * key union a plain `keyof`, make a call site greppable straight to its
 * definition, and remove the question of whether `{ one, other }` is a plural
 * or two more keys. The prefix is the grouping.
 *
 * `const E` captures the English strings as literal types, which is what lets
 * `t()` know that 'garage.carCount' takes a `count` and nothing else.
 */
export type EnValue = string | EnPlural;

export type ArCounterpart<V> = V extends string ? string : ArPlural;

export interface Bundle<E extends Record<string, EnValue>> {
  en: E;
  ar: { [K in keyof E]: ArCounterpart<E[K]> };
}

/**
 * Declares a namespace. The Arabic side is typed off the English side, so a
 * missing key, a spelling drift, or a plural translated as a single string is
 * a compile error. That is the whole point: "fully translated" has to be
 * something `tsc` can check, not something somebody remembers to check.
 */
export function defineStrings<const E extends Record<string, EnValue>>(
  bundle: Bundle<E>
): Bundle<E> {
  return bundle;
}
