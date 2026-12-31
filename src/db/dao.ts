import type {
  Fluid,
  FuelLog,
  Issue,
  MileageLog,
  Note,
  ReminderRule,
  ServiceRecord,
  Settings,
  Vehicle,
} from '@/lib/types';
import { getDb } from './database';

/** Row mappers: SQLite stores photoUris as JSON text, pinned and filledTank as 0/1. */

type ServiceRow = Omit<ServiceRecord, 'photoUris'> & { photoUris: string };
type IssueRow = Omit<Issue, 'photoUris'> & { photoUris: string };
type NoteRow = Omit<Note, 'pinned'> & { pinned: number };
type FuelRow = Omit<FuelLog, 'filledTank'> & { filledTank: number };

const parseUris = (raw: string): string[] => {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const mapService = (r: ServiceRow): ServiceRecord => ({ ...r, photoUris: parseUris(r.photoUris) });
const mapIssue = (r: IssueRow): Issue => ({ ...r, photoUris: parseUris(r.photoUris) });
const mapNote = (r: NoteRow): Note => ({ ...r, pinned: r.pinned === 1 });
const mapFuel = (r: FuelRow): FuelLog => ({ ...r, filledTank: r.filledTank === 1 });

// Vehicles -------------------------------------------------------------------

export async function listVehicles(): Promise<Vehicle[]> {
  const db = await getDb();
  return db.getAllAsync<Vehicle>('SELECT * FROM vehicles ORDER BY createdAt ASC');
}

export async function getVehicle(id: string): Promise<Vehicle | null> {
  const db = await getDb();
  return (await db.getFirstAsync<Vehicle>('SELECT * FROM vehicles WHERE id = ?', [id])) ?? null;
}

/** Shared by adding a car and restoring one, so a new column cannot reach only half of them. */
const INSERT_VEHICLE = `INSERT INTO vehicles
  (id, make, model, year, nickname, photoUri, plate, vin, currentMileage, createdAt,
   purchaseDate, engine, gearbox, displacementCc, powerHp, torqueNm, enginePhotoUri, wheelSize,
   chassisNumber, engineNumber, licenseExpiry)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const vehicleValues = (v: Vehicle) => [
  v.id, v.make, v.model, v.year, v.nickname, v.photoUri, v.plate, v.vin, v.currentMileage, v.createdAt,
  v.purchaseDate, v.engine, v.gearbox, v.displacementCc, v.powerHp, v.torqueNm, v.enginePhotoUri,
  v.wheelSize, v.chassisNumber, v.engineNumber, v.licenseExpiry,
];

export async function insertVehicle(v: Vehicle): Promise<void> {
  const db = await getDb();
  await db.runAsync(INSERT_VEHICLE, vehicleValues(v));
}

export async function updateVehicle(v: Vehicle): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE vehicles SET make = ?, model = ?, year = ?, nickname = ?, photoUri = ?, plate = ?, vin = ?, currentMileage = ?,
       purchaseDate = ?, engine = ?, gearbox = ?, displacementCc = ?, powerHp = ?, torqueNm = ?, enginePhotoUri = ?, wheelSize = ?,
       chassisNumber = ?, engineNumber = ?, licenseExpiry = ? WHERE id = ?`,
    [
      v.make, v.model, v.year, v.nickname, v.photoUri, v.plate, v.vin, v.currentMileage,
      v.purchaseDate, v.engine, v.gearbox, v.displacementCc, v.powerHp, v.torqueNm, v.enginePhotoUri, v.wheelSize,
      v.chassisNumber, v.engineNumber, v.licenseExpiry, v.id,
    ]
  );
}

/** SQLite cascades every child row: services, reminders, issues, notes, mileage, fuel, fluids. */
export async function deleteVehicle(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM vehicles WHERE id = ?', [id]);
}

// Service records -------------------------------------------------------------

export async function listServices(): Promise<ServiceRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ServiceRow>('SELECT * FROM service_records ORDER BY date DESC');
  return rows.map(mapService);
}

export async function getService(id: string): Promise<ServiceRecord | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<ServiceRow>('SELECT * FROM service_records WHERE id = ?', [id]);
  return row ? mapService(row) : null;
}

