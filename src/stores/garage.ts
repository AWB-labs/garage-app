import { create } from 'zustand';

import * as dao from '@/db/dao';
import { sweepPhotos, type StagedBackup } from '@/lib/backup';
import { fluidRule } from '@/lib/fluids';
import { newId } from '@/lib/id';
import type {
  Fluid,
  FuelGrade,
  FuelLog,
  Issue,
  IssueSeverity,
  MileageLog,
  Note,
  ReminderRule,
  ServiceRecord,
  ServiceType,
  Vehicle,
} from '@/lib/types';
import { EMPTY_DETAILS } from '@/lib/types';
import { useSettingsStore } from './settings';

export interface VehicleInput {
  make: string;
  model: string;
  year: number;
  nickname: string | null;
  photoUri: string | null;
  plate: string | null;
  vin: string | null;
  currentMileage: number;
}

export interface ServiceInput {
  vehicleId: string;
  type: ServiceType;
  customLabel: string | null;
  date: string;
  mileage: number;
  cost: number | null;
  shop: string | null;
  notes: string | null;
  photoUris: string[];
  /** When set, marks this issue fixed by the new service. */
  resolvesIssueId?: string | null;
}

export interface ReminderInput {
  vehicleId: string;
  serviceType: ServiceType;
  customLabel: string | null;
  mileageInterval: number | null;
  timeIntervalDays: number | null;
  lastDoneMileage: number | null;
  lastDoneDate: string | null;
}

export interface IssueInput {
  vehicleId: string;
  title: string;
  description: string;
  severity: IssueSeverity;
  photoUris: string[];
}

export interface FuelInput {
  vehicleId: string;
  date: string;
  mileage: number;
  grade: FuelGrade;
  cost: number;
  pricePerLiter: number;
  filledTank: boolean;
}

/** A fluid as the sheet hands it over. No id on a new one. */
export type FluidInput = Omit<Fluid, 'id'> & { id?: string };

export type RuleInterval = Pick<ReminderRule, 'mileageInterval' | 'timeIntervalDays'>;

interface GarageState {
  hydrated: boolean;
  vehicles: Vehicle[];
  activeVehicleId: string | null;
  services: ServiceRecord[];
  reminders: ReminderRule[];
  issues: Issue[];
  notes: Note[];
  mileageLogs: MileageLog[];
  fuelLogs: FuelLog[];
  fluids: Fluid[];

  hydrate: () => Promise<void>;
  /** Re-reads SQLite after something outside the store changed it. */
  reloadFromDb: () => Promise<void>;
  /**
   * Swaps the whole garage for a restored backup, photos already on disk.
   * Everything currently here goes: see `replaceGarage` in the DAO.
   */
  restore: (staged: StagedBackup) => Promise<void>;

  addVehicle: (input: VehicleInput) => Promise<Vehicle>;
  updateVehicle: (vehicle: Vehicle) => Promise<void>;
  deleteVehicle: (id: string) => Promise<void>;
  setActiveVehicle: (id: string) => void;

  logService: (input: ServiceInput) => Promise<ServiceRecord>;
  updateService: (service: ServiceRecord) => Promise<void>;
  deleteService: (id: string) => Promise<void>;

  addReminder: (input: ReminderInput) => Promise<ReminderRule>;
  updateReminder: (rule: ReminderRule) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;

  reportIssue: (input: IssueInput) => Promise<Issue>;
  updateIssue: (issue: Issue) => Promise<void>;
  resolveIssue: (issueId: string, serviceId: string | null) => Promise<void>;
  deleteIssue: (id: string) => Promise<void>;

  addNote: (vehicleId: string, body: string) => Promise<Note>;
  updateNote: (id: string, body: string) => Promise<void>;
  togglePinNote: (id: string) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;

  logMileage: (vehicleId: string, mileage: number, date?: string) => Promise<void>;

