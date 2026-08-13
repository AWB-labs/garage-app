import type { Language, TFunction } from '@/i18n';
import { unitLabel } from './labels';
import type { DistanceUnit } from './types';

const KM_PER_MILE = 1.609344;

export function kmToDisplay(km: number, unit: DistanceUnit): number {
  return unit === 'km' ? km : km / KM_PER_MILE;
}

export function displayToKm(value: number, unit: DistanceUnit): number {
  return unit === 'km' ? value : value * KM_PER_MILE;
}

/**
 * Always 'en-US', in both languages.
 *
 * Garage sets Western digits in Arabic too (DESIGN.md section 8), and an Arabic
 * locale here would return Arabic-Indic ones: 'ar-EG' defaults to the arab
 * numbering system, which would put ٤٨٬٢٥٠ into an odometer built from 0-9
 * digit strips and set in a face with no Arabic-Indic glyphs.
 */
function groupDigits(n: number): string {
  try {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);
  } catch {
    return Math.round(n)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
}

/** "48,250 km" or "48,250 كم". Input is always kilometers. */
export function formatMileage(km: number, unit: DistanceUnit, t: TFunction): string {
  return `${groupDigits(Math.round(kmToDisplay(km, unit)))} ${unitLabel(t, unit)}`;
}

/** Distance delta without unit conversion noise. Callers add the surrounding copy. */
export function formatDistance(km: number, unit: DistanceUnit, t: TFunction): string {
  return formatMileage(km, unit, t);
}

const CURRENCY_KEYS = {
  EGP: 'domain.currency.EGP',
  USD: 'domain.currency.USD',
  EUR: 'domain.currency.EUR',
  GBP: 'domain.currency.GBP',
  SAR: 'domain.currency.SAR',
  AED: 'domain.currency.AED',
} as const;

/** The stamp for a currency, falling back to the raw code for anything unlisted. */
export function currencyLabel(t: TFunction, currency: string): string {
  const key = CURRENCY_KEYS[currency as keyof typeof CURRENCY_KEYS];
  return key ? t(key) : currency;
}

/**
 * "EGP 1,450" in English, "1,450 ج.م" in Arabic. Whole units, no decimals:
 * garage spend is not accounting.
 *
 * The two orders are both written logically, not visually. Arabic puts the
 * amount first in the string and the bidi algorithm lays it out on the right,
 * which is where a handwritten amount goes.
 */
export function formatMoney(
  amount: number,
  currency: string,
  t: TFunction,
  language: Language
): string {
  const digits = groupDigits(amount);
  const stamp = currencyLabel(t, currency);
  return language === 'ar' ? `${digits} ${stamp}` : `${stamp} ${digits}`;
}
