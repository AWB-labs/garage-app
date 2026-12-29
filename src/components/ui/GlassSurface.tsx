import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

/**
 * Asked once: neither answer changes while the app is running. The second
 * check is not redundant. Some iOS 26 betas report Liquid Glass and then crash
 * when it is constructed (expo/expo#40911).
 */
const LIQUID = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export interface GlassSurfaceProps {
  radius: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * A floating pane, for chrome that content scrolls underneath. One component,
 * three materials, because only one platform has the real one:
 *
 * - iOS 26 and up: Apple's own Liquid Glass, refraction and touch response
 *   included. Nothing is painted over it.
 * - Older iOS: the system chrome blur, warmed with the surface color.
 * - Android: a near-solid warm pane. `expo-blur` has a blur there, but it is
 *   experimental and re-samples the screen on every frame a list scrolls.
 *
 * The scheme is passed in rather than left to the system. Garage has its own
 * dark and light setting, and glass on 'auto' would follow the phone instead
 * and turn white under a dark app. Reduce Transparency needs nothing here: both
 * iOS materials already answer it.
 *
 * Never fade this or a parent of it: below full opacity the glass stops
 * rendering. Use it for floating chrome only, never for a card in the content.
 */
export function GlassSurface({ radius, style, children }: GlassSurfaceProps) {
  const { colors, scheme } = useTheme();

  if (LIQUID) {
    return (
      <GlassView
        isInteractive
        glassEffectStyle="regular"
        colorScheme={scheme}
        tintColor={colors.glassTint}
        style={[{ borderRadius: radius }, style]}
      >
        {children}
      </GlassView>
    );
  }

  const edge: ViewStyle = {
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairline,
    overflow: 'hidden',
  };

  if (Platform.OS === 'ios') {
    return (
      <BlurView
        intensity={100}
        tint={scheme === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        style={[edge, style]}
      >
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassTint }]}
        />
        {children}
      </BlurView>
    );
  }

  return <View style={[edge, { backgroundColor: colors.glassSolid }, style]}>{children}</View>;
}
