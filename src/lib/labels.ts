import type { TFunction } from '@/i18n';
import type { ReminderState } from './reminders';
import type { DistanceUnit, IssueSeverity, IssueStatus, ServiceType, VehicleRole } from './types';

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

const ROLE_KEYS = {
  owner: 'domain.role.owner',
  editor: 'domain.role.editor',
  viewer: 'domain.role.viewer',
} as const;

export function roleLabel(t: TFunction, role: VehicleRole): string {
  return t(ROLE_KEYS[role]);
}

const REMINDER_STATE_KEYS = {
  upcoming: 'domain.reminder.upcoming',
  dueSoon: 'domain.reminder.dueSoon',
  overdue: 'domain.reminder.overdue',
} as const;

export function reminderStateLabel(t: TFunction, state: ReminderState): string {
  return t(REMINDER_STATE_KEYS[state]);
}

const UNIT_KEYS = {
  km: 'domain.unit.km',
  mi: 'domain.unit.mi',
} as const;

/** The stamped suffix: "km" / "كم". */
export function unitLabel(t: TFunction, unit: DistanceUnit): string {
  return t(UNIT_KEYS[unit]);
}
