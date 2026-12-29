import { Canvas, Circle, Line, Path, Skia, vec } from '@shopify/react-native-skia';
import React from 'react';
import { View } from 'react-native';
import { useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';

import { AppText } from '@/components/ui';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/useFormat';
import { space, springs, useMotion, useTheme } from '@/theme';

export interface FuelGaugeProps {
  /** Average distance per liter, always in kilometers. Null until something is measured. */
  kmPerLiter: number | null;
  /** The same consumption the other way up, for the screen reader. */
  litersPer100?: number;
  width: number;
}

/**
 * The fuel dial: a half circle in the health gauge's grammar, hairline ticks
 * and one thin needle that springs in and settles.
 *
 * The needle and its sweep are amber at every reading. The health gauge earns
 * its red because a low score is a fault; 7 km per liter is a fault in a
 * hatchback and a good day in a truck, and the dial does not know which it is
 * looking at. Like every instrument in the app it does not mirror under RTL.
 */
const START_DEG = 180;
const SWEEP_DEG = 180;
/**
 * Full scale, in km per liter. The dial takes the first that leaves the needle
 * some room, so a hybrid is not pinned to the stop. Compared in kilometers
 * whatever the display unit, or switching to miles would move the needle.
 */
const SCALES = [20, 30, 50];
const HEADROOM = 0.9;
const TICKS = 40;

export function FuelGauge({ kmPerLiter, litersPer100, width }: FuelGaugeProps) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const t = useT();
  const f = useFormat();

  const value = kmPerLiter ?? 0;
  const scale = SCALES.find((s) => value <= s * HEADROOM) ?? SCALES[SCALES.length - 1];
  const target = Math.min(value / scale, 1);

  const dial = React.useMemo(() => {
    const pad = space.xs;
    const outerR = width / 2 - pad;
    const cx = width / 2;
    const cy = pad + outerR;
    const arcR = outerR - space.xl2;
    const minor = Skia.PathBuilder.Make();
    const major = Skia.PathBuilder.Make();
    for (let i = 0; i <= TICKS; i += 1) {
      const isMajor = i % 5 === 0;
      const a = ((START_DEG + (i / TICKS) * SWEEP_DEG) * Math.PI) / 180;
      const len = isMajor ? space.lg : space.sm;
      const path = isMajor ? major : minor;
      path.moveTo(cx + Math.cos(a) * (outerR - len), cy + Math.sin(a) * (outerR - len));
      path.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    }
    const arc = Skia.PathBuilder.Make();
    arc.addArc({ x: cx - arcR, y: cy - arcR, width: arcR * 2, height: arcR * 2 }, START_DEG, SWEEP_DEG);
    // The pivot sits on the flat edge, so the canvas runs one hub past it.
    return {
      cx,
      cy,
      minor: minor.build(),
      major: major.build(),
      arc: arc.build(),
      needleR: arcR - space.xs,
      height: Math.ceil(cy + space.sm),
    };
  }, [width]);

  const progress = useSharedValue(reduced ? target : 0);
  React.useEffect(() => {
    progress.value = reduced ? target : withSpring(target, springs.settle);
  }, [target, reduced, progress]);

  const sweepEnd = useDerivedValue(() => Math.max(0.001, Math.min(1, progress.value)), [progress]);
  const tip = useDerivedValue(() => {
    // The spring overshoots. Clamped to the dial, or a reading near either stop
    // would swing the needle below the flat edge and off the canvas.
    const p = Math.max(0, Math.min(1, progress.value));
    const a = ((START_DEG + p * SWEEP_DEG) * Math.PI) / 180;
    return vec(dial.cx + Math.cos(a) * dial.needleR, dial.cy + Math.sin(a) * dial.needleR);
  }, [progress, dial]);

  return (
    <View
      accessible={kmPerLiter !== null}
      accessibilityLabel={
        kmPerLiter !== null && litersPer100 !== undefined
          ? t('fuel.gauge.a11y', { economy: f.economy(kmPerLiter), per100: f.per100(litersPer100) })
          : undefined
      }
      style={{ alignItems: 'center' }}
    >
      <Canvas style={{ width, height: dial.height }} pointerEvents="none">
        <Path path={dial.minor} style="stroke" strokeWidth={1} color={colors.hairline} />
        <Path path={dial.major} style="stroke" strokeWidth={1.5} color={colors.stroke} />
        <Path path={dial.arc} style="stroke" strokeWidth={3} color={colors.hairline} />
        {kmPerLiter !== null ? (
          <Path
            path={dial.arc}
            style="stroke"
            strokeWidth={3}
            strokeCap="butt"
            color={colors.accent}
            start={0}
            end={sweepEnd}
          />
        ) : null}
        <Line
          p1={vec(dial.cx, dial.cy)}
          p2={tip}
          color={kmPerLiter !== null ? colors.accent : colors.stroke}
          strokeWidth={2}
        />
        <Circle cx={dial.cx} cy={dial.cy} r={5} color={colors.stroke} />
        <Circle cx={dial.cx} cy={dial.cy} r={2} color={colors.bg} />
      </Canvas>
      {kmPerLiter !== null ? (
        <View style={{ alignItems: 'center', marginTop: space.sm }}>
          <AppText variant="displayXL">{f.economyValue(kmPerLiter)}</AppText>
          <AppText variant="label" color="textMuted">
            {t('fuel.gauge.perLiter', { unit: f.unitLabel })}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