export async function insertService(s: ServiceRecord): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO service_records (id, vehicleId, type, customLabel, date, mileage, cost, shop, notes, photoUris)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [s.id, s.vehicleId, s.type, s.customLabel, s.date, s.mileage, s.cost, s.shop, s.notes, JSON.stringify(s.photoUris)]
  );
}

export async function updateService(s: ServiceRecord): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE service_records SET type = ?, customLabel = ?, date = ?, mileage = ?, cost = ?, shop = ?, notes = ?, photoUris = ? WHERE id = ?`,
    [s.type, s.customLabel, s.date, s.mileage, s.cost, s.shop, s.notes, JSON.stringify(s.photoUris), s.id]
  );
}

export async function deleteService(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM service_records WHERE id = ?', [id]);
}

/**
 * issues.resolvedByServiceId is a plain column with no REFERENCES clause, so
 * SQLite will not clear it when the service goes. Deleting a service must call
 * this or the issue rehydrates pointing at a record that no longer exists.
 */
export async function clearResolvedByService(serviceId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE issues SET resolvedByServiceId = NULL WHERE resolvedByServiceId = ?', [
    serviceId,
  ]);
}

// Reminder rules ---------------------------------------------------------------

export async function listReminders(): Promise<ReminderRule[]> {
  const db = await getDb();
  return db.getAllAsync<ReminderRule>('SELECT * FROM reminder_rules');
}

export async function getReminder(id: string): Promise<ReminderRule | null> {
  const db = await getDb();
  return (await db.getFirstAsync<ReminderRule>('SELECT * FROM reminder_rules WHERE id = ?', [id])) ?? null;
}

export async function insertReminder(r: ReminderRule): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO reminder_rules (id, vehicleId, serviceType, customLabel, mileageInterval, timeIntervalDays, lastDoneMileage, lastDoneDate)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [r.id, r.vehicleId, r.serviceType, r.customLabel, r.mileageInterval, r.timeIntervalDays, r.lastDoneMileage, r.lastDoneDate]
  );
}

export async function updateReminder(r: ReminderRule): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE reminder_rules SET serviceType = ?, customLabel = ?, mileageInterval = ?, timeIntervalDays = ?, lastDoneMileage = ?, lastDoneDate = ? WHERE id = ?`,
    [r.serviceType, r.customLabel, r.mileageInterval, r.timeIntervalDays, r.lastDoneMileage, r.lastDoneDate, r.id]
  );
}

export async function deleteReminder(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM reminder_rules WHERE id = ?', [id]);
}

// Issues -----------------------------------------------------------------------

export async function listIssues(): Promise<Issue[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<IssueRow>('SELECT * FROM issues ORDER BY createdAt DESC');
  return rows.map(mapIssue);
}

export async function getIssue(id: string): Promise<Issue | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<IssueRow>('SELECT * FROM issues WHERE id = ?', [id]);
  return row ? mapIssue(row) : null;
}

export async function insertIssue(i: Issue): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO issues (id, vehicleId, title, description, severity, status, photoUris, createdAt, resolvedByServiceId, resolvedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [i.id, i.vehicleId, i.title, i.description, i.severity, i.status, JSON.stringify(i.photoUris), i.createdAt, i.resolvedByServiceId, i.resolvedAt]
  );
}

export async function updateIssue(i: Issue): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE issues SET title = ?, description = ?, severity = ?, status = ?, photoUris = ?, resolvedByServiceId = ?, resolvedAt = ? WHERE id = ?`,
    [i.title, i.description, i.severity, i.status, JSON.stringify(i.photoUris), i.resolvedByServiceId, i.resolvedAt, i.id]
  );
}

export async function deleteIssue(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM issues WHERE id = ?', [id]);
}

// Notes -------------------------------------------------------------------------

export async function listNotes(): Promise<Note[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<NoteRow>('SELECT * FROM notes ORDER BY updatedAt DESC');
  return rows.map(mapNote);
}

export async function getNote(id: string): Promise<Note | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<NoteRow>('SELECT * FROM notes WHERE id = ?', [id]);
  return row ? mapNote(row) : null;
}

export async function insertNote(n: Note): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO notes (id, vehicleId, body, pinned, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
    [n.id, n.vehicleId, n.body, n.pinned ? 1 : 0, n.createdAt, n.updatedAt]
  );
}

export async function updateNote(n: Note): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE notes SET body = ?, pinned = ?, updatedAt = ? WHERE id = ?`,
    [n.body, n.pinned ? 1 : 0, n.updatedAt, n.id]
  );
}

