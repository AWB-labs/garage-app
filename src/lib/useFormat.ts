import { format as formatDate, formatDistanceToNowStrict } from 'date-fns';
import React from 'react';

import { useDateLocale, useLanguage, useT } from '@/i18n';
import { useSettingsStore } from '@/stores/settings';
import { displayToKm, formatDecimal, formatDistance, formatMileage, formatMoney, kmToDisplay } from './format';
import { unitLabel } from './labels';
import type { DistanceUnit } from './types';

export interface Formatters {
  /** Kilometers in, the person's unit out: "48,250 km" / "48,250 كم". */
  mileage: (km: number) => string;
  /** Same, for a delta. Callers add the surrounding copy. */
  distance: (km: number) => string;
  money: (amount: number) => string;
  /** To the second decimal: a pump price, "EGP 24.50". */
  price: (amount: number) => string;
  /** Cost per kilometer in, cost per the person's unit out: "EGP 2.30". */
  costPerDistance: (perKm: number) => string;
  /** "44.9 L". */
  liters: (liters: number) => string;
  /** Kilometers per liter in, the bare figure in the person's unit out: "10.2". */
  economyValue: (kmPerLiter: number) => string;
  /** The same with its unit: "10.2 km/L", "6.3 mi/L". */
  economy: (kmPerLiter: number) => string;
  /** Liters per 100 km in, the bare figure out, per 100 of the person's unit. */
  per100Value: (litersPer100Km: number) => string;
  /** The same with its unit: "9.8 L/100 km". */
  per100: (litersPer100Km: number) => string;
  /** "14 Mar 2026" / "14 مارس 2026". */
  date: (value: string | Date) => string;
  /** Day and month only, for a timeline tick. */
  dayMonth: (value: string | Date) => string;
  monthYear: (value: string | Date) => string;
  /** The month alone, for a chart column: "Dec" / "ديسمبر". */
  month: (value: string | Date) => string;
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

  return React.useMemo(() => {
    const unitName = unitLabel(t, unit);
    // Anything "per kilometer" grows by the same factor a distance shrinks by.
    const perUnit = (perKm: number) => perKm * displayToKm(1, unit);
    const economyValue = (kmPerLiter: number) => formatDecimal(kmToDisplay(kmPerLiter, unit), 1);
    const per100Value = (litersPer100Km: number) => formatDecimal(perUnit(litersPer100Km), 1);
    return {
      mileage: (km: number) => formatMileage(km, unit, t),
      distance: (km: number) => formatDistance(km, unit, t),
      money: (amount: number) => formatMoney(amount, currency, t, language),
      price: (amount: number) => formatMoney(amount, currency, t, language, 2),
      costPerDistance: (perKm: number) => formatMoney(perUnit(perKm), currency, t, language, 2),
      liters: (liters: number) => t('fuel.unit.liters', { value: formatDecimal(liters, 1) }),
      economyValue,
      economy: (kmPerLiter: number) =>
        t('fuel.unit.economy', { value: economyValue(kmPerLiter), unit: unitName }),
      per100Value,
      per100: (litersPer100Km: number) =>
        t('fuel.unit.per100', { value: per100Value(litersPer100Km), unit: unitName }),
      date: (value: string | Date) => formatDate(asDate(value), `d ${month} yyyy`, { locale }),
      dayMonth: (value: string | Date) => formatDate(asDate(value), `d ${month}`, { locale }),
      monthYear: (value: string | Date) => formatDate(asDate(value), 'MMMM yyyy', { locale }),
      month: (value: string | Date) => formatDate(asDate(value), month, { locale }),
      relative: (value: string | Date) =>
        formatDistanceToNowStrict(asDate(value), { addSuffix: true, locale }),
      unit,
      unitLabel: unitName,
      currency,
    };
  }, [t, language, locale, month, unit, currency]);
}
