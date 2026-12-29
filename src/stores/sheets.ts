import { create } from 'zustand';

import type { Fluid, FluidType, FuelLog, Issue, Note, ReminderRule, ServiceRecord, ServiceType, Vehicle } from '@/lib/types';

/**
 * Every create/edit flow lives in a gesture-driven bottom sheet. Screens ask
 * for one by kind; the SheetHost in the root layout presents it.
 */
export type SheetRequest =
  | { kind: 'vehicle'; vehicle?: Vehicle }
  | {
      kind: 'logService';
      vehicleId: string;
      service?: ServiceRecord;
      /** Marks this issue fixed by the saved service. */
      resolvesIssueId?: string;
      prefillType?: ServiceType;
      /**
       * Name of the custom reminder being cleared. The store matches custom
       * reminders by label, so "Mark done" carries it through to the sheet.
       */
      prefillCustomLabel?: string;
    }
  | { kind: 'updateMileage'; vehicleId: string }
  | { kind: 'logFuel'; vehicleId: string; log?: FuelLog }
  | { kind: 'carDetails'; vehicle: Vehicle }
  | { kind: 'fluid'; vehicleId: string; fluid?: Fluid; prefillType?: FluidType }
  | { kind: 'reportIssue'; vehicleId: string; issue?: Issue }
  | { kind: 'note'; vehicleId: string; note?: Note }
  | { kind: 'reminder'; vehicleId: string; rule?: ReminderRule };

interface SheetsState {
  current: SheetRequest | null;
  /** Counts up with every open. Tells one sheet from the next. */
  ticket: number;
  open: (request: SheetRequest) => void;
  /**
   * Closes the sheet holding this ticket, and only that one. A sheet reports
   * its dismissal after it has finished sliding away, and by then the person
   * may already have opened another: without the ticket the first one leaving
   * would take the second with it.
   */
  close: (ticket: number) => void;
}

export const useSheetsStore = create<SheetsState>((set) => ({
  current: null,
  ticket: 0,
  open: (request) => set((s) => ({ current: request, ticket: s.ticket + 1 })),
  close: (ticket) => set((s) => (s.ticket === ticket ? { current: null } : s)),
}));
