import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { GarageContents } from '@/db/dao';
import { t } from '@/i18n';
import type {
  Fluid,
  FluidType,
  FuelGrade,
  FuelLog,
  Issue,
  IssueSeverity,
  IssueStatus,
  MileageLog,
  Note,
  ReminderRule,
  ServiceRecord,
  ServiceType,
  Settings,
  Vehicle,
} from './types';
import { FLUID_TYPES, FUEL_GRADES, ISSUE_SEVERITIES, ISSUE_STATUSES, SERVICE_TYPES } from './types';
import { photoName, photosDirectory, readPhoto, writePhoto } from './photos';

/**
 * The backup file: one garage, photos included, in a file a person can hold.
 *
 * The phone's own iCloud backup already carries the database and the photos
 * (see the note at the top of src/db/database.ts), and that is what covers
 * "I set my new iPhone up from my old one". It does not cover moving to an
 * Android, setting a phone up fresh rather than from a backup, or wanting a
 * copy that is not Apple's to lose. This does.
 *
 * ## The format
 *
 * The file is valid JSON: an array of records, one per line.
 *
 *     [
 *     {"kind":"header","app":"garage","format":2,...},
 *     {"kind":"settings","value":{...}},
 *     {"kind":"vehicle","value":{...}},
 *     {"kind":"photo","name":"abc.jpg","data":"<base64>"},
 *     {"kind":"end","photos":12}
 *     ]
 *
 * One record per line is not decoration. A garage with a few years of receipts
 * in it is tens of megabytes once the photos are base64, and building that as
 * a single string to hand to `JSON.stringify`, then holding a second copy of
 * it to write, is how an export turns into a crash on exactly the phones with
 * the most to lose. Written a line at a time through a file handle, the most
 * that is ever in memory is one photo.
 *
 * Reading works the same way and gets a second benefit: the pass that counts
 * what is in a file, so the confirmation can say it, throws photo lines away
 * byte by byte without ever assembling one.
 *
 * ## Why every line is ASCII
 *
 * `asciiJson` escapes everything outside printable ASCII into JSON's own
 * six-character form, so an Arabic note travels as escapes rather than as raw
 * UTF-8. It is still valid JSON and still parses back to the same string, and
 * it buys two things worth more than the extra bytes: a byte offset is a
 * character offset, so a read chunk can be cut anywhere without splitting a
 * character in half, and both directions are one `charCodeAt` away, with no
 * `TextEncoder` (Hermes does not provide one) and no hand-rolled UTF-8 to get
 * subtly wrong.
 *
 * ## The last line
 *
 * `{"kind":"end"}` is a sentinel. An export that ran out of disk, or a file
 * copied out of iCloud while it was still downloading, is missing it, and that
 * is the only way to tell a truncated backup from a whole one. Invalid JSON
 * announces itself; a line reader would happily accept the first nine tenths
 * of a file and restore a garage quietly missing its last year.
 */

const FORMAT = 2;
const CHUNK = 256 * 1024;
const NEWLINE = 0x0a;

// Encoding ---------------------------------------------------------------------

/** Everything `JSON.stringify` can emit raw that is not printable ASCII. It
 *  already escapes the control characters below 0x20 on its own. */
const NON_ASCII = /[^\x20-\x7e]/g;

/**
 * JSON with every non-ASCII character escaped, so the result is pure ASCII.
 *
 * `JSON.stringify` is already well-formed: it escapes lone surrogates itself,
 * and a matched pair arrives here as its two code units, each of which this
 * escapes in turn. That is how JSON spells an emoji, and it parses back to the
 * same character.
 */
