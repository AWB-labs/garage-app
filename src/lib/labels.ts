import type { TFunction } from '@/i18n';
import type { FuelReading } from './fuel';
import type { Owned } from './ownership';
import type { ReminderState } from './reminders';
import type {
  DistanceUnit,
  Fluid,
  FuelGrade,
  IssueSeverity,
  IssueStatus,
  OwnershipUnit,
  ReminderRule,
  ServiceType,
} from './types';
import { formatDecimal } from './format';
import type { Formatters } from './useFormat';

/**
 * Domain labels.
 *
 * Every one of these takes the translator rather than reaching for the global
 * `t`. It is two more characters at the call site and it buys the thing that
 * matters: a component that renders a label has to have subscribed to the
 * language, so switching language repaints it. A module-level `t` would read
 * the right string and then sit there until something else forced a render.
 */

const SERVICE_KEYS = {
  oil: 'domain.service.oil',
  tires: 'domain.service.tires',
  brakes: 'domain.service.brakes',
  filters: 'domain.service.filters',
  battery: 'domain.service.battery',
  inspection: 'domain.service.inspection',
  transmission: 'domain.service.transmission',
  brakeFluid: 'domain.service.brakeFluid',
  coolant: 'domain.service.coolant',
  custom: 'domain.service.custom',
} as const;

/** A custom service shows what the person typed, in whatever language they typed it. */
export function serviceLabel(
  t: TFunction,
  type: ServiceType,
  customLabel?: string | null
): string {
  return type === 'custom' && customLabel ? customLabel : t(SERVICE_KEYS[type]);
}

/** The fluid itself rather than the job of changing it: "Engine oil", not "Oil change". */
export function fluidLabel(t: TFunction, fluid: Pick<Fluid, 'type' | 'customLabel'>): string {
  return fluid.type === 'oil' ? t('domain.fluid.oil') : serviceLabel(t, fluid.type, fluid.customLabel);
}

/** "4.5 L", "0.75 L", "5 L": as many places as were typed, up to two. */
export function quantityLabel(t: TFunction, liters: number): string {
  return t('fuel.unit.liters', { value: String(Number(liters.toFixed(2))) });
}

/** "Every 10,000 km or 6 months, whichever comes first". Null for a rule with neither. */
export function ruleLabel(
  t: TFunction,
  f: Pick<Formatters, 'distance'>,
  rule: Pick<ReminderRule, 'mileageInterval' | 'timeIntervalDays'>
): string | null {
  const distance = rule.mileageInterval !== null ? f.distance(rule.mileageInterval) : null;
  // Stored in days, chosen in months: the reminder sheet writes 30 to a month.
  // From two years up, whole years are said as years: nobody says 48 months.
  const count = rule.timeIntervalDays !== null ? Math.round(rule.timeIntervalDays / 30) : null;
  const months =
    count === null
      ? null
      : count >= 24 && count % 12 === 0
        ? t('myCar.owned.years', { count: count / 12 })
        : t('myCar.rule.months', { count });
  if (distance && months) return t('myCar.rule.both', { distance, months });
  if (distance) return t('myCar.rule.distance', { distance });
  return months ? t('myCar.rule.time', { months }) : null;
}

/**
 * How long it has been theirs, in the unit they chose. Years carry their months
 * ("1 year, 9 months"), and a car too new for either falls back to days rather
 * than reading "0 years".
 */
export function ownedLabel(t: TFunction, owned: Owned, unit: OwnershipUnit): string {
  if (owned.days === 0) return t('myCar.owned.today');
  if (unit === 'years') {
    const years = owned.years > 0 ? t('myCar.owned.years', { count: owned.years }) : null;
    const months = owned.months > 0 ? t('myCar.owned.months', { count: owned.months }) : null;
    if (years && months) return t('myCar.owned.yearsMonths', { years, months });
    if (years || months) return (years ?? months) as string;
  }
  return t('myCar.owned.days', { count: owned.days, amount: formatDecimal(owned.days, 0) });
}

const SEVERITY_KEYS = {
  low: 'domain.severity.low',
  medium: 'domain.severity.medium',
  critical: 'domain.severity.critical',
} as const;

export function severityLabel(t: TFunction, severity: IssueSeverity): string {
  return t(SEVERITY_KEYS[severity]);
}

const STATUS_KEYS = {
  open: 'domain.status.open',
  monitoring: 'domain.status.monitoring',
  fixed: 'domain.status.fixed',
} as const;

export function statusLabel(t: TFunction, status: IssueStatus): string {
  return t(STATUS_KEYS[status]);
}

const REMINDER_STATE_KEYS = {
  upcoming: 'domain.reminder.upcoming',
  dueSoon: 'domain.reminder.dueSoon',
  overdue: 'domain.reminder.overdue',
} as const;

export function reminderStateLabel(t: TFunction, state: ReminderState): string {
  return t(REMINDER_STATE_KEYS[state]);
}

/** "92 octane" / "بنزين 92", which is how each language says it at the pump. */
export function gradeLabel(t: TFunction, grade: FuelGrade): string {
  return t('domain.fuel.grade', { grade });
}

/** What a fuel-up measured, or the plain reason it measured nothing. */
export function fuelReadingLabel(t: TFunction, f: Formatters, reading?: FuelReading): string {
  if (reading?.kind === 'measured') {
    return t('fuel.row.measured', {
      economy: f.economy(reading.kmPerLiter),
      per100: f.per100(reading.litersPer100),
    });
  }
  return reading?.kind === 'partial' ? t('fuel.row.partial') : t('fuel.row.baseline');
}

const UNIT_KEYS = {
  km: 'domain.unit.km',
  mi: 'domain.unit.mi',
} as const;

/** The stamped suffix: "km" / "كم". */
export function unitLabel(t: TFunction, unit: DistanceUnit): string {
  return t(UNIT_KEYS[unit]);
}
