import { differenceInCalendarDays, differenceInMonths, startOfDay } from 'date-fns';

export interface Owned {
  /** Whole local calendar days since the purchase date. 0 on the day itself. */
  days: number;
  /** Whole years, and the whole months left over after them. */
  years: number;
  months: number;
}

/**
 * How long a car has been theirs, counted by calendar rather than by hours: a
 * car bought yesterday evening has been owned for a day this morning. Null for
 * a date that has not happened yet, which only a hand-edited backup can hold.
 */
export function ownedFor(purchaseDate: string, now: Date = new Date()): Owned | null {
  const from = startOfDay(new Date(purchaseDate));
  const to = startOfDay(now);
  const days = differenceInCalendarDays(to, from);
  if (Number.isNaN(days) || days < 0) return null;
  const months = differenceInMonths(to, from);
  return { days, years: Math.floor(months / 12), months: months % 12 };
}