function asciiJson(value: unknown): string {
  return JSON.stringify(value).replace(
    NON_ASCII,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`
  );
}

function encodeAscii(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0x7f;
  return out;
}

/** Chunked, because `String.fromCharCode` takes its input as arguments and a
 *  quarter megabyte of them overflows the call stack. */
function decodeAscii(bytes: Uint8Array, from: number, to: number): string {
  let out = '';
  for (let i = from; i < to; i += 8192) {
    out += String.fromCharCode(...bytes.subarray(i, Math.min(i + 8192, to)));
  }
  return out;
}

// Reading ------------------------------------------------------------------------

/**
 * Walks a file line by line without ever holding more than one line.
 *
 * `wants` is shown the opening characters of a line and decides whether the
 * rest of it is worth assembling. Answering false makes the reader discard
 * that line's bytes as they stream past, which is what keeps the counting pass
 * over a file that is mostly receipts flat instead of peaking at one photo.
 */
async function forEachLine(
  file: File,
  onLine: (line: string) => void,
  wants?: (head: string) => boolean
): Promise<void> {
  const handle = file.open();
  try {
    let pending = '';
    let skipping = false;
    for (;;) {
      const bytes = handle.readBytesSync(CHUNK);
      if (bytes.length === 0) break;
      let start = 0;
      for (let i = 0; i < bytes.length; i += 1) {
        if (bytes[i] !== NEWLINE) continue;
        if (!skipping) pending += decodeAscii(bytes, start, i);
        start = i + 1;
        if (!skipping && pending.trim() !== '') onLine(pending);
        pending = '';
        skipping = false;
      }
      if (skipping) continue;
      pending += decodeAscii(bytes, start, bytes.length);
      // Decided once, on the head of the line, and held until its newline.
      // Re-asking on a later chunk is harmless: the head does not change.
      if (wants && pending.length >= 16 && !wants(pending.slice(0, 16))) {
        skipping = true;
        pending = '';
      }
    }
    if (!skipping && pending.trim() !== '') onLine(pending);
  } finally {
    handle.close();
  }
}

/** One record line: trailing comma stripped, the array's own brackets ignored. */
function parseRecord(line: string): Record<string, unknown> | null {
  const text = line.trim().replace(/,$/, '');
  if (text === '' || text === '[' || text === ']') return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// Coercion -------------------------------------------------------------------------

/**
 * A backup is a file on somebody's disk. It can be truncated, hand-edited, or
 * written by a Garage that had columns this one does not, so every row is
 * checked on the way in rather than trusted because we wrote it. A row that
 * does not survive is dropped: one unreadable service is not a reason to
 * refuse somebody their entire history.
 */
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const bool = (v: unknown): boolean => v === true || v === 1;
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : null;
const uriList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((u): u is string => typeof u === 'string') : [];

function asVehicle(r: Record<string, unknown>): Vehicle | null {
  const id = str(r.id);
  const make = str(r.make);
  const model = str(r.model);
  if (!id || !make || !model) return null;
  return {
    id,
    make,
    model,
    year: num(r.year) ?? new Date().getFullYear(),
    nickname: str(r.nickname),
    photoUri: str(r.photoUri),
    plate: str(r.plate),
    vin: str(r.vin),
    currentMileage: Math.max(0, Math.round(num(r.currentMileage) ?? 0)),
    createdAt: str(r.createdAt) ?? new Date().toISOString(),
    // Absent from every backup written before My car, which reads as not set.
    purchaseDate: str(r.purchaseDate),
    engine: str(r.engine),
    gearbox: str(r.gearbox),
    displacementCc: num(r.displacementCc),
    powerHp: num(r.powerHp),
    torqueNm: num(r.torqueNm),
    wheelSize: str(r.wheelSize),
    chassisNumber: str(r.chassisNumber),
    engineNumber: str(r.engineNumber),
    licenseExpiry: str(r.licenseExpiry),
    enginePhotoUri: str(r.enginePhotoUri),
  };
}

function asService(r: Record<string, unknown>): ServiceRecord | null {
  const id = str(r.id);
  const vehicleId = str(r.vehicleId);
  const date = str(r.date);
  const type = oneOf<ServiceType>(r.type, SERVICE_TYPES);
  if (!id || !vehicleId || !date || !type) return null;
  return {
    id,
    vehicleId,
    type,
    customLabel: str(r.customLabel),
    date,
    mileage: Math.max(0, Math.round(num(r.mileage) ?? 0)),
    cost: num(r.cost),
    shop: str(r.shop),
    notes: str(r.notes),
    photoUris: uriList(r.photoUris),
  };
}

function asReminder(r: Record<string, unknown>): ReminderRule | null {
  const id = str(r.id);
  const vehicleId = str(r.vehicleId);
  const serviceType = oneOf<ServiceType>(r.serviceType, SERVICE_TYPES);
  if (!id || !vehicleId || !serviceType) return null;
  return {
    id,
    vehicleId,
    serviceType,
    customLabel: str(r.customLabel),
    mileageInterval: num(r.mileageInterval),
    timeIntervalDays: num(r.timeIntervalDays),
    lastDoneMileage: num(r.lastDoneMileage),
    lastDoneDate: str(r.lastDoneDate),
  };
}

function asIssue(r: Record<string, unknown>): Issue | null {
  const id = str(r.id);
  const vehicleId = str(r.vehicleId);
  const title = str(r.title);
  if (!id || !vehicleId || !title) return null;
  return {
    id,
    vehicleId,
    title,
    description: str(r.description) ?? '',
    severity: oneOf<IssueSeverity>(r.severity, ISSUE_SEVERITIES) ?? 'medium',
    status: oneOf<IssueStatus>(r.status, ISSUE_STATUSES) ?? 'open',
    photoUris: uriList(r.photoUris),
    createdAt: str(r.createdAt) ?? new Date().toISOString(),
    resolvedByServiceId: str(r.resolvedByServiceId),
    resolvedAt: str(r.resolvedAt),
  };
}

function asNote(r: Record<string, unknown>): Note | null {
  const id = str(r.id);
  const vehicleId = str(r.vehicleId);
  const body = str(r.body);
  if (!id || !vehicleId || body === null) return null;
  const createdAt = str(r.createdAt) ?? new Date().toISOString();
  return {
    id,
    vehicleId,
    body,
    pinned: bool(r.pinned),
    createdAt,
    updatedAt: str(r.updatedAt) ?? createdAt,
  };
}

function asMileage(r: Record<string, unknown>): MileageLog | null {
  const id = str(r.id);
  const vehicleId = str(r.vehicleId);
  const date = str(r.date);
  if (!id || !vehicleId || !date) return null;
  return { id, vehicleId, mileage: Math.max(0, Math.round(num(r.mileage) ?? 0)), date };
}

/**
 * A fuel-up without a price or an amount has no litres in it and is dropped
 * like any other unreadable row. An unknown grade is not: dropping the row
 * would silently take its fuel out of the next full tank and report a
 * consumption the car never had, so it lands on the common grade instead.
 */
function asFuel(r: Record<string, unknown>): FuelLog | null {
  const id = str(r.id);
  const vehicleId = str(r.vehicleId);
  const date = str(r.date);
  const cost = num(r.cost);
  const pricePerLiter = num(r.pricePerLiter);
  if (!id || !vehicleId || !date) return null;
  if (cost === null || cost <= 0 || pricePerLiter === null || pricePerLiter <= 0) return null;
  return {
    id,
    vehicleId,
    date,
    mileage: Math.max(0, Math.round(num(r.mileage) ?? 0)),
    grade: oneOf<FuelGrade>(r.grade, FUEL_GRADES) ?? '92',
    cost,
    pricePerLiter,
    filledTank: bool(r.filledTank),
  };
}

function asFluid(r: Record<string, unknown>): Fluid | null {
  const id = str(r.id);
  const vehicleId = str(r.vehicleId);
  const type = oneOf<FluidType>(r.type, FLUID_TYPES);
  if (!id || !vehicleId || !type) return null;
  return {
    id,
    vehicleId,
    type,
    customLabel: str(r.customLabel),
    brand: str(r.brand),
    grade: str(r.grade),
    liters: num(r.liters),
    notes: str(r.notes),
  };
}

function asSettings(r: unknown): Partial<Settings> | null {
  if (!r || typeof r !== 'object') return null;
  const v = r as Record<string, unknown>;
  const out: Partial<Settings> = {};
  const theme = oneOf(v.theme, ['system', 'dark', 'light'] as const);
  if (theme) out.theme = theme;
  const unit = oneOf(v.unit, ['km', 'mi'] as const);
  if (unit) out.unit = unit;
  const currency = str(v.currency);
  if (currency) out.currency = currency;
  const carImageKey = str(v.carImageKey);
  if (carImageKey !== null) out.carImageKey = carImageKey;
  const language = oneOf(v.language, ['system', 'en', 'ar'] as const);
  if (language) out.language = language;
  const ownershipUnit = oneOf(v.ownershipUnit, ['years', 'days'] as const);
  if (ownershipUnit) out.ownershipUnit = ownershipUnit;
  return out;
}

// Writing -----------------------------------------------------------------------

export interface BackupSource extends GarageContents {
  settings: Settings;
}

/** How far through the photos a backup is, for a screen that wants to say so. */
export type BackupProgress = (done: number, total: number) => void;

/** Every photo the garage references, by name, with duplicates collapsed. */
function referencedPhotos(data: GarageContents): string[] {
  const names = new Set<string>();
  const add = (stored: string | null) => {
    if (!stored) return;
    const name = photoName(stored);
    if (name) names.add(name);
  };
  for (const v of data.vehicles) {
    add(v.photoUri);
    add(v.enginePhotoUri);
  }
  for (const s of data.services) for (const u of s.photoUris) add(u);
  for (const i of data.issues) for (const u of i.photoUris) add(u);
  return [...names];
}

/**
 * Writes the whole garage to a file and hands it to the share sheet, which is
 * where "Save to Files" puts it into iCloud Drive.
 */
export async function exportBackup(data: BackupSource, onProgress?: BackupProgress): Promise<void> {
  const exportedAt = new Date().toISOString();
  const file = new File(Paths.cache, `garage-backup-${exportedAt.slice(0, 10)}.json`);
  if (file.exists) file.delete();
  file.create();

  const photos = referencedPhotos(data);
  const handle = file.open();
  try {
    // The sync pair, on purpose. The plain names are async and a handle does not
    // promise to run them in the order they were called, which here would be
    // the order of the lines in the file.
    const put = (text: string) => handle.writeBytesSync(encodeAscii(text));
    const record = (value: unknown) => put(`${asciiJson(value)},\n`);

    put('[\n');
    record({
      kind: 'header',
      app: 'garage',
      format: FORMAT,
      exportedAt,
      counts: {
        vehicles: data.vehicles.length,
        services: data.services.length,
        reminders: data.reminders.length,
        issues: data.issues.length,
        notes: data.notes.length,
        mileageLogs: data.mileageLogs.length,
        fuelLogs: data.fuelLogs.length,
        fluids: data.fluids.length,
        photos: photos.length,
      },
    });
    record({ kind: 'settings', value: data.settings });
    for (const v of data.vehicles) record({ kind: 'vehicle', value: v });
    for (const s of data.services) record({ kind: 'service', value: s });
    for (const r of data.reminders) record({ kind: 'reminder', value: r });
    for (const i of data.issues) record({ kind: 'issue', value: i });
    for (const n of data.notes) record({ kind: 'note', value: n });
    for (const m of data.mileageLogs) record({ kind: 'mileage', value: m });
    for (const l of data.fuelLogs) record({ kind: 'fuel', value: l });
    for (const l of data.fluids) record({ kind: 'fluid', value: l });

    let written = 0;
    for (const name of photos) {
      const base64 = await readPhoto(name);
      // A photo the phone no longer holds is left out rather than written as
      // an empty file. Its row still names it, and the restore drops that
      // reference, so the record reads as having no photo instead of showing
      // a blank frame.
      if (base64) {
        record({ kind: 'photo', name, data: base64 });
        written += 1;
      }
      onProgress?.(written, photos.length);
    }

    // No trailing comma, and the line that proves the file is whole.
    put(`${asciiJson({ kind: 'end', photos: written })}\n]\n`);
  } finally {
    handle.close();
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: t('backup.export.dialogTitle'),
  });
}

// Reading a backup -----------------------------------------------------------------

export interface BackupSummary {
  exportedAt: string | null;
  vehicles: number;
  /** Services, reminders, issues, notes, mileage readings, fuel-ups and fluids together. */
  records: number;
  photos: number;
  /** Written by a Garage that still had accounts. No photos travel in one. */
  legacy: boolean;
}

export interface Backup {
  summary: BackupSummary;
  settings: Partial<Settings> | null;
  contents: GarageContents;
}

export type BackupProblem = 'unreadable' | 'notGarage' | 'truncated' | 'empty';

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem);
  }
}

const emptyContents = (): GarageContents => ({
  vehicles: [],
  services: [],
  reminders: [],
  issues: [],
  notes: [],
  mileageLogs: [],
  fuelLogs: [],
  fluids: [],
});

/**
 * Drops children naming a car the file does not contain.
 *
 * `replaceGarage` filters these too, and that guard stays, but it has to
 * happen after the confirmation has already been shown. Doing it here as well
 * is what makes the count in that dialog the count that actually lands: it is
 * the one destructive prompt in the app, and it should not promise records it
 * is about to discard. A real export never contains an orphan; a hand-edited
 * or half-written file can.
 */
function pruneOrphans(contents: GarageContents): GarageContents {
  const known = new Set(contents.vehicles.map((v) => v.id));
  const owned = <T extends { vehicleId: string }>(rows: T[]): T[] =>
    rows.filter((r) => known.has(r.vehicleId));
  return {
    vehicles: contents.vehicles,
    services: owned(contents.services),
    reminders: owned(contents.reminders),
    issues: owned(contents.issues),
    notes: owned(contents.notes),
    mileageLogs: owned(contents.mileageLogs),
    fuelLogs: owned(contents.fuelLogs),
    fluids: owned(contents.fluids),
  };
}

function summarize(
  contents: GarageContents,
  exportedAt: string | null,
  photos: number,
  legacy: boolean
): BackupSummary {
  return {
    exportedAt,
    vehicles: contents.vehicles.length,
    records:
      contents.services.length +
      contents.reminders.length +
      contents.issues.length +
      contents.notes.length +
      contents.mileageLogs.length +
      contents.fuelLogs.length +
      contents.fluids.length,
    photos,
    legacy,
  };
}

/**
 * The shape Garage wrote while it still had a backend: one JSON object, no
 * photos, with a role on every car and an author on every log entry.
 *
 * Still read, deliberately. Somebody coming off that build exports from it and
 * imports here, and that path is the whole reason its export button mattered.
 * The columns that no longer exist are simply never read, because these rows
 * go through the same coercion a current file's do.
 */
function readLegacy(text: string): Backup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('unreadable');
  }
  if (!parsed || typeof parsed !== 'object') throw new BackupError('unreadable');
  const doc = parsed as Record<string, unknown>;
  if (doc.app !== 'garage') throw new BackupError('notGarage');

  const list = (key: string): Record<string, unknown>[] =>
    Array.isArray(doc[key])
      ? (doc[key] as unknown[]).filter(
          (r): r is Record<string, unknown> => !!r && typeof r === 'object'
        )
      : [];

  const contents = pruneOrphans({
    vehicles: list('vehicles').map(asVehicle).filter((v): v is Vehicle => v !== null),
    services: list('services').map(asService).filter((s): s is ServiceRecord => s !== null),
    reminders: list('reminders').map(asReminder).filter((r): r is ReminderRule => r !== null),
    issues: list('issues').map(asIssue).filter((i): i is Issue => i !== null),
    notes: list('notes').map(asNote).filter((n): n is Note => n !== null),
    mileageLogs: list('mileageLogs').map(asMileage).filter((m): m is MileageLog => m !== null),
    // That build predates fuel and fluids, so there is nothing to look for.
    fuelLogs: [],
    fluids: [],
  });
  if (contents.vehicles.length === 0) throw new BackupError('empty');

  return {
    summary: summarize(contents, str(doc.exportedAt), 0, true),
    settings: asSettings(doc.settings),
    contents,
  };
}

/**
 * Reads everything in a backup except the photo data, so the confirmation can
 * say what is in the file before a single row is replaced.
 *
 * Photo lines are skipped by the reader rather than parsed and thrown away,
 * which is what keeps this quick and flat on a file that is mostly receipts.
 */
export async function inspectBackup(file: File): Promise<Backup> {
  const head = file.open();
  let opener = '';
  try {
    const bytes = head.readBytesSync(64);
    opener = decodeAscii(bytes, 0, bytes.length).trim().charAt(0);
  } finally {
    head.close();
  }
  if (opener === '') throw new BackupError('unreadable');
  if (opener === '{') return readLegacy(await file.text());
  if (opener !== '[') throw new BackupError('notGarage');

  const contents = emptyContents();
  // One object rather than five `let`s. Every one of these is written from
  // inside the line callback and read after the loop, which is exactly the
  // shape TypeScript's narrowing gets wrong.
  const seen = {
    settings: null as Partial<Settings> | null,
    exportedAt: null as string | null,
    photos: 0,
    header: false,
    end: false,
  };

  await forEachLine(
    file,
    (line) => {
      const r = parseRecord(line);
      if (!r) return;
      const value = (r.value ?? {}) as Record<string, unknown>;
      switch (r.kind) {
        case 'header':
          if (r.app !== 'garage') throw new BackupError('notGarage');
          seen.header = true;
          seen.exportedAt = str(r.exportedAt);
          break;
        case 'settings':
          seen.settings = asSettings(r.value);
          break;
        case 'vehicle': {
          const v = asVehicle(value);
          if (v) contents.vehicles.push(v);
          break;
        }
        case 'service': {
          const s = asService(value);
          if (s) contents.services.push(s);
          break;
        }
        case 'reminder': {
          const x = asReminder(value);
          if (x) contents.reminders.push(x);
          break;
        }
        case 'issue': {
          const i = asIssue(value);
          if (i) contents.issues.push(i);
          break;
        }
        case 'note': {
          const n = asNote(value);
          if (n) contents.notes.push(n);
          break;
        }
        case 'mileage': {
          const m = asMileage(value);
          if (m) contents.mileageLogs.push(m);
          break;
        }
        case 'fuel': {
          const l = asFuel(value);
          if (l) contents.fuelLogs.push(l);
          break;
        }
        case 'fluid': {
          const l = asFluid(value);
          if (l) contents.fluids.push(l);
          break;
        }
        case 'end':
          seen.end = true;
          seen.photos = num(r.photos) ?? 0;
          break;
        default:
          break;
      }
    },
    (start) => !start.startsWith('{"kind":"photo"')
  );

  if (!seen.header) throw new BackupError('notGarage');
  if (!seen.end) throw new BackupError('truncated');
  if (contents.vehicles.length === 0) throw new BackupError('empty');

  // Pruned only now that the whole file has been read: the writer puts cars
  // first, but a child arriving before its car would otherwise look orphaned.
  const kept = pruneOrphans(contents);
  return {
    summary: summarize(kept, seen.exportedAt, seen.photos, false),
    settings: seen.settings,
    contents: kept,
  };
}

/**
 * Puts the photos from a backup on disk and returns the names that landed.
 *
 * Nothing is deleted here. Photo names are unique ids, so an incoming set
 * cannot collide with what is already there, and writing first means a restore
 * that fails partway leaves the old garage whole with its own photos still
 * under it. Sweeping the ones nothing points at any more is the last step,
 * after the swap has actually succeeded.
 */
async function restorePhotos(file: File, onProgress?: BackupProgress): Promise<Set<string>> {
  const landed = new Set<string>();
  const progress = { done: 0 };
  await forEachLine(
    file,
    (line) => {
      const r = parseRecord(line);
      if (!r || r.kind !== 'photo') return;
      const name = str(r.name);
      const data = str(r.data);
      if (!name || !data) return;
      try {
        writePhoto(name, data);
        landed.add(name);
      } catch {
        // One photo that will not write is one blank record, not a failed
        // restore. Its reference is dropped below like any other missing one.
      }
      progress.done += 1;
      onProgress?.(progress.done, progress.done);
    },
    (start) => start.startsWith('{"kind":"photo"')
  );
  return landed;
}

/** Drops photo references to files this phone does not actually have. */
function withOnlyPresentPhotos(contents: GarageContents, present: Set<string>): GarageContents {
  const keep = (stored: string): boolean => {
    const name = photoName(stored);
    // A studio render's URL has no name and stays: expo-image can load it.
    return name === null ? true : present.has(name);
  };
  return {
    ...contents,
    vehicles: contents.vehicles.map((v) => ({
      ...v,
      photoUri: v.photoUri && keep(v.photoUri) ? v.photoUri : null,
      enginePhotoUri: v.enginePhotoUri && keep(v.enginePhotoUri) ? v.enginePhotoUri : null,
    })),
    services: contents.services.map((s) => ({ ...s, photoUris: s.photoUris.filter(keep) })),
    issues: contents.issues.map((i) => ({ ...i, photoUris: i.photoUris.filter(keep) })),
  };
}

export interface StagedBackup {
  contents: GarageContents;
  settings: Partial<Settings> | null;
  photos: number;
}

/**
 * Writes the backup's photos, then hands back the contents ready to swap in.
 *
 * The swap itself belongs to the store, not here: `replaceGarage` and the
 * settings write are one transaction this has no business being inside.
 */
export async function stageBackup(
  file: File,
  backup: Backup,
  onProgress?: BackupProgress
): Promise<StagedBackup> {
  const present = backup.summary.legacy ? new Set<string>() : await restorePhotos(file, onProgress);
  return {
    contents: withOnlyPresentPhotos(backup.contents, present),
    settings: backup.settings,
    photos: present.size,
  };
}

/**
 * Deletes photo files nothing in the restored garage points at.
 *
 * Runs last, on purpose. Until the new rows are committed the old photos are
 * still the ones on screen, and clearing them early would leave a restore that
 * failed showing an intact garage full of missing pictures.
 */
export function sweepPhotos(contents: GarageContents): void {
  const keep = new Set(referencedPhotos(contents));
  try {
    for (const entry of photosDirectory().list()) {
      if (entry instanceof File && !keep.has(entry.name)) entry.delete();
    }
  } catch {
    // An orphan that will not delete costs disk space and nothing else.
  }
}

/** Opens the system file picker, filtered to JSON. Null when it is dismissed. */
export async function pickBackup(): Promise<File | null> {
  // On iOS the file this names is already a temporary copy.
  const picked = await File.pickFileAsync({ mimeTypes: 'application/json' });
  return picked.canceled ? null : picked.result;
}
