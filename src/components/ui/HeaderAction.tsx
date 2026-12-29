import React from 'react';

import { hitTarget, space, useTheme } from '@/theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export interface HeaderActionProps {
  label: string;
  onPress: () => void;
  icon?: IconName;
}

/** The compact action on a SectionHeader: a glyph and an accent verb. */
export function HeaderAction({ label, onPress, icon = 'plus' }: HeaderActionProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: hitTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingHorizontal: space.sm,
      }}
    >
      <Icon name={icon} size={14} color={colors.accentText} strokeWidth={1.8} />
      <AppText variant="smallMedium" color="accentText">
        {label}
      </AppText>
    </PressableScale>
  );
}
