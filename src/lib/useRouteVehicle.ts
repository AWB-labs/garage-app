import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { useGarageStore } from '@/stores/garage';
import type { Vehicle } from './types';

/** The [id] of the car route being shown. Provided by src/app/car/[id]/_layout.tsx. */
export const RouteVehicleContext = React.createContext<string | null>(null);

/**
 * Resolves the car a section screen is about.
 *
 * The [id] segment belongs to the parent car route, and the router does not
 * hand it down: a section reached by its tab sees no id at all. Falling back to
 * the active car alone is not good enough, because the active car is a
 * different question. Open the second car from a link, tap Fuel, and the
 * fallback shows the first one, with a button that logs to it.
 *
 * So the car's own layout says which car it is, through context. The param and
 * the active car stay behind it for a screen mounted outside that layout.
 */
export function useRouteVehicle(): { id: string; vehicle: Vehicle | null } {
  const routeId = React.useContext(RouteVehicleContext);
  const params = useLocalSearchParams<{ id?: string }>();
  const activeVehicleId = useGarageStore((s) => s.activeVehicleId);
  const vehicles = useGarageStore((s) => s.vehicles);

  const id = routeId ?? params.id ?? activeVehicleId ?? '';
  const vehicle = vehicles.find((v) => v.id === id) ?? null;
  return { id: vehicle?.id ?? id, vehicle };
}
