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

/** A measured figure with a fixed number of places: "9.8", "24.50". */
export function formatDecimal(n: number, places: number): string {
  const [whole, fraction] = n.toFixed(places).split('.');
  return fraction ? `${groupDigits(Number(whole))}.${fraction}` : groupDigits(Number(whole));
}

/**
 * Reads a number somebody typed on a phone set to any region.
 *
 * The decimal pad shows the REGION's separator, not the interface's: on an
 * Egyptian phone that key can be "," or "\u066B", and the digits themselves can
 * be Arabic-Indic. Stripping everything outside [0-9.] turns 24,50 into 2450,
 * which is a price a hundred times too high that still looks like a number.
 *
 * A comma is a decimal point unless exactly three digits follow it, which is
 * how a pasted "1,100" stays eleven hundred. Null when there is no number.
 */
export function parseDecimal(text: string): number | null {
  const western = text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, '.')
    .replace(/[\u066C\s]/g, '')
    .replace(/\u060C/g, ',')
    .replace(/,(?=\d{3}(\D|$))/g, '')
    .replace(/,/g, '.');
  if (!/^\d*\.?\d*$/.test(western) || !/\d/.test(western)) return null;
  return Number(western);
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
  language: Language,
  /** Only for a price or a rate, where the piastres are the information. */
  places = 0
): string {
  const digits = formatDecimal(amount, places);
  const stamp = currencyLabel(t, currency);
  return language === 'ar' ? `${digits} ${stamp}` : `${stamp} ${digits}`;
}
