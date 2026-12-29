import React from 'react';
import { View } from 'react-native';

import { hitTarget, space, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface SpecRowProps {
  label: string;
  value: string;
  /** Stamped Latin data that must not reorder in Arabic: a VIN, a plate. */
  ltr?: boolean;
  /** Straight under a SectionHeader, whose own rule already does this row's job. */
  first?: boolean;
}

/** One line of a printed spec sheet: what it is, and the figure at the end edge. */
export function SpecRow({ label, value, ltr, first }: SpecRowProps) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
        minHeight: hitTarget,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.hairline,
      }}
    >
      <AppText variant="small" color="textSecondary" style={{ flexShrink: 1 }}>
        {label}
      </AppText>
      <AppText variant="bodySemi" ltr={ltr} style={{ flexShrink: 1 }}>
        {value}
      </AppText>
    </View>
  );
}
