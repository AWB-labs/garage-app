import { format as formatDate, formatDistanceToNowStrict } from 'date-fns';
import React from 'react';

import { useDateLocale, useLanguage, useT } from '@/i18n';
import { useSettingsStore } from '@/stores/settings';
import { formatDistance, formatMileage, formatMoney } from './format';
import { unitLabel } from './labels';
import type { DistanceUnit } from './types';

export interface Formatters {
  /** Kilometers in, the person's unit out: "48,250 km" / "48,250 كم". */
  mileage: (km: number) => string;
  /** Same, for a delta. Callers add the surrounding copy. */
  distance: (km: number) => string;
  money: (amount: number) => string;
  /** "14 Mar 2026" / "14 مارس 2026". */
  date: (value: string | Date) => string;
  /** Day and month only, for a timeline tick. */
  dayMonth: (value: string | Date) => string;
  monthYear: (value: string | Date) => string;
  /** "4 minutes ago" / "منذ 4 دقائق". */
  relative: (value: string | Date) => string;
  unit: DistanceUnit;
  unitLabel: string;
  currency: string;
}

const asDate = (value: string | Date): Date => (value instanceof Date ? value : new Date(value));

/**
 * Everything a screen needs to print a number or a date, bound once to the
 * language, the unit and the currency.
 *
 * Dates are always formatted from the parsed instant, never sliced out of the
 * stored ISO string. That rule predates the translation work and still holds:
 * see the Dates trap in AGENTS.md.
 */
export function useFormat(): Formatters {
  const t = useT();
  const language = useLanguage();
  const locale = useDateLocale();
  const unit = useSettingsStore((s) => s.unit);
  const currency = useSettingsStore((s) => s.currency);

  /**
   * Arabic spells the month out. date-fns abbreviates it by truncating and
   * marking the cut with a tatweel (أغسـ for أغسطس), which does not read as a
   * short month the way "Aug" does: it reads as a word that got cut off. The
   * full names are four to seven letters, near enough the same width as a
   * three-letter Latin abbreviation once set.
   */
  const month = language === 'ar' ? 'MMMM' : 'MMM';

  return React.useMemo(
    () => ({
      mileage: (km: number) => formatMileage(km, unit, t),
      distance: (km: number) => formatDistance(km, unit, t),
      money: (amount: number) => formatMoney(amount, currency, t, language),
      date: (value: string | Date) => formatDate(asDate(value), `d ${month} yyyy`, { locale }),
      dayMonth: (value: string | Date) => formatDate(asDate(value), `d ${month}`, { locale }),
      monthYear: (value: string | Date) => formatDate(asDate(value), 'MMMM yyyy', { locale }),
      relative: (value: string | Date) =>
        formatDistanceToNowStrict(asDate(value), { addSuffix: true, locale }),
      unit,
      unitLabel: unitLabel(t, unit),
      currency,
    }),
    [t, language, locale, month, unit, currency]
  );
}
