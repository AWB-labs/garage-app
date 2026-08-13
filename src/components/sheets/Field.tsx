import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import React from 'react';
import { View, type TextInputProps } from 'react-native';

import { radius, space, useDirection, useTheme, useTypeFonts } from '@/theme';
import { AppText } from '@/components/ui';

export interface FieldProps extends TextInputProps {
  label: string;
  /** What happened and how to fix it, e.g. "Add a title first." */
  error?: string | null;
  /** Optional end-side unit stamp, e.g. "km" or "EGP". */
  unit?: string;
  /**
   * Latin-only content: a VIN, a plate, an imagin.studio key, an email.
   *
   * An explicit prop rather than sniffing the value, because the value is empty
   * for exactly as long as it matters: a field that aligns itself from its first
   * strong character jumps sides under the finger as somebody types into it.
   * What a field holds is known at the call site and never changes.
   */
  ltr?: boolean;
}

/**
 * Standard sheet input. Always BottomSheetTextInput so the keyboard behaves
 * inside gesture sheets on Android.
 *
 * A TextInput cannot go through AppText, so the font family and the alignment
 * are resolved here the same way AppText resolves them: the Latin faces carry
 * no Arabic glyphs, and RN's 'auto' alignment would resolve per value rather
 * than per language.
 */
export function Field({ label, error, unit, ltr, style, ...inputProps }: FieldProps) {
  const { colors } = useTheme();
  const fonts = useTypeFonts();
  const { isRTL, textAlign } = useDirection();
  const [focused, setFocused] = React.useState(false);

  const borderColor = error ? colors.dangerText : focused ? colors.accentText : colors.stroke;

  return (
    <View style={{ marginBottom: space.lg }}>
      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {label}
      </AppText>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.inset,
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor,
        }}
      >
        <BottomSheetTextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          {...inputProps}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              minHeight: 48,
              paddingHorizontal: space.md,
              paddingVertical: space.md,
              fontFamily: fonts.body,
              fontSize: 16,
              color: colors.text,
              textAlign: ltr ? 'left' : textAlign,
              writingDirection: ltr ? 'ltr' : isRTL ? 'rtl' : 'ltr',
            },
            style,
          ]}
        />
        {unit ? (
          <AppText variant="label" color="textMuted" style={{ paddingEnd: space.md }}>
            {unit}
          </AppText>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color="dangerText" style={{ marginTop: space.xs }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

/** Two fields side by side. */
export function FieldRow({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      {React.Children.map(children, (child) => (
        <View style={{ flex: 1 }}>{child}</View>
      ))}
    </View>
  );
}
