import React from 'react';

import { useSheetsStore, type SheetRequest } from '@/stores/sheets';
import { CarDetailsSheet } from './CarDetailsSheet';
import { FluidSheet } from './FluidSheet';
import { LogFuelSheet } from './LogFuelSheet';
import { LogServiceSheet } from './LogServiceSheet';
import { NoteSheet } from './NoteSheet';
import { ReminderSheet } from './ReminderSheet';
import { ReportIssueSheet } from './ReportIssueSheet';
import { UpdateMileageSheet } from './UpdateMileageSheet';
import { VehicleSheet } from './VehicleSheet';

/** Presents whichever sheet a screen requested. Lives once in the root layout. */
export function SheetHost() {
  const current = useSheetsStore((s) => s.current);
  const ticket = useSheetsStore((s) => s.ticket);
  const closeTicket = useSheetsStore((s) => s.close);
  const close = React.useCallback(() => closeTicket(ticket), [closeTicket, ticket]);

  if (!current) return null;

  // Keyed by ticket, so asking for the same kind twice in a row is a new sheet
  // with its own fields, never the last one's fields under the next one's name.
  return <RequestedSheet key={ticket} current={current} close={close} />;
}

function RequestedSheet({ current, close }: { current: SheetRequest; close: () => void }) {
  switch (current.kind) {
    case 'vehicle':
      return <VehicleSheet vehicle={current.vehicle} onClose={close} />;
    case 'logService':
      return (
        <LogServiceSheet
          vehicleId={current.vehicleId}
          service={current.service}
          resolvesIssueId={current.resolvesIssueId}
          prefillType={current.prefillType}
          prefillCustomLabel={current.prefillCustomLabel}
          onClose={close}
        />
      );
    case 'logFuel':
      return <LogFuelSheet vehicleId={current.vehicleId} log={current.log} onClose={close} />;
    case 'carDetails':
      return <CarDetailsSheet vehicle={current.vehicle} onClose={close} />;
    case 'fluid':
      return (
        <FluidSheet
          vehicleId={current.vehicleId}
          fluid={current.fluid}
          prefillType={current.prefillType}
          onClose={close}
        />
      );
    case 'updateMileage':
      return <UpdateMileageSheet vehicleId={current.vehicleId} onClose={close} />;
    case 'reportIssue':
      return <ReportIssueSheet vehicleId={current.vehicleId} issue={current.issue} onClose={close} />;
    case 'note':
      return <NoteSheet vehicleId={current.vehicleId} note={current.note} onClose={close} />;
    case 'reminder':
      return <ReminderSheet vehicleId={current.vehicleId} rule={current.rule} onClose={close} />;
  }
}
