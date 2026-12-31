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
  | 'transmission'
  | 'brakeFluid'
  | 'coolant'
  | 'custom';

export const SERVICE_TYPES: ServiceType[] = [
  'oil',
  'tires',
  'brakes',
  'filters',
  'battery',
  'inspection',
  'transmission',
  'brakeFluid',
  'coolant',
  'custom',
];

/**
 * Domain labels live in src/lib/labels.ts, not here: they are copy, they are
 * translated, and this module has to stay free of anything that reaches the
 * i18n layer. src/i18n reads the settings store, the settings store reads this
 * file, and a label map here would close that ring.
 */

/** What My car knows beyond make and model. Every field is optional. */
export interface VehicleDetails {
  /** The day it became theirs, not the day it joined the app. */
  purchaseDate: string | null;
  /** As written on it: "1.6 A16XER". */
  engine: string | null;
  gearbox: string | null;
  displacementCc: number | null;
  powerHp: number | null;
  torqueNm: number | null;
  /** As stamped on the sidewall: "225/45 R17". */
  wheelSize: string | null;
  /** As stamped on the frame. Kept apart from `Vehicle.vin`: on some papers the two differ. */
  chassisNumber: string | null;
  /** As stamped on the block, which is not the engine code in `engine`. */
  engineNumber: string | null;
  /** The day the car's license runs out. */
  licenseExpiry: string | null;
  /** A photo name, stored the same way as `Vehicle.photoUri`. */
  enginePhotoUri: string | null;
}

export const EMPTY_DETAILS: VehicleDetails = {
  purchaseDate: null,
  engine: null,
  gearbox: null,
  displacementCc: null,
  powerHp: null,
  torqueNm: null,
  wheelSize: null,
  chassisNumber: null,
  engineNumber: null,
  licenseExpiry: null,
  enginePhotoUri: null,
};

export interface Vehicle extends VehicleDetails {
  id: string;
  make: string;
  model: string;
  year: number;
  nickname: string | null;
  /**
   * A photo this phone holds, stored as a name under the app's photos
   * directory rather than an absolute path. See src/lib/photos.ts: the
   * absolute path changes on every reinstall and every restore, the name
   * does not.
   */
  photoUri: string | null;
  plate: string | null;
  vin: string | null;
  /** Kilometers. */
  currentMileage: number;
  createdAt: string;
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

/**
 * What a fluid is, spelled as the service that changes it. Sharing the type is
 * the whole link: it is how "change the brake fluid" in Service, the reminder
 * for it, and the fluid on My car know they are the same thing.
 */
export type FluidType = Extract<
  ServiceType,
  'oil' | 'transmission' | 'brakeFluid' | 'coolant' | 'custom'
>;

export const FLUID_TYPES: FluidType[] = ['oil', 'transmission', 'brakeFluid', 'coolant', 'custom'];

export interface Fluid {
  id: string;
  vehicleId: string;
  type: FluidType;
  /** Names a custom fluid, and matches a custom service of the same name. */
  customLabel: string | null;
  brand: string | null;
  /** The one chosen for this car: "5W-30", "DOT 4". */
  grade: string | null;
  /** How much a change takes. */
  liters: number | null;
  /** One rule or warning per line. */
  notes: string | null;
}

/** Octane sold at the pump. Stored as text, so adding one needs no migration. */
export type FuelGrade = '80' | '92' | '95';

export const FUEL_GRADES: FuelGrade[] = ['80', '92', '95'];

export interface FuelLog {
  id: string;
  vehicleId: string;
  date: string;
  /** Kilometers at the pump. */
  mileage: number;
  grade: FuelGrade;
  /** What was paid. Liters are derived: see `litersOf` in src/lib/fuel.ts. */
  cost: number;
  pricePerLiter: number;
  /**
   * The tank was filled to the top. Only a full tank can close a consumption
   * reading, because only then is the fuel that went in the fuel that was used.
   */
  filledTank: boolean;
}

export type ThemePreference = 'system' | 'dark' | 'light';
export type DistanceUnit = 'km' | 'mi';
/** How My car counts the time since the purchase date. */
export type OwnershipUnit = 'years' | 'days';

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
   * Carried in a backup like every other preference, but it describes the
   * phone rather than the garage, so restoring a backup taken on an Arabic
   * phone onto an English one is a real change somebody may not expect. The
   * restore says so.
   */
  language: LanguagePreference;
  ownershipUnit: OwnershipUnit;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  unit: 'km',
  currency: 'EGP',
  carImageKey: '',
  language: 'system',
  ownershipUnit: 'years',
};