  logFuel: (input: FuelInput) => Promise<FuelLog>;
  updateFuel: (log: FuelLog) => Promise<void>;
  deleteFuel: (id: string) => Promise<void>;

  /**
   * Saves a fluid and the rule for changing it. The rule lives as a reminder:
   * created, updated or removed to match `every`, so Service nags about it.
   */
  saveFluid: (input: FluidInput, every: RuleInterval) => Promise<void>;
  /** Removes the fluid only. Its reminder stays, and shows among the rules. */
  deleteFluid: (id: string) => Promise<void>;
}

/**
 * Removes the demo car left behind by an install that ran the seeded build,
 * and only that car: it is found through `meta:seedVehicleId`, the marker the
 * seed wrote, so a real car can never be caught by it.
 *
 * Still here because phones that ran that build are still out there. It costs
 * one `SELECT` on a key that is almost never set.
 */
export async function dropDemoVehicle(): Promise<void> {
  const seedVehicleId = await dao.getMeta('seedVehicleId');
  if (!seedVehicleId) return;
  await dao.deleteVehicle(seedVehicleId);
  await dao.setMeta('seedVehicleId', null);
  await dao.setMeta('seeded', null);
  const remaining = await dao.listVehicles();
  await dao.setMeta('activeVehicleId', remaining[0]?.id ?? null);
}

/**
 * SQLite is the source of truth. This store hydrates once behind the splash,
 * then every mutation writes to the DAO first and mirrors the change in
 * memory. Components never touch the database directly.
 */
