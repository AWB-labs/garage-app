/** Domain model. Mileage is always stored in kilometers; display converts. */

// Leaf import on purpose: src/i18n/language.ts pulls in nothing but React
// Native, so this stays clear of the settings store that imports this file.
import type { LanguagePreference } from '@/i18n/language';

export type ServiceType =
  | 'oil'
  | 'tires'
  | 'brakes'
  | 'filters'
  | 'battery'
  | 'inspection'
  | 'custom';

export const SERVICE_TYPES: ServiceType[] = [
  'oil',
  'tires',
  'brakes',
  'filters',
  'battery',
  'inspection',
  'custom',
];

/**
 * Domain labels live in src/lib/labels.ts, not here: they are copy, they are
 * translated, and this module has to stay free of anything that reaches the
 * i18n layer. src/i18n reads the settings store, the settings store reads this
 * file, and a label map here would close that ring.
 */

/**
 * What this account may do with a car. Strictly speaking this describes the
 * viewer's relationship to the car rather than the car itself, but there is
 * exactly one viewer per device, so carrying it on the vehicle keeps every
 * screen one property away from knowing whether to show its edit controls.
 * Cars created before sync, and every car in a build with no backend, are
 * 'owner'.
 */
export type VehicleRole = 'owner' | 'editor' | 'viewer';

export const VEHICLE_ROLES: VehicleRole[] = ['owner', 'editor', 'viewer'];

/** Editors and owners can log work. Viewers read. */
export const canEditVehicle = (role: VehicleRole): boolean => role !== 'viewer';

export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  nickname: string | null;
  /** Local file path. Photos never leave the device that took them. */
  photoUri: string | null;
  plate: string | null;
  vin: string | null;
  /** Kilometers. */
  currentMileage: number;
  createdAt: string;
  role: VehicleRole;
}

export interface ServiceRecord {
  id: string;
  vehicleId: string;
  type: ServiceType;
  customLabel: string | null;
  date: string;
  /** Kilometers at time of service. */
  mileage: number;
  cost: number | null;
  shop: string | null;
  notes: string | null;
  photoUris: string[];
}

export interface ReminderRule {
  id: string;
  vehicleId: string;
  serviceType: ServiceType;
  customLabel: string | null;
  /** Repeat every N kilometers. */
  mileageInterval: number | null;
  /** Repeat every N days. */
  timeIntervalDays: number | null;
  lastDoneMileage: number | null;
  lastDoneDate: string | null;
}

export type IssueSeverity = 'low' | 'medium' | 'critical';
export type IssueStatus = 'open' | 'monitoring' | 'fixed';

export const ISSUE_SEVERITIES: IssueSeverity[] = ['low', 'medium', 'critical'];
export const ISSUE_STATUSES: IssueStatus[] = ['open', 'monitoring', 'fixed'];

export interface Issue {
  id: string;
  vehicleId: string;
  title: string;
  description: string;
  severity: IssueSeverity;
  status: IssueStatus;
  photoUris: string[];
  createdAt: string;
  resolvedByServiceId: string | null;
  resolvedAt: string | null;
}

export interface Note {
  id: string;
  vehicleId: string;
  body: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MileageLog {
  id: string;
  vehicleId: string;
  /** Kilometers. */
  mileage: number;
  date: string;
}

export type ThemePreference = 'system' | 'dark' | 'light';
export type DistanceUnit = 'km' | 'mi';

export interface Settings {
  theme: ThemePreference;
  unit: DistanceUnit;
  /** ISO 4217 code, e.g. EGP, USD. */
  currency: string;
  /** Optional imagin.studio customer key for studio car renders. */
  carImageKey: string;
  /**
   * Language and, through it, layout direction. 'system' follows the phone.
   *
   * Device-local on purpose: it is the one setting that does not sync. The
   * others describe the garage, this one describes the phone reading it, and
   * somebody with an Arabic phone and an English tablet wants each to keep its
   * own. `user_settings` has no column for it and needs none.
   */
  language: LanguagePreference;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  unit: 'km',
  currency: 'EGP',
  carImageKey: '',
  language: 'system',
};
