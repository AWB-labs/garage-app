import React from 'react';

import { useT, type TFunction } from '@/i18n';
import { useAuthStore } from '@/stores/auth';
import { useGarageStore } from '@/stores/garage';
import type { Profile, VehicleMember } from './types';

/**
 * Who added what, on one car.
 *
 * A log entry carries an account id and nothing else. Turning that into a name
 * needs the member list, the names behind those ids, and the reader's own id
 * to know which one is theirs, so it is resolved once per screen and handed
 * down to the rows rather than looked up per row: the object is stable while
 * the membership and the language are, which is what keeps a memoized row in a
 * recycled FlashList cell from re-rendering as it scrolls.
 *
 * `shared` gates the whole feature. On a car only one person can see there is
 * nothing to attribute, and stamping "Added by you" on every row of your own
 * garage would be noise on the screens that should be quietest.
 */
export interface Attribution {
  /** More than one account can see this car. */
  shared: boolean;
  /** Everybody on the car, the reader included. */
  members: VehicleMember[];
  /** How many of them are not the reader. What the chooser counts. */
  others: number;
  /**
   * The line under a log entry, or null when there is nothing worth saying:
   * a car nobody else can see, or a row from before there was an account to
   * name.
   */
  by: (createdBy: string | null) => string | null;
  /**
   * The same answer as a bare name, for somewhere that already has a label of
   * its own. "Added by you" under a row that says "Logged by" reads as a
   * stutter; the row wants "You".
   */
  name: (createdBy: string | null) => string | null;
}

/** A display name, else the address. Same order as the sharing screen. */
export function profileName(profile: Profile): string {
  return profile.displayName ?? profile.email;
}

/**
 * Folds the attribution into a row's accessibility label.
 *
 * A list row is one accessibility element, so text printed inside it is never
 * reached on its own: without this, a screen reader is the one place the app
 * does not say who added something.
 */
export function withAuthor(t: TFunction, entry: string, author: string | null): string {
  return author ? t('sharing.a11y.withAuthor', { entry, author }) : entry;
}

export function useAttribution(vehicleId: string): Attribution {
  const t = useT();
  const allMembers = useGarageStore((s) => s.members);
  const people = useGarageStore((s) => s.people);
  const myUserId = useAuthStore((s) => s.userId);

  return React.useMemo(() => {
    const members = allMembers.filter((m) => m.vehicleId === vehicleId);
    const shared = members.length > 1;
    const others = members.filter((m) => m.userId !== myUserId).length;
    const names = new Map(people.map((p) => [p.id, profileName(p)]));

    const by = (createdBy: string | null): string | null => {
      if (!shared || !createdBy) return null;
      if (createdBy === myUserId) return t('sharing.by.you');
      // Names outlive membership, so this still resolves for somebody who has
      // since been removed from the car. It only fails for a person this phone
      // has never been told about at all.
      const name = names.get(createdBy);
      return name ? t('sharing.by', { name }) : t('sharing.by.someone');
    };

    const name = (createdBy: string | null): string | null => {
      if (!shared || !createdBy) return null;
      if (createdBy === myUserId) return t('sharing.name.you');
      return names.get(createdBy) ?? t('sharing.name.someone');
    };

    return { shared, members, others, by, name };
  }, [allMembers, people, vehicleId, myUserId, t]);
}