export const useGarageStore = create<GarageState>((set, get) => {
  /**
   * Takes a car and everything hanging off it out of memory. SQLite has
   * already cascaded the children by the time this runs, so this only mirrors
   * what the database has done.
   */
  const forget = (id: string): void => {
    set((s) => {
      const vehicles = s.vehicles.filter((v) => v.id !== id);
      const activeVehicleId = s.activeVehicleId === id ? (vehicles[0]?.id ?? null) : s.activeVehicleId;
      void dao.setMeta('activeVehicleId', activeVehicleId);
      return {
        vehicles,
        activeVehicleId,
        services: s.services.filter((r) => r.vehicleId !== id),
        reminders: s.reminders.filter((r) => r.vehicleId !== id),
        issues: s.issues.filter((r) => r.vehicleId !== id),
        notes: s.notes.filter((r) => r.vehicleId !== id),
        mileageLogs: s.mileageLogs.filter((r) => r.vehicleId !== id),
        fuelLogs: s.fuelLogs.filter((r) => r.vehicleId !== id),
        fluids: s.fluids.filter((r) => r.vehicleId !== id),
      };
    });
  };

  /** The odometer can only move forward, whatever kind of record read it. */
  const advanceOdometer = async (vehicleId: string, mileage: number): Promise<void> => {
    const vehicle = get().vehicles.find((v) => v.id === vehicleId);
    if (vehicle && mileage > vehicle.currentMileage) {
      await get().updateVehicle({ ...vehicle, currentMileage: mileage });
    }
  };

  /**
   * Reminder anchors are derived from the service history, never stamped from
   * whatever was just written: back-dating, editing or deleting a record has to
   * move the anchor onto whatever service actually satisfies the rule now. A
   * rule with no matching service keeps the anchor it was created with: a rule
   * can be added for work done before the app was, with no record behind it.
   */
  const reanchorReminders = async (vehicleId: string): Promise<void> => {
    const { services, reminders } = get();
    const history = services.filter((s) => s.vehicleId === vehicleId);
    const updates: ReminderRule[] = [];

    for (const rule of reminders) {
      if (rule.vehicleId !== vehicleId) continue;
      const matching = history.filter(
        (s) =>
          s.type === rule.serviceType &&
          (rule.serviceType !== 'custom' || s.customLabel === rule.customLabel)
      );
      if (matching.length === 0) continue;

      const newest = matching.reduce((best, s) => {
        const delta = new Date(s.date).getTime() - new Date(best.date).getTime();
        if (delta !== 0) return delta > 0 ? s : best;
        return s.mileage > best.mileage ? s : best;
      });
      if (rule.lastDoneMileage === newest.mileage && rule.lastDoneDate === newest.date) continue;
      updates.push({ ...rule, lastDoneMileage: newest.mileage, lastDoneDate: newest.date });
    }

    if (updates.length === 0) return;
    for (const rule of updates) await dao.updateReminder(rule);
    const byId = new Map(updates.map((r) => [r.id, r]));
    set((s) => ({ reminders: s.reminders.map((r) => byId.get(r.id) ?? r) }));
  };

  return {
    hydrated: false,
    vehicles: [],
    activeVehicleId: null,
    services: [],
    reminders: [],
    issues: [],
    notes: [],
    mileageLogs: [],
    fuelLogs: [],
    fluids: [],

    hydrate: async () => {
      // Nothing is ever seeded: a garage starts empty and the first car is the
      // one the person adds. Phones that ran the old build still hold the demo
      // BMW, so it is dropped here, once, before anything reads the tables.
      await dropDemoVehicle();
      const [vehicles, services, reminders, issues, notes, mileageLogs, fuelLogs, fluids, storedActive] =
        await Promise.all([
          dao.listVehicles(),
          dao.listServices(),
          dao.listReminders(),
          dao.listIssues(),
          dao.listNotes(),
          dao.listMileageLogs(),
          dao.listFuelLogs(),
          dao.listFluids(),
          dao.getMeta('activeVehicleId'),
        ]);
      const activeVehicleId =
        storedActive && vehicles.some((v) => v.id === storedActive)
          ? storedActive
          : (vehicles[0]?.id ?? null);
      set({
        hydrated: true,
        vehicles,
        services,
        reminders,
        issues,
        notes,
        mileageLogs,
        fuelLogs,
        fluids,
        activeVehicleId,
      });
    },

    reloadFromDb: async () => {
      const [vehicles, services, reminders, issues, notes, mileageLogs, fuelLogs, fluids] = await Promise.all([
        dao.listVehicles(),
        dao.listServices(),
        dao.listReminders(),
        dao.listIssues(),
        dao.listNotes(),
        dao.listMileageLogs(),
        dao.listFuelLogs(),
        dao.listFluids(),
      ]);
      set((s) => {
        // A restore can take the active car away: the backup need not contain
        // the car this phone happened to be looking at.
        const active =
          s.activeVehicleId && vehicles.some((v) => v.id === s.activeVehicleId)
            ? s.activeVehicleId
            : (vehicles[0]?.id ?? null);
        if (active !== s.activeVehicleId) void dao.setMeta('activeVehicleId', active);
        return {
          vehicles,
          services,
          reminders,
          issues,
          notes,
          mileageLogs,
          fuelLogs,
          fluids,
          activeVehicleId: active,
        };
      });
    },

    /**
     * The swap, in the order that makes a failure survivable.
     *
     * The rows go in first, in one transaction: until it commits the old
     * garage is still whole and still on screen. Only then are the photos
     * nothing points at any more swept, and only then are the preferences
     * written, because a restore that threw should not have quietly changed
     * somebody's units on its way out.
     */
    restore: async (staged) => {
      await dao.replaceGarage(staged.contents);
      sweepPhotos(staged.contents);
      if (staged.settings) await useSettingsStore.getState().applyAll(staged.settings);
      await get().reloadFromDb();
    },

    addVehicle: async (input) => {
      const vehicle: Vehicle = {
        ...EMPTY_DETAILS,
        ...input,
        id: newId(),
        createdAt: new Date().toISOString(),
      };
      await dao.insertVehicle(vehicle);
      set((s) => ({ vehicles: [...s.vehicles, vehicle], activeVehicleId: vehicle.id }));
      void dao.setMeta('activeVehicleId', vehicle.id);
      return vehicle;
    },

    updateVehicle: async (vehicle) => {
      await dao.updateVehicle(vehicle);
      set((s) => ({ vehicles: s.vehicles.map((v) => (v.id === vehicle.id ? vehicle : v)) }));
    },

    deleteVehicle: async (id) => {
      await dao.deleteVehicle(id);
      forget(id);
    },

    setActiveVehicle: (id) => {
      set({ activeVehicleId: id });
      void dao.setMeta('activeVehicleId', id);
    },

    logService: async (input) => {
      const { resolvesIssueId, ...fields } = input;
      const service: ServiceRecord = { ...fields, id: newId() };
      await dao.insertService(service);
      set((s) => ({ services: [service, ...s.services] }));

      await reanchorReminders(service.vehicleId);

      await advanceOdometer(service.vehicleId, service.mileage);

      if (resolvesIssueId) {
        await get().resolveIssue(resolvesIssueId, service.id);
      }
      return service;
    },

    updateService: async (service) => {
      await dao.updateService(service);
      set((s) => ({ services: s.services.map((r) => (r.id === service.id ? service : r)) }));
      // The edit may have changed type, label, date or mileage, so every rule of
      // the vehicle is re-derived, not just the one this record used to satisfy.
      await reanchorReminders(service.vehicleId);
    },

    deleteService: async (id) => {
      const service = get().services.find((r) => r.id === id);
      // issues.resolvedByServiceId has no foreign key, so the unlink is persisted
      // by hand or the issue rehydrates pointing at a deleted record. Unlink
      // first: a failure between the two statements can then never dangle.
      await dao.clearResolvedByService(id);
      await dao.deleteService(id);
      set((s) => ({
        services: s.services.filter((r) => r.id !== id),
        issues: s.issues.map((i) =>
          i.resolvedByServiceId === id ? { ...i, resolvedByServiceId: null } : i
        ),
      }));
      if (service) await reanchorReminders(service.vehicleId);
    },

    addReminder: async (input) => {
      const rule: ReminderRule = { ...input, id: newId() };
      await dao.insertReminder(rule);
      set((s) => ({ reminders: [...s.reminders, rule] }));
      // The sheet stamps "now" for work with no record behind it. When there is a
      // record, the rule counts from that instead, which is what the sheet says.
      await reanchorReminders(rule.vehicleId);
      return rule;
    },

    updateReminder: async (rule) => {
      await dao.updateReminder(rule);
      set((s) => ({ reminders: s.reminders.map((r) => (r.id === rule.id ? rule : r)) }));
    },

    deleteReminder: async (id) => {
      await dao.deleteReminder(id);
      set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) }));
    },

    reportIssue: async (input) => {
      const issue: Issue = {
        ...input,
        id: newId(),
        status: 'open',
        createdAt: new Date().toISOString(),
        resolvedByServiceId: null,
        resolvedAt: null,
      };
      await dao.insertIssue(issue);
      set((s) => ({ issues: [issue, ...s.issues] }));
      return issue;
    },

    updateIssue: async (issue) => {
      await dao.updateIssue(issue);
      set((s) => ({ issues: s.issues.map((i) => (i.id === issue.id ? issue : i)) }));
    },

    resolveIssue: async (issueId, serviceId) => {
      const issue = get().issues.find((i) => i.id === issueId);
      if (!issue) return;
      const fixed: Issue = {
        ...issue,
        status: 'fixed',
        resolvedByServiceId: serviceId,
        resolvedAt: new Date().toISOString(),
      };
      await dao.updateIssue(fixed);
      set((s) => ({ issues: s.issues.map((i) => (i.id === issueId ? fixed : i)) }));
    },

    deleteIssue: async (id) => {
      await dao.deleteIssue(id);
      set((s) => ({ issues: s.issues.filter((i) => i.id !== id) }));
    },

    addNote: async (vehicleId, body) => {
      const now = new Date().toISOString();
      const note: Note = {
        id: newId(),
        vehicleId,
        body,
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      await dao.insertNote(note);
      set((s) => ({ notes: [note, ...s.notes] }));
      return note;
    },

    updateNote: async (id, body) => {
      const note = get().notes.find((n) => n.id === id);
      if (!note) return;
      const updated: Note = { ...note, body, updatedAt: new Date().toISOString() };
      await dao.updateNote(updated);
      set((s) => ({ notes: s.notes.map((n) => (n.id === id ? updated : n)) }));
    },

    togglePinNote: async (id) => {
      const note = get().notes.find((n) => n.id === id);
      if (!note) return;
      const updated: Note = { ...note, pinned: !note.pinned, updatedAt: new Date().toISOString() };
      await dao.updateNote(updated);
      set((s) => ({ notes: s.notes.map((n) => (n.id === id ? updated : n)) }));
    },

    deleteNote: async (id) => {
      await dao.deleteNote(id);
      set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
    },

    logMileage: async (vehicleId, mileage, date) => {
      const log: MileageLog = {
        id: newId(),
        vehicleId,
        mileage,
        date: date ?? new Date().toISOString(),
      };
      await dao.insertMileageLog(log);
      set((s) => ({ mileageLogs: [log, ...s.mileageLogs] }));
      await advanceOdometer(vehicleId, mileage);
    },

    // Consumption is never stored: src/lib/fuel.ts derives it from the whole
    // log on read, so back-dating, editing or deleting a fuel-up re-derives
    // every reading that depended on it without anything here having to know.
    logFuel: async (input) => {
      const log: FuelLog = { ...input, id: newId() };
      await dao.insertFuelLog(log);
      set((s) => ({ fuelLogs: [log, ...s.fuelLogs] }));
      await advanceOdometer(log.vehicleId, log.mileage);
      return log;
    },

    updateFuel: async (log) => {
      await dao.updateFuelLog(log);
      set((s) => ({ fuelLogs: s.fuelLogs.map((l) => (l.id === log.id ? log : l)) }));
      await advanceOdometer(log.vehicleId, log.mileage);
    },

    deleteFuel: async (id) => {
      await dao.deleteFuelLog(id);
      set((s) => ({ fuelLogs: s.fuelLogs.filter((l) => l.id !== id) }));
    },

    saveFluid: async (input, every) => {
      // The rule goes first. It is found by type rather than created blindly, so
      // a save that fails after it and is tried again updates the same rule,
      // where the other order would leave the fluid in twice.
      const rule = fluidRule(get().reminders, input);
      const wanted = every.mileageInterval !== null || every.timeIntervalDays !== null;
      if (rule && wanted) await get().updateReminder({ ...rule, ...every });
      else if (rule) await get().deleteReminder(rule.id);
      else if (wanted) {
        const vehicle = get().vehicles.find((v) => v.id === input.vehicleId);
        await get().addReminder({
          vehicleId: input.vehicleId,
          serviceType: input.type,
          customLabel: input.customLabel,
          ...every,
          lastDoneMileage: vehicle?.currentMileage ?? null,
          lastDoneDate: new Date().toISOString(),
        });
      }

      const fluid: Fluid = { ...input, id: input.id ?? newId() };
      if (input.id) await dao.updateFluid(fluid);
      else await dao.insertFluid(fluid);
      set((s) => ({ fluids: [...s.fluids.filter((l) => l.id !== fluid.id), fluid] }));
    },

    deleteFluid: async (id) => {
      await dao.deleteFluid(id);
      set((s) => ({ fluids: s.fluids.filter((l) => l.id !== id) }));
    },
  };
});

/** Convenience selectors for per-vehicle slices. */
export const selectActiveVehicle = (s: GarageState): Vehicle | null =>
  s.vehicles.find((v) => v.id === s.activeVehicleId) ?? null;