export async function deleteNote(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
}

// Mileage logs --------------------------------------------------------------------

export async function listMileageLogs(): Promise<MileageLog[]> {
  const db = await getDb();
  return db.getAllAsync<MileageLog>('SELECT * FROM mileage_logs ORDER BY date DESC');
}

export async function getMileageLog(id: string): Promise<MileageLog | null> {
  const db = await getDb();
  return (await db.getFirstAsync<MileageLog>('SELECT * FROM mileage_logs WHERE id = ?', [id])) ?? null;
}

export async function insertMileageLog(m: MileageLog): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO mileage_logs (id, vehicleId, mileage, date) VALUES (?, ?, ?, ?)`,
    [m.id, m.vehicleId, m.mileage, m.date]
  );
}

export async function deleteMileageLog(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM mileage_logs WHERE id = ?', [id]);
}

// Fuel logs -----------------------------------------------------------------------

export async function listFuelLogs(): Promise<FuelLog[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<FuelRow>('SELECT * FROM fuel_logs ORDER BY date DESC');
  return rows.map(mapFuel);
}

export async function insertFuelLog(l: FuelLog): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO fuel_logs (id, vehicleId, date, mileage, grade, cost, pricePerLiter, filledTank)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [l.id, l.vehicleId, l.date, l.mileage, l.grade, l.cost, l.pricePerLiter, l.filledTank ? 1 : 0]
  );
}

export async function updateFuelLog(l: FuelLog): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE fuel_logs SET date = ?, mileage = ?, grade = ?, cost = ?, pricePerLiter = ?, filledTank = ? WHERE id = ?`,
    [l.date, l.mileage, l.grade, l.cost, l.pricePerLiter, l.filledTank ? 1 : 0, l.id]
  );
}

export async function deleteFuelLog(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM fuel_logs WHERE id = ?', [id]);
}

// Fluids --------------------------------------------------------------------------

const INSERT_FLUID = `INSERT INTO fluids (id, vehicleId, type, customLabel, brand, grade, liters, notes)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

const fluidValues = (l: Fluid) => [
  l.id, l.vehicleId, l.type, l.customLabel, l.brand, l.grade, l.liters, l.notes,
];

export async function listFluids(): Promise<Fluid[]> {
  const db = await getDb();
  return db.getAllAsync<Fluid>('SELECT * FROM fluids');
}

export async function insertFluid(l: Fluid): Promise<void> {
  const db = await getDb();
  await db.runAsync(INSERT_FLUID, fluidValues(l));
}

export async function updateFluid(l: Fluid): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE fluids SET type = ?, customLabel = ?, brand = ?, grade = ?, liters = ?, notes = ? WHERE id = ?`,
    [l.type, l.customLabel, l.brand, l.grade, l.liters, l.notes, l.id]
  );
}

export async function deleteFluid(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM fluids WHERE id = ?', [id]);
}

// Settings and app meta (shared key-value table) --------------------------------

const SETTING_KEYS: (keyof Settings)[] = ['theme', 'unit', 'currency', 'carImageKey', 'language', 'ownershipUnit'];

export async function readSettings(): Promise<Partial<Settings>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    `SELECT * FROM settings WHERE key IN (${SETTING_KEYS.map(() => '?').join(', ')})`,
    SETTING_KEYS
  );
  const out: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      out[row.key] = JSON.parse(row.value);
    } catch {
      // Skip unreadable values; defaults cover them.
    }
  }
  return out as Partial<Settings>;
}

export async function writeSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, JSON.stringify(value)]
  );
}

export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
    `meta:${key}`,
  ]);
  return row ? row.value : null;
}

