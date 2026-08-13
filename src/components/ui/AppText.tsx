import React from 'react';
import { Text, type TextProps } from 'react-native';

import { type ColorToken, type TypeRole, useDirection, useTheme, useTypeScale } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: TypeRole;
  /** A theme color token, or a raw color when it starts with '#' or 'rgba'. */
  color?: ColorToken | (string & {});
  center?: boolean;
  /** Align to the end edge: the stamped value column on a spec row. */
  alignEnd?: boolean;
  /**
   * Keep this run left-to-right whatever the language: a VIN, a plate, an
   * email, an imagin.studio key. Arabic base direction would push their
   * punctuation to the wrong end.
   */
  ltr?: boolean;
}

/** Numerals and display type cap scaling lower so instrument layouts survive large text. */
const MAX_SCALE: Partial<Record<TypeRole, number>> = {
  displayXL: 1.3,
  displayL: 1.3,
  numL: 1.3,
  numM: 1.3,
  label: 1.4,
};

/**
 * Alignment is always explicit here, never left to RN's 'auto'.
 *
 * 'auto' resolves from the first strong character of the string itself, so a
 * car called "BMW 320i" would align left inside an otherwise right-aligned
 * Arabic screen, and a list of them would come out ragged. The type scale is
 * resolved per language too: Arabic sets in Cairo and IBM Plex Sans Arabic on
 * taller line boxes, because the Latin faces have no Arabic glyphs at all.
 */
export function AppText({
  variant = 'body',
  color = 'text',
  center,
  alignEnd,
  ltr,
  style,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  const typeScale = useTypeScale();
  const { isRTL, textAlign, textAlignEnd } = useDirection();
  const resolved = color in colors ? colors[color as ColorToken] : (color as string);

  const align = center ? 'center' : alignEnd ? textAlignEnd : textAlign;

  return (
    <Text
      maxFontSizeMultiplier={MAX_SCALE[variant] ?? 1.6}
      {...rest}
      style={[
        typeScale[variant],
        {
          color: resolved,
          textAlign: ltr && !center ? 'left' : align,
          writingDirection: ltr ? 'ltr' : isRTL ? 'rtl' : 'ltr',
        },
        style,
      ]}
    />
  );
}
