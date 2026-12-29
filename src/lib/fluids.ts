import type { Fluid, FluidType, ReminderRule } from './types';

/**
 * The grades people actually ask for, one tap each. Shortcuts, not advice:
 * which one a car takes is in its handbook, and the field accepts anything.
 */
export const GRADE_CHOICES: Record<FluidType, string[]> = {
  oil: ['0W-20', '5W-30', '5W-40', '10W-40'],
  transmission: ['DEXRON VI', 'CVT', 'DCT', '75W-90'],
  brakeFluid: ['DOT 3', 'DOT 4', 'DOT 5.1'],
  coolant: ['OAT', 'HOAT', 'G12', 'G13'],
  custom: [],
};

/** The ones every car has. My car keeps a place for each until it is filled in. */
export const CORE_FLUIDS: FluidType[] = ['oil', 'transmission', 'brakeFluid', 'coolant'];

type Subject = Pick<Fluid, 'vehicleId' | 'type' | 'customLabel'>;

/**
 * The reminder that says when a fluid is changed. The same match the store uses
 * to anchor reminders to services: by type, and by name when the type is custom.
 */
export function fluidRule(rules: ReminderRule[], fluid: Subject): ReminderRule | undefined {
  return rules.find(
    (r) =>
      r.vehicleId === fluid.vehicleId &&
      r.serviceType === fluid.type &&
      (fluid.type !== 'custom' || r.customLabel === fluid.customLabel)
  );
}

/** Listed in the order of FLUID_TYPES, customs last and by name. */
export function sortFluids(fluids: Fluid[], order: FluidType[]): Fluid[] {
  return [...fluids].sort(
    (a, b) =>
      order.indexOf(a.type) - order.indexOf(b.type) ||
      (a.customLabel ?? '').localeCompare(b.customLabel ?? '')
  );
}
