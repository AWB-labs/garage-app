import React from 'react';
import { View } from 'react-native';

import { radius, space, useTheme } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

export interface EmptyStateProps {
  icon: IconName;
  /**
   * Replaces the glyph ring, for the one empty state that earns a drawing:
   * the first run. The icon is still required, because every other caller
   * uses it and a component that can render nothing is worse than one that
   * falls back.
   */
  art?: React.ReactNode;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  /**
   * A second way out, set below the first and styled quieter.
   *
   * Only the empty garage uses it, for "restore from a backup" under "add your
   * first car". Two buttons of equal weight would make somebody choose before
   * they know what either does, and almost nobody opening the app for the
   * first time has a backup.
   */
  secondaryLabel?: string;
  /** One line above the secondary action saying who it is for. */
  secondaryHint?: string;
  onSecondary?: () => void;
  secondaryBusy?: boolean;
}

/** Designed empty state: glyph in a gauge-tick ring, plain words, one clear action. */
export function EmptyState({
  icon,
  art,
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  secondaryHint,
  onSecondary,
  secondaryBusy,
}: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xl4, paddingHorizontal: space.xl2 }}>
      {art ?? (
        <View
          style={{
            width: 88,
            height: 88,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.hairline,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: space.xl,
            backgroundColor: colors.card,
          }}
        >
          <Icon name={icon} size={36} color={colors.accentText} />
        </View>
      )}
      <AppText variant="title" center style={{ marginBottom: space.sm }}>
        {title}
      </AppText>
      <AppText variant="small" color="textSecondary" center style={{ marginBottom: space.xl2, maxWidth: 280 }}>
        {body}
      </AppText>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
      {secondaryLabel && onSecondary ? (
        <View style={{ alignItems: 'center', marginTop: space.xl2 }}>
          {secondaryHint ? (
            <AppText variant="caption" color="textMuted" center style={{ marginBottom: space.sm, maxWidth: 280 }}>
              {secondaryHint}
            </AppText>
          ) : null}
          <Button
            label={secondaryLabel}
            variant="ghost"
            onPress={onSecondary}
            loading={secondaryBusy}
          />
        </View>
      ) : null}
    </View>
  );
}
