import React from 'react';
import { Alert } from 'react-native';

import { useT, type TFunction } from '@/i18n';
import { useGarageStore } from '@/stores/garage';
import { haptic } from '@/theme';
import {
  BackupError,
  inspectBackup,
  pickBackup,
  stageBackup,
  type Backup,
  type BackupProblem,
} from './backup';
import { useFormat, type Formatters } from './useFormat';

/**
 * Pick a backup, say what is in it, and swap the garage for it.
 *
 * One hook because two screens need the identical flow: Settings, and the
 * empty garage a new install opens on. Restoring is the only destructive thing
 * Garage does that is not about a single record, so the confirmation is not
 * optional and is not shortened: it states the loss first, then what arrives,
 * and only then offers the button.
 */

export interface Restore {
  /** Runs the whole flow. Safe to call again while one is in flight. */
  start: () => void;
  /** True from the moment the picker opens until the garage has been swapped. */
  busy: boolean;
  /**
   * A translated line for what is happening now, or null when idle.
   *
   * Reading a backup full of photos and writing them back out are both slow
   * enough to look like nothing is happening, and a spinner that sits there
   * for twenty seconds reads as a hang.
   */
  status: string | null;
}

/** Written as a switch rather than a key map: `t` derives each key's parameter
 *  list from its English string, and indexing a map hands it a union it cannot
 *  resolve that against. */
function problemMessage(t: TFunction, problem: BackupProblem): string {
  switch (problem) {
    case 'unreadable':
      return t('backup.error.unreadable');
    case 'notGarage':
      return t('backup.error.notGarage');
    case 'truncated':
      return t('backup.error.truncated');
    case 'empty':
      return t('backup.error.empty');
  }
}

/** The middle sentence of the confirmation: when it was taken, and what it holds. */
function describe(t: TFunction, f: Formatters, backup: Backup): string {
  const { summary } = backup;
  const cars = t('backup.confirm.cars', { count: summary.vehicles });
  const records = t('backup.confirm.records', { count: summary.records });
  const holds = summary.exportedAt
    ? t('backup.confirm.holds', { when: f.date(summary.exportedAt), cars, records })
    : t('backup.confirm.holdsUndated', { cars, records });
  // Each clause is a whole sentence of its own, joined here rather than built
  // from a template with leading spaces baked into the translations.
  const photos = summary.legacy
    ? t('backup.confirm.legacy')
    : summary.photos > 0
      ? t('backup.confirm.photos', { count: summary.photos })
      : t('backup.confirm.noPhotos');
  return [t('backup.confirm.replace'), holds, photos].join(' ');
}

export function useRestore(): Restore {
  const t = useT();
  const f = useFormat();
  const [busy, setBusy] = React.useState(false);
  const [phase, setPhase] = React.useState<'reading' | 'restoring' | null>(null);
  // Read through the store rather than subscribed: this is an action, and a
  // subscription would re-render both callers on every unrelated garage edit.
  const restoreInto = useGarageStore((s) => s.restore);

  const start = React.useCallback(() => {
    if (busy) return;
    setBusy(true);

    void (async () => {
      try {
        const file = await pickBackup();
        if (!file) return;

        setPhase('reading');
        const backup = await inspectBackup(file);
        setPhase(null);

        const confirmed = await new Promise<boolean>((resolve) => {
          Alert.alert(t('backup.confirm.title'), describe(t, f, backup), [
            { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
            {
              text: t('backup.confirm.action'),
              style: 'destructive',
              onPress: () => resolve(true),
            },
          ]);
        });
        if (!confirmed) return;

        setPhase('restoring');
        const staged = await stageBackup(file, backup);
        await restoreInto(staged);

        haptic.save();
        Alert.alert(
          t('backup.done.title'),
          t('backup.done.body', {
            cars: t('backup.confirm.cars', { count: backup.summary.vehicles }),
            records: t('backup.confirm.records', { count: backup.summary.records }),
          })
        );
      } catch (error) {
        // The garage is untouched unless `restore` itself threw, and that runs
        // in one transaction, so "left as it was" is true either way.
        Alert.alert(
          t('backup.error.title'),
          error instanceof BackupError
            ? problemMessage(t, error.problem)
            : t('backup.error.failed')
        );
      } finally {
        setPhase(null);
        setBusy(false);
      }
    })();
  }, [busy, t, f, restoreInto]);

  const status =
    phase === 'reading'
      ? t('backup.import.reading')
      : phase === 'restoring'
        ? t('backup.import.restoring')
        : null;

  return { start, busy, status };
}
