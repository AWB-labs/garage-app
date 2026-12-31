import * as SQLite from 'expo-sqlite';

/**
 * The whole garage, in one SQLite file on the phone.
 *
 * Where that file sits is not an implementation detail, it is the backup
 * story. `openDatabaseAsync` with no directory uses expo-sqlite's
 * `defaultDatabaseDirectory`, which on iOS is
 * `appContext.config.documentDirectory + "/SQLite"` (see
 * `expo-sqlite/ios/SQLiteModule.swift`), and that document directory is
 * `NSDocumentDirectory` (`expo-modules-core/ios/Core/AppContextConfig.swift`).
 * iOS includes `Documents/` in the device's iCloud backup unless a file is
 * explicitly excluded, and nothing here excludes anything. Photos land in
 * `Documents/photos` through `src/lib/photos.ts`, the same tree.
 *
 * So: garage.db and every attached photo ride along in the phone's normal
 * iCloud backup and come back when somebody restores a new phone from it. Do
 * not move either one to `Paths.cache`, and do not pass a `directory` here,
 * without understanding that it takes them out of the backup.
 *
 * That covers a restore. It does not cover moving between an iPhone and an
 * Android, or somebody who sets a new phone up fresh, so the readable backup
 * file in `src/lib/backup.ts` is the other half and is the one a person can
 * actually hold.
 */

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Single shared connection. WAL + foreign keys, migrations gated on user_version. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) dbPromise = open();
  return dbPromise;
}

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('garage.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}

/**
 * Folds the write-ahead log back into garage.db and truncates it.
 *
 * Under WAL a committed write can live in `garage.db-wal` for a long time, and
 * the main file on its own is then behind. Both files are in the backup, so a
 * restore is correct either way, but the window where the database is spread
 * across two files is exactly the window a backup or a file copy runs in.
 * Called when the app goes to the background and before a backup is written,
 * which is cheap and makes the file on disk the whole truth.
 */
export async function checkpoint(): Promise<void> {
  const db = await getDb();
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
}

const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS vehicles (
    id TEXT PRIMARY KEY NOT NULL,
    make TEXT NOT NULL,
    model TEXT NOT NULL,
    year INTEGER NOT NULL,
    nickname TEXT,
    photoUri TEXT,
    plate TEXT,
    vin TEXT,
    currentMileage INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS service_records (
    id TEXT PRIMARY KEY NOT NULL,
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    customLabel TEXT,
    date TEXT NOT NULL,
    mileage INTEGER NOT NULL,
    cost REAL,
    shop TEXT,
    notes TEXT,
    photoUris TEXT NOT NULL DEFAULT '[]'
  );
  CREATE TABLE IF NOT EXISTS reminder_rules (
    id TEXT PRIMARY KEY NOT NULL,
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    serviceType TEXT NOT NULL,
    customLabel TEXT,
    mileageInterval INTEGER,
    timeIntervalDays INTEGER,
    lastDoneMileage INTEGER,
    lastDoneDate TEXT
  );
  CREATE TABLE IF NOT EXISTS issues (
    id TEXT PRIMARY KEY NOT NULL,
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    severity TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    photoUris TEXT NOT NULL DEFAULT '[]',
    createdAt TEXT NOT NULL,
    resolvedByServiceId TEXT,
    resolvedAt TEXT
  );
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY NOT NULL,
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS mileage_logs (
    id TEXT PRIMARY KEY NOT NULL,
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    mileage INTEGER NOT NULL,
    date TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_services_vehicle ON service_records(vehicleId);
  CREATE INDEX IF NOT EXISTS idx_reminders_vehicle ON reminder_rules(vehicleId);
  CREATE INDEX IF NOT EXISTS idx_issues_vehicle ON issues(vehicleId);
  CREATE INDEX IF NOT EXISTS idx_notes_vehicle ON notes(vehicleId);
  CREATE INDEX IF NOT EXISTS idx_mileage_vehicle ON mileage_logs(vehicleId);
  `,
  // Sync. Everything here is local bookkeeping and never leaves the phone.
  `
  -- One pending entry per row, not a log of every edit: the unique index below
  -- collapses repeated edits onto the entry that is already queued, which
  -- keeps the queue small and holds each row at its original position. The
  -- engine pushes by table first and sequence second, so a car always reaches
  -- the server before the service records that reference it. Replacing the
  -- upsert with delete-then-insert would break the ordering half of that.
  CREATE TABLE IF NOT EXISTS sync_outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    tableName TEXT NOT NULL,
    rowId TEXT NOT NULL,
    op TEXT NOT NULL,
    queuedAt TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_outbox_row ON sync_outbox(tableName, rowId);

  -- Pull cursors and the id of the account the local data belongs to.
  CREATE TABLE IF NOT EXISTS sync_state (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  -- Cars known to exist on the server. A car that is in here but no longer
  -- comes back from the membership pull is one this account lost access to,
  -- so it is removed locally. Without this table there is no way to tell that
  -- case apart from a car created offline that has never been pushed.
  CREATE TABLE IF NOT EXISTS synced_vehicles (
    vehicleId TEXT PRIMARY KEY NOT NULL
  );

  -- My access level for this car. Cars that predate sync are mine.
  ALTER TABLE vehicles ADD COLUMN role TEXT NOT NULL DEFAULT 'owner';
  `,
  // Attribution: who added each log entry, and the people to resolve those
  // ids against. Nullable everywhere, because a garage of one never fills it
  // in and rows that predate this migration have no answer.
  `
  ALTER TABLE service_records ADD COLUMN createdBy TEXT;
  ALTER TABLE issues ADD COLUMN createdBy TEXT;
  ALTER TABLE notes ADD COLUMN createdBy TEXT;
  ALTER TABLE mileage_logs ADD COLUMN createdBy TEXT;

  -- Everybody who can see a car this phone can see, mirrored so a shared car
  -- reads the same offline as online. Rows arrive whole from the membership
  -- pull and are replaced wholesale, so there is no updatedAt and nothing to
  -- reconcile: the server is the only writer.
  CREATE TABLE IF NOT EXISTS vehicle_members (
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    userId TEXT NOT NULL,
    role TEXT NOT NULL,
    PRIMARY KEY (vehicleId, userId)
  );

  -- Names for those ids. Kept in its own table rather than denormalized onto
  -- the membership row because a service record can outlive the membership
  -- that produced it: somebody who logged an oil change and later left the car
  -- still has to render as a name and not as a uuid.
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY NOT NULL,
    email TEXT NOT NULL,
    displayName TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_members_vehicle ON vehicle_members(vehicleId);
  `,
  // Garage is local only again. Everything migrations 2 and 3 added existed to
  // serve a server, and with the server gone it is all dead weight that still
  // has to be read past on every `SELECT *`.
  //
  // Migrations 2 and 3 are left standing above rather than edited away. A
  // phone that already ran them is at user_version 3 and would never see an
  // edit, and a fresh install has to arrive at the same schema as an upgraded
  // one or the two diverge forever. So they still build the tables, and this
  // one takes them down.
  //
  // DROP COLUMN is SQLite 3.35 and up, which is comfortably below what
  // expo-sqlite bundles. It is refused for a column an index, view, trigger or
  // foreign key mentions: `role` and the four `createdBy` columns are named by
  // none of those, and idx_members_vehicle goes with its own table.
  `
  DROP TABLE IF EXISTS sync_outbox;
  DROP TABLE IF EXISTS sync_state;
  DROP TABLE IF EXISTS synced_vehicles;
  DROP TABLE IF EXISTS vehicle_members;
  DROP TABLE IF EXISTS profiles;

  ALTER TABLE vehicles DROP COLUMN role;
  ALTER TABLE service_records DROP COLUMN createdBy;
  ALTER TABLE issues DROP COLUMN createdBy;
  ALTER TABLE notes DROP COLUMN createdBy;
  ALTER TABLE mileage_logs DROP COLUMN createdBy;
  `,
  // Fuel. Litres are not a column: they are cost over pricePerLiter, which is
  // what the pump prints, and a stored copy could only ever disagree with the
  // two numbers it came from. The column is `filledTank` rather than `full`
  // because FULL is a keyword in SQLite's join grammar.
  `
  CREATE TABLE IF NOT EXISTS fuel_logs (
    id TEXT PRIMARY KEY NOT NULL,
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    mileage INTEGER NOT NULL,
    grade TEXT NOT NULL,
    cost REAL NOT NULL,
    pricePerLiter REAL NOT NULL,
    filledTank INTEGER NOT NULL DEFAULT 1
  );
  CREATE INDEX IF NOT EXISTS idx_fuel_vehicle ON fuel_logs(vehicleId);
  `,
  // My car. A fluid holds no change interval: that is a reminder rule, found by
  // type, so there is one place that says when and one thing that nags.
  `
  ALTER TABLE vehicles ADD COLUMN purchaseDate TEXT;
  ALTER TABLE vehicles ADD COLUMN engine TEXT;
  ALTER TABLE vehicles ADD COLUMN gearbox TEXT;
  ALTER TABLE vehicles ADD COLUMN displacementCc INTEGER;
  ALTER TABLE vehicles ADD COLUMN powerHp INTEGER;
  ALTER TABLE vehicles ADD COLUMN torqueNm INTEGER;
  ALTER TABLE vehicles ADD COLUMN enginePhotoUri TEXT;

  CREATE TABLE IF NOT EXISTS fluids (
    id TEXT PRIMARY KEY NOT NULL,
    vehicleId TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    customLabel TEXT,
    brand TEXT,
    grade TEXT,
    liters REAL,
    notes TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_fluids_vehicle ON fluids(vehicleId);
  `,
  // The first migration shipped over the air, so additive or nothing: a rolled
  // back update leaves this column under code that has never heard of it.
  `
  ALTER TABLE vehicles ADD COLUMN wheelSize TEXT;
  `,
  // The numbers on the car's papers. Shipped over the air, so additive too.
  `
  ALTER TABLE vehicles ADD COLUMN chassisNumber TEXT;
  ALTER TABLE vehicles ADD COLUMN engineNumber TEXT;
  `,
  // Its own entry: the one above had already gone out over the air.
  `
  ALTER TABLE vehicles ADD COLUMN licenseExpiry TEXT;
  `,
];

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(sql);
      await txn.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
