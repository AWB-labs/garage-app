import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useDerivedValue, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { durations, space, springs, useDirection, useMotion, useTheme } from '@/theme';
import { CarSilhouette } from './CarSilhouette';

export interface IgnitionHeroProps {
  width: number;
  height: number;
  /** Brightens the beam while something slow is in flight. */
  busy?: boolean;
}

/**
 * The first run hero: a car standing in the dark garage whose headlights come
 * up as the screen arrives.
 *
 * It is the design thesis said out loud. Amber is emitted light in a warm black
 * world, so the one moment before the garage holds anything of yours is the
 * moment the light is switched on. The lamp swells past its resting brightness
 * and settles, the way a filament does, which is why this uses the bloom spring
 * rather than the overshoot-clamped entrance every other screen uses. That is
 * deliberate: the motion policy reserves overshoot for signature moments, and
 * this is one.
 *
 * Built for the sign in screen, which no longer exists. It sits on the empty
 * garage instead, which is the same moment by a different name, and `busy`
 * lifts the beam while a restore runs exactly as it once did while a sign in
 * was in flight: waiting reads as the engine being asked for something.
 *
 * One Skia canvas for the whole region, behind the drawn car. The light is the
 * only thing on the canvas; the car itself stays the same SVG the garage cards
 * use, so there is one drawing of a car in this codebase and not two.
 *
 * The whole scene mirrors in Arabic, so the beam still runs away from the copy
 * rather than under it. The geometry below stays written from the left, which
 * is the only frame the SVG's own 240x100 viewBox has: the light is mirrored as
 * a Skia transform and the car is placed on the start edge, which puts the lamp
 * back on the nose either way.
 */
export function IgnitionHero({ width, height, busy = false }: IgnitionHeroProps) {
  const { colors, isDark } = useTheme();
  const { reduced } = useMotion();
  const { mirror } = useDirection();

  const geom = React.useMemo(() => {
    // The car sits on the start edge rather than centered, which is both the
    // asymmetry the layout language asks for and the only way the beam gets
    // anywhere. A centered car at the width this once used left the light 14
    // percent of the screen to travel in; at 58 percent it gets 40, on every
    // phone size.
    const carWidth = Math.max(180, Math.min(width * 0.58, 260));
    const carHeight = (carWidth * 100) / 240;
    const scale = carWidth / 240;
    const carX = space.lg;
    // The car stands on the floor of the region; the tape ticks are its ground.
    const carY = height - carHeight;
    // CarSilhouette draws its odometer tape at y 93 of a 240x100 viewBox.
    const groundY = carY + 93 * scale;

    // Leading edge of the drawn body, so the lamp sits on the car's nose.
    const lampX = carX + 232 * scale;
    const lampY = carY + 62 * scale;

    // A dipped beam: narrow at the lamp, spreading as it runs off the far
    // edge, and landing on the road rather than sinking through it.
    const beam = Skia.PathBuilder.Make();
    beam.moveTo(lampX, lampY - 4 * scale);
    beam.lineTo(width, lampY - 20 * scale);
    beam.lineTo(width, groundY);
    beam.lineTo(lampX, lampY + 6 * scale);
    beam.close();

    return { carWidth, carHeight, carX, carY, scale, groundY, lampX, lampY, beam: beam.build() };
  }, [width, height]);

  // Rests at 1. Overshoots on ignition, and lifts to 1.3 while signing in, so
  // the wait reads as the engine being asked for something.
  const ignition = useSharedValue(reduced ? 1 : 0);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (reduced) {
      ignition.value = busy ? 1.3 : 1;
      return;
    }
    if (!started.current) {
      started.current = true;
      // Waits out the screen's own entrance so the light arrives after the car.
      ignition.value = withDelay(durations.fade * 2, withSpring(1, springs.bloom));
      return;
    }
    ignition.value = withSpring(busy ? 1.3 : 1, springs.settle);
  }, [busy, reduced, ignition]);

  // Light mode is the printed spec sheet, where a glowing headlight would be a
  // lie. The beam stays, quietly, as ink.
  const intensity = isDark ? 1 : 0.5;
  const lampBase = space.xl2 * geom.scale * 4;

  /**
   * Gradient stops are built from the theme's hex values rather than written as
   * rgba() strings, because colour strings are handed straight to native with
   * no parsing on the JavaScript side, and a stop the parser does not
   * understand fails at runtime where nothing here would catch it. Skia.Color
   * gives normalized channels, so the alpha ramp is ours to set.
   */
  const stops = React.useMemo(() => {
    const withAlpha = (color: string, alpha: number): Float32Array => {
      const parsed = Skia.Color(color);
      return Float32Array.of(parsed[0], parsed[1], parsed[2], alpha);
    };
    return {
      beam: [withAlpha(colors.accent, 0.26), withAlpha(colors.accent, 0)],
      lamp: [
        withAlpha(colors.glowCore, 0.95),
        withAlpha(colors.accent, 0.36),
        withAlpha(colors.accent, 0),
      ],
    };
  }, [colors.accent, colors.glowCore]);

  const beamOpacity = useDerivedValue(() => Math.min(1, ignition.value) * intensity);
  const lampOpacity = useDerivedValue(() => Math.min(1, ignition.value) * intensity);
  // Radius carries the overshoot, because opacity would clip it away.
  const lampRadius = useDerivedValue(() => lampBase * ignition.value);

  return (
    <View
      style={{ width, height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Canvas style={StyleSheet.absoluteFill}>
        {/* One mirror for the whole light, so the beam and its lamp cannot drift
            apart. Mirroring the canvas view instead would put a scale transform
            on a GPU surface, which is not something to rely on. */}
        <Group transform={mirror} origin={vec(width / 2, 0)}>
          <Group opacity={beamOpacity}>
            <Path path={geom.beam}>
              <LinearGradient
                start={vec(geom.lampX, geom.lampY)}
                end={vec(width, geom.lampY)}
                colors={stops.beam}
              />
            </Path>
          </Group>
          <Group opacity={lampOpacity}>
            <Circle cx={geom.lampX} cy={geom.lampY} r={lampRadius}>
              <RadialGradient
                c={vec(geom.lampX, geom.lampY)}
                r={lampBase}
                colors={stops.lamp}
              />
            </Circle>
          </Group>
        </Group>
      </Canvas>

      {/* `start`, not `left`: the mirrored light lands at width minus lampX, and
          only a start-edge car keeps its nose under it in both directions. */}
      <View style={{ position: 'absolute', start: geom.carX, top: geom.carY }}>
        <CarSilhouette width={geom.carWidth} emphasis="hero" />
      </View>
    </View>
  );
}
