import { router } from 'expo-router';
import React from 'react';

import { useT } from '@/i18n';
import { backChevron, hitTarget, space, useIsRTL, useTheme } from '@/theme';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

/** The way out of a pushed screen, at its start edge. */
export function BackLink() {
  const { colors } = useTheme();
  const isRTL = useIsRTL();
  const t = useT();
  return (
    <PressableScale
      accessibilityLabel={t('common.back')}
      onPress={() => router.back()}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        minHeight: hitTarget,
        alignSelf: 'flex-start',
        paddingEnd: space.lg,
      }}
    >
      <Icon name={backChevron(isRTL)} size={18} color={colors.accentText} />
      <AppText variant="smallMedium" color="accentText">
        {t('common.back')}
      </AppText>
    </PressableScale>
  );
}
