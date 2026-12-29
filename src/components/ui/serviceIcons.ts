import type { ServiceType } from '@/lib/types';
import type { IconName } from './Icon';

/** One glyph per service, wherever a service, its reminder or its fluid is drawn. */
export const SERVICE_ICONS: Record<ServiceType, IconName> = {
  oil: 'oil',
  tires: 'tire',
  brakes: 'brake',
  filters: 'filter',
  battery: 'battery',
  inspection: 'inspection',
  transmission: 'gearbox',
  brakeFluid: 'brakeFluid',
  coolant: 'coolant',
  custom: 'wrench',
};
