import { create } from 'zustand';

import * as dao from '@/db/dao';
import { newId } from '@/lib/id';
import type {
  Issue,
  IssueSeverity,
  MileageLog,
  Note,
  Profile,
  ReminderRule,
  ServiceRecord,
  ServiceType,
  Vehicle,
  VehicleMember,
} from '@/lib/types';
import { useAuthStore } from './auth';

/**
 * Who is writing, for the attribution stamp on a new log entry.
 *
 * Null in a build with no backend and before the first sign in, which is the
 * honest answer: there is nobody to name. The server stamps the same value
 * again from the token when the row is pushed, so this is not what makes
 * attribution true, only what makes it visible before the first sync.
 */
const currentAuthor = (): string | null => useAuthStore.getState().userId;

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

interface GarageState {
  hydrated: boolean;
  vehicles: Vehicle[];
  activeVehicleId: string | null;
  services: ServiceRecord[];
  reminders: ReminderRule[];
  issues: Issue[];
  notes: Note[];
  mileageLogs: MileageLog[];
  /**
   * Everybody who can see one of these cars, mirrored from the server by the
   * sync engine. Empty in a build with no backend and on a car nobody has been
   * added to, which is what every "is this shared" test reads.
   */
  members: VehicleMember[];
  /**
   * Names for the ids in `members` and on every log entry. A separate list
   * because it outlives membership: somebody who logged a service and later
   * left the car still has to render as a name.
   */
  people: Profile[];

  hydrate: () => Promise<void>;
  /** Re-reads SQLite after sync changed it. Never seeds, never re-picks a car. */
  reloadFromDb: () => Promise<void>;

  addVehicle: (input: VehicleInput) => Promise<Vehicle>;
  updateVehicle: (vehicle: Vehicle) => Promise<void>;
  /** Owner only: tombstones the car so every device drops it. */
  deleteVehicle: (id: string) => Promise<void>;
  /** Non-owner: takes the car off this phone without touching the original. */
  leaveVehicle: (id: string) => Promise<void>;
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
}

/**
 * Removes the demo car left behind by an install that ran the seeded build,
 * and only that car: it is found through `meta:seedVehicleId`, the marker the
 * seed wrote, so a real car can never be caught by it.
 *
 * The delete goes through `withRemoteApply` because this is housekeeping, not
 * an edit. Queueing a tombstone would push a deletion for a row the server has
 * most likely never seen, and on a phone that had already adopted the demo car
 * into an account, the cleanup is a plain local removal on every device.
 */
export async function dropDemoVehicle(): Promise<void> {
  const seedVehicleId = await dao.getMeta('seedVehicleId');
  if (!seedVehicleId) return;
  await dao.withRemoteApply(() => dao.deleteVehicle(seedVehicleId));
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
   * Reminder anchors are derived from the service history, never stamped from
   * whatever was just written: back-dating, editing or deleting a record has to
   * move the anchor onto whatever service actually satisfies the rule now. A
   * rule with no matching service keeps the anchor it was created with: a rule
   * can be added for work done before the app was, with no record behind it.
   */
  /**
   * Takes a car and everything hanging off it out of memory. SQLite has
   * already cascaded the children by the time this runs, so this only mirrors
   * that; the difference between deleting and leaving is what was queued for
   * the server, not what is dropped here.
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
        members: s.members.filter((r) => r.vehicleId !== id),
      };
    });
  };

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
    members: [],
    people: [],

    hydrate: async () => {
      // Nothing is ever seeded: a garage starts empty and the first car is the
      // one the person adds. Phones that ran the old build still hold the demo
      // BMW, so it is dropped here, once, before anything reads the tables.
      await dropDemoVehicle();
      const [
        vehicles,
        services,
        reminders,
        issues,
        notes,
        mileageLogs,
        members,
        people,
        storedActive,
      ] = await Promise.all([
        dao.listVehicles(),
        dao.listServices(),
        dao.listReminders(),
        dao.listIssues(),
        dao.listNotes(),
        dao.listMileageLogs(),
        dao.listVehicleMembers(),
        dao.listProfiles(),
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
        members,
        people,
        activeVehicleId,
      });
    },

    reloadFromDb: async () => {
      const [vehicles, services, reminders, issues, notes, mileageLogs, members, people] =
        await Promise.all([
          dao.listVehicles(),
          dao.listServices(),
          dao.listReminders(),
          dao.listIssues(),
          dao.listNotes(),
          dao.listMileageLogs(),
          dao.listVehicleMembers(),
          dao.listProfiles(),
        ]);
      set((s) => {
        // Sync can take the active car away, either because it was deleted on
        // another device or because this account was removed from it.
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
          members,
          people,
          activeVehicleId: active,
        };
      });
    },

    addVehicle: async (input) => {
      // You own what you add. Cars that arrive through sharing get their role
      // from the membership pull instead.
      const vehicle: Vehicle = {
        ...input,
        id: newId(),
        createdAt: new Date().toISOString(),
        role: 'owner',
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

    /**
     * Leaving is not deleting. The car belongs to somebody else, so the only
     * correct change is local: drop it from this phone and leave the original
     * alone.
     *
     * withRemoteApply is what makes that true. Without it the same DAO call
     * queues a tombstone, and the outbox would then try to push "this car is
     * deleted" for a car this account does not own and, having just left, can
     * no longer even see. The write cannot land, so it sits in the outbox
     * retrying against a row that is now invisible to it.
     *
     * Membership itself is removed by the caller through sharing.ts, which is
     * online only on purpose: revoking your own access is a claim the server
     * has to accept, not something to queue and hope for.
     */
    leaveVehicle: async (id) => {
      await dao.withRemoteApply(() => dao.deleteVehicle(id));
      forget(id);
    },

    setActiveVehicle: (id) => {
      set({ activeVehicleId: id });
      void dao.setMeta('activeVehicleId', id);
    },

    logService: async (input) => {
      const { resolvesIssueId, ...fields } = input;
      const service: ServiceRecord = { ...fields, id: newId(), createdBy: currentAuthor() };
      await dao.insertService(service);
      set((s) => ({ services: [service, ...s.services] }));

      await reanchorReminders(service.vehicleId);

      // Odometer can only move forward.
      const vehicle = get().vehicles.find((v) => v.id === service.vehicleId);
      if (vehicle && service.mileage > vehicle.currentMileage) {
        await get().updateVehicle({ ...vehicle, currentMileage: service.mileage });
      }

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
        createdBy: currentAuthor(),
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
        createdBy: currentAuthor(),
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
        createdBy: currentAuthor(),
      };
      await dao.insertMileageLog(log);
      set((s) => ({ mileageLogs: [log, ...s.mileageLogs] }));
      const vehicle = get().vehicles.find((v) => v.id === vehicleId);
      if (vehicle && mileage > vehicle.currentMileage) {
        await get().updateVehicle({ ...vehicle, currentMileage: mileage });
      }
    },
  };
});

/** Convenience selectors for per-vehicle slices. */
export const selectActiveVehicle = (s: GarageState): Vehicle | null =>
  s.vehicles.find((v) => v.id === s.activeVehicleId) ?? null;