export async function setMeta(key: string, value: string | null): Promise<void> {
  const db = await getDb();
  if (value === null) {
    await db.runAsync('DELETE FROM settings WHERE key = ?', [`meta:${key}`]);
  } else {
    await db.runAsync(
      `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [`meta:${key}`, value]
    );
  }
}

// Restore -------------------------------------------------------------------------

/** Everything a backup file puts back into the database, already parsed. */
export interface GarageContents {
  vehicles: Vehicle[];
  services: ServiceRecord[];
  reminders: ReminderRule[];
  issues: Issue[];
  notes: Note[];
  mileageLogs: MileageLog[];
  fuelLogs: FuelLog[];
  fluids: Fluid[];
}

/**
 * Swaps the entire garage for the contents of a backup, in one transaction.
 *
 * Restoring replaces. The file is the garage once this returns, and whatever
 * was on the phone before it is gone. That is the contract the confirmation
 * states and the one the word "restore" promises. Merging instead would
 * quietly resurrect every car and every record deleted since the backup was
 * taken, and nothing in the file says which rows those were.
 *
 * One exclusive transaction, so a restore that fails halfway leaves the old
 * garage exactly as it was rather than half of each. Preferences are written
 * separately by the caller: they are not rows, and a restore that failed
 * should not have quietly changed somebody's theme on the way past.
 *
 * Insert order follows the foreign keys: cars first, then everything hanging
 * off them. A child naming a car the file does not carry is dropped rather
 * than left to abort a whole restore over one unreadable row.
 */
export async function replaceGarage(next: GarageContents): Promise<void> {
  const db = await getDb();
  const keep = new Set(next.vehicles.map((v) => v.id));
  const owned = <T extends { vehicleId: string }>(rows: T[]): T[] =>
    rows.filter((r) => keep.has(r.vehicleId));

  await db.withExclusiveTransactionAsync(async (txn) => {
    // Children first, though the cascade would take them anyway: this reads in
    // the same order as the inserts below, which is the order that matters.
    await txn.execAsync(`
      DELETE FROM fluids;
      DELETE FROM fuel_logs;
      DELETE FROM mileage_logs;
      DELETE FROM notes;
      DELETE FROM issues;
      DELETE FROM reminder_rules;
      DELETE FROM service_records;
      DELETE FROM vehicles;
      DELETE FROM settings WHERE key = 'meta:activeVehicleId';
    `);

    for (const v of next.vehicles) {
      await txn.runAsync(INSERT_VEHICLE, vehicleValues(v));
    }
    for (const s of owned(next.services)) {
      await txn.runAsync(
        `INSERT INTO service_records (id, vehicleId, type, customLabel, date, mileage, cost, shop, notes, photoUris)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [s.id, s.vehicleId, s.type, s.customLabel, s.date, s.mileage, s.cost, s.shop, s.notes, JSON.stringify(s.photoUris)]
      );
    }
    for (const r of owned(next.reminders)) {
      await txn.runAsync(
        `INSERT INTO reminder_rules (id, vehicleId, serviceType, customLabel, mileageInterval, timeIntervalDays, lastDoneMileage, lastDoneDate)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [r.id, r.vehicleId, r.serviceType, r.customLabel, r.mileageInterval, r.timeIntervalDays, r.lastDoneMileage, r.lastDoneDate]
      );
    }
    for (const i of owned(next.issues)) {
      await txn.runAsync(
        `INSERT INTO issues (id, vehicleId, title, description, severity, status, photoUris, createdAt, resolvedByServiceId, resolvedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [i.id, i.vehicleId, i.title, i.description, i.severity, i.status, JSON.stringify(i.photoUris), i.createdAt, i.resolvedByServiceId, i.resolvedAt]
      );
    }
    for (const n of owned(next.notes)) {
      await txn.runAsync(
        `INSERT INTO notes (id, vehicleId, body, pinned, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
        [n.id, n.vehicleId, n.body, n.pinned ? 1 : 0, n.createdAt, n.updatedAt]
      );
    }
    for (const m of owned(next.mileageLogs)) {
      await txn.runAsync(
        `INSERT INTO mileage_logs (id, vehicleId, mileage, date) VALUES (?, ?, ?, ?)`,
        [m.id, m.vehicleId, m.mileage, m.date]
      );
    }
    for (const l of owned(next.fuelLogs)) {
      await txn.runAsync(
        `INSERT INTO fuel_logs (id, vehicleId, date, mileage, grade, cost, pricePerLiter, filledTank)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [l.id, l.vehicleId, l.date, l.mileage, l.grade, l.cost, l.pricePerLiter, l.filledTank ? 1 : 0]
      );
    }
    for (const l of owned(next.fluids)) await txn.runAsync(INSERT_FLUID, fluidValues(l));
  });
}
