import React from 'react';
import { View } from 'react-native';

import { space, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface SectionHeaderProps {
  /**
   * Mono overline, stamped uppercase. In Arabic the `label` role drops both the
   * caps and the tracking (see arabicType in src/theme/tokens.ts): the script is
   * cursive and has no upper case, so the stamp is carried by the mono face
   * alone. That is the intended read, not a regression.
   */
  overline?: string;
  title: string;
  /** Accessory (count, action), pinned to the end edge of the row. */
  accessory?: React.ReactNode;
}

/** Editorial section header: overline label + display title on a full-width hairline. */
export function SectionHeader({ overline, title, accessory }: SectionHeaderProps) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="header"
      style={{
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
        paddingBottom: space.sm,
        marginTop: space.xl2,
        marginBottom: space.lg,
      }}
    >
      {overline ? (
        <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
          {overline}
        </AppText>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <AppText variant="displayL">{title}</AppText>
        {accessory}
      </View>
    </View>
  );
}
