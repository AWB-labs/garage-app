import { create } from 'zustand';

import * as dao from '@/db/dao';
import type { LanguagePreference } from '@/i18n/language';
import type { DistanceUnit, OwnershipUnit, Settings, ThemePreference } from '@/lib/types';
import { DEFAULT_SETTINGS } from '@/lib/types';

interface SettingsState extends Settings {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemePreference) => void;
  setUnit: (unit: DistanceUnit) => void;
  setCurrency: (currency: string) => void;
  setCarImageKey: (carImageKey: string) => void;
  setLanguage: (language: LanguagePreference) => void;
  setOwnershipUnit: (ownershipUnit: OwnershipUnit) => void;
  /** Applies a restored backup's preferences, writing each one through. */
  applyAll: (next: Partial<Settings>) => Promise<void>;
}

/** Hydrated once at startup; every mutation writes through to SQLite. */
export const useSettingsStore = create<SettingsState>((set) => ({
  ...DEFAULT_SETTINGS,
  hydrated: false,

  hydrate: async () => {
    const stored = await dao.readSettings();
    set({ ...DEFAULT_SETTINGS, ...stored, hydrated: true });
  },

  setTheme: (theme) => {
    set({ theme });
    void dao.writeSetting('theme', theme);
  },

  setUnit: (unit) => {
    set({ unit });
    void dao.writeSetting('unit', unit);
  },

  setCurrency: (currency) => {
    set({ currency });
    void dao.writeSetting('currency', currency);
  },

  setCarImageKey: (carImageKey) => {
    set({ carImageKey });
    void dao.writeSetting('carImageKey', carImageKey);
  },

  /**
   * Language, and with it layout direction. Both flip on this `set`: the root
   * view reads the direction off the same store, so the whole app mirrors on
   * the next render. No `I18nManager.forceRTL`, and no restart.
   */
  setLanguage: (language) => {
    set({ language });
    void dao.writeSetting('language', language);
  },

  setOwnershipUnit: (ownershipUnit) => {
    set({ ownershipUnit });
    void dao.writeSetting('ownershipUnit', ownershipUnit);
  },

  /**
   * Preferences out of a backup.
   *
   * Awaited rather than fired and forgotten, unlike the setters above: a
   * restore reports that it finished, and it should not say so while the
   * units it just changed are still on their way to disk. Keys the file did
   * not carry are left alone, so a backup written by an older Garage does not
   * reset a preference it never knew about.
   */
  applyAll: async (next) => {
    const keys = Object.keys(next) as (keyof Settings)[];
    set(next);
    for (const key of keys) {
      const value = next[key];
      if (value !== undefined) await dao.writeSetting(key, value);
    }
  },
}));
