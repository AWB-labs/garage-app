import { backup } from './backup';
import { common } from './common';
import { dashboard } from './dashboard';
import { domain } from './domain';
import { fuel } from './fuel';
import { garage } from './garage';
import { issues } from './issues';
import { myCar } from './myCar';
import { nav } from './nav';
import { notes } from './notes';
import { pdf } from './pdf';
import { service } from './service';
import { settings } from './settings';
import { sheets } from './sheets';
import { stats } from './stats';
import { timeline } from './timeline';

/**
 * Every string in Garage, in both languages.
 *
 * One namespace per file, one owner per namespace, keys prefixed with the
 * namespace. Nothing is nested: 'service.log.title' is a key, not a path, which
 * makes the key union a plain `keyof` and makes any call site greppable
 * straight to the line that defines it.
 *
 * The Arabic half of each namespace is typed off the English half, so a key
 * that exists in one and not the other does not compile. There is no runtime
 * fallback worth relying on: `translate` falls back to English rather than
 * rendering a raw key, but that is a net, not a plan.
 */
export const en = {
  ...common.en,
  ...domain.en,
  ...nav.en,
  ...garage.en,
  ...dashboard.en,
  ...timeline.en,
  ...service.en,
  ...fuel.en,
  ...myCar.en,
  ...issues.en,
  ...notes.en,
  ...stats.en,
  ...settings.en,
  ...sheets.en,
  ...backup.en,
  ...pdf.en,
};

export const ar = {
  ...common.ar,
  ...domain.ar,
  ...nav.ar,
  ...garage.ar,
  ...dashboard.ar,
  ...timeline.ar,
  ...service.ar,
  ...fuel.ar,
  ...myCar.ar,
  ...issues.ar,
  ...notes.ar,
  ...stats.ar,
  ...settings.ar,
  ...sheets.ar,
  ...backup.ar,
  ...pdf.ar,
} satisfies Record<keyof typeof en, unknown>;
