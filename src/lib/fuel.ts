import { format, startOfDay, startOfMonth, subMonths } from 'date-fns';

import type { FuelGrade, FuelLog } from './types';

/**
 * Consumption, worked out full tank to full tank.
 *
 * Nobody can see how much fuel an engine used, only how much it takes to put
 * back. Fill to the top, drive, fill to the top again: the liters that went in
 * the second time are the liters the distance in between burned. So a reading
 * always belongs to the fuel-up that CLOSES a stretch, and it divides that
 * stretch by that fuel-up's own liters, never by the ones before it.
 *
 * Two consequences the rest of the app leans on:
 *
 * - The first full tank measures nothing. It is where the measuring starts, so
 *   its liters and its cost stay out of every average. Counting them would
 *   charge a whole tank to zero kilometers.
 * - A fuel-up that stops short of full measures nothing either, but its liters
 *   were still burned. They carry forward into the next full tank.
 */

/** What the pump delivered. Never stored: it is the two numbers on the receipt. */
export function litersOf(log: Pick<FuelLog, 'cost' | 'pricePerLiter'>): number {
  return log.cost / log.pricePerLiter;
}

export interface FuelTotals {
  /** Kilometers driven between the full tanks that bound this. */
  distance: number;
  liters: number;
  cost: number;
  kmPerLiter: number;
  litersPer100: number;
  costPerKm: number;
}

export type FuelReading =
  /** Closes a stretch: a full tank with an earlier full tank behind it. */
  | ({ kind: 'measured' } & FuelTotals)
  /** The first full tank. Consumption counts from here. */
  | { kind: 'baseline' }
  /** Not filled to the top. Counted with the next full tank. */
  | { kind: 'partial' };

function totals(distance: number, liters: number, cost: number): FuelTotals {
  return {
    distance,
    liters,
    cost,
    kmPerLiter: distance / liters,
    litersPer100: (liters / distance) * 100,
    costPerKm: cost / distance,
  };
}

/** Odometer order, which is driving order. The date only breaks a tie. */
const byOdometer = (a: FuelLog, b: FuelLog): number =>
  a.mileage - b.mileage || +new Date(a.date) - +new Date(b.date);

/** Every fuel-up's reading, by id. Takes one car's log, in any order. */
export function fuelReadings(logs: FuelLog[]): Map<string, FuelReading> {
  const out = new Map<string, FuelReading>();
  let lastFull: number | null = null;
  let liters = 0;
  let cost = 0;

  for (const log of [...logs].sort(byOdometer)) {
    liters += litersOf(log);
    cost += log.cost;

    // A second full tank at the same reading has no distance to divide by. The
    // sheet refuses one, but a restored file can carry it: its fuel goes forward.
    if (!log.filledTank || log.mileage === lastFull) {
      out.set(log.id, { kind: 'partial' });
      continue;
    }
    out.set(
      log.id,
      lastFull === null
        ? { kind: 'baseline' }
        : { kind: 'measured', ...totals(log.mileage - lastFull, liters, cost) }
    );
    lastFull = log.mileage;
    liters = 0;
    cost = 0;
  }
  return out;
}

/** One figure over many stretches: totals divided, never an average of averages. */
function combine(readings: Iterable<FuelReading | undefined>): FuelTotals | null {
  let distance = 0;
  let liters = 0;
  let cost = 0;
  for (const r of readings) {
    if (r?.kind !== 'measured') continue;
    distance += r.distance;
    liters += r.liters;
    cost += r.cost;
  }
  return distance > 0 && liters > 0 ? totals(distance, liters, cost) : null;
}

/** Everything measured so far. Null until a second full tank closes a stretch. */
export function fuelOverall(readings: Map<string, FuelReading>): FuelTotals | null {
  return combine(readings.values());
}

/** Local month, never a slice of the stored UTC string: see Dates in AGENTS.md. */
const monthKey = (value: string | Date): string => format(new Date(value), 'yyyy-MM');

export interface FuelMonth {
  count: number;
  /** Everything paid at the pump this month, measured or not. */
  spent: number;
  /** From the last reading before the month, or the first one in it. */
  driven: number | null;
  /** Stretches that closed this month. */
  measured: FuelTotals | null;
}

export function fuelMonth(
  logs: FuelLog[],
  readings: Map<string, FuelReading>,
  now: Date = new Date()
): FuelMonth {
  const key = monthKey(now);
  const inMonth = logs.filter((l) => monthKey(l.date) === key).sort(byOdometer);
  const first = inMonth[0];
  const last = inMonth[inMonth.length - 1];
  const before = logs
    .filter((l) => monthKey(l.date) < key)
    .reduce<number | null>((max, l) => (max === null ? l.mileage : Math.max(max, l.mileage)), null);
  const driven = first && last ? last.mileage - (before ?? first.mileage) : 0;
  return {
    count: inMonth.length,
    spent: inMonth.reduce((sum, l) => sum + l.cost, 0),
    driven: driven > 0 ? driven : null,
    measured: combine(inMonth.map((l) => readings.get(l.id))),
  };
}

export interface MonthConsumption {
  /** 'yyyy-MM', an identity rather than copy. */
  month: string;
  /** First instant of the month, for a screen to name in its own language. */
  start: Date;
  litersPer100: number;
}

/** The last `months` calendar months, oldest first, without the ones that measured nothing. */
export function consumptionByMonth(
  logs: FuelLog[],
  readings: Map<string, FuelReading>,
  months = 6,
  now: Date = new Date()
): MonthConsumption[] {
  const out: MonthConsumption[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const start = startOfMonth(subMonths(now, i));
    const key = monthKey(start);
    const month = combine(
      logs.filter((l) => monthKey(l.date) === key).map((l) => readings.get(l.id))
    );
    if (month) {
      out.push({ month: key, start, litersPer100: month.litersPer100 });
    }
  }
  return out;
}

export interface FuelNeighbors {
  /** The nearest fuel-up on an earlier day. This one has to read above it. */
  before: FuelLog | null;
  /** The nearest fuel-up on a later day. This one has to read below it. */
  after: FuelLog | null;
  /** A fuel-up already logged at exactly this reading. */
  same: FuelLog | null;
}

/**
 * The fuel-ups a new reading has to fit between. One wrong digit does not just
 * misprint its own row, it poisons the stretches on both sides of it.
 *
 * Compared by day rather than by instant: the date picker keeps whatever time
 * the sheet happened to open at, so two fuel-ups on one day have no honest
 * order except their odometers.
 */
export function fuelNeighbors(others: FuelLog[], date: Date, mileage: number): FuelNeighbors {
  const day = +startOfDay(date);
  let before: FuelLog | null = null;
  let after: FuelLog | null = null;
  for (const log of others) {
    const logDay = +startOfDay(new Date(log.date));
    if (logDay < day && (!before || log.mileage > before.mileage)) before = log;
    if (logDay > day && (!after || log.mileage < after.mileage)) after = log;
  }
  return { before, after, same: others.find((l) => l.mileage === mileage) ?? null };
}

/**
 * The last price paid for a grade, on any car: the pump charges them all the
 * same. Undefined when that grade has never been logged.
 */
export function lastPrice(logs: FuelLog[], grade: FuelGrade): number | undefined {
  return newest(logs.filter((l) => l.grade === grade))?.pricePerLiter;
}

export function newest(logs: FuelLog[]): FuelLog | undefined {
  return logs.reduce<FuelLog | undefined>(
    (best, l) => (!best || +new Date(l.date) > +new Date(best.date) ? l : best),
    undefined
  );
}
