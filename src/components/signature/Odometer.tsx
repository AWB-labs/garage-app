import { BlurMask, Canvas, RoundedRect } from '@shopify/react-native-skia';
import React from 'react';
import { Text, View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui';
import { useT } from '@/i18n';
import { unitLabel } from '@/lib/labels';
import type { DistanceUnit } from '@/lib/types';
import { durations, fonts, haptic, numHeroSize, space, springs, useMotion, useTheme } from '@/theme';

export interface OdometerProps {
  /** Current reading in the display unit, already converted and rounded. */
  value: number;
  /** The person's distance unit. The stamp beside the numeral is translated here. */
  unit: DistanceUnit;
}

/**
 * Signature moment 1: the odometer roll. Oversized per-digit cells in
 * ChivoMono; each digit is a vertical 0-9 strip translated on a settle
 * spring with slight overshoot. One haptic tick fires when the
 * highest-order changed digit settles. One shared glow canvas sits behind
 * the whole row. Reduce motion: digits crossfade to their final values.
 *
 * The reading itself never mirrors. An odometer is an instrument: the strip
 * runs 0-9, the most significant digit sits on the left, and the face is Chivo
 * Mono in both languages. Only the unit stamp translates, and the cluster as a
 * whole follows the language, which puts the numeral on the start edge.
 */

/** Fixed cell metrics: every digit sits in the same box, so no tabular figures are needed. */
const CELL_HEIGHT = Math.round(numHeroSize * 1.1);
const CELL_WIDTH = Math.round(numHeroSize * 0.62);
/** The strip repeats 0-9 twice so a 9 to 0 roll travels forward; a 10-cell shift is invisible. */
const STRIP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
/** One full 0-9 revolution of the strip. Shifting by this is invisible. */
const STRIP_CYCLE = 10;
/** Room for the wide pass to fall to nothing. Any less and the canvas edge cuts it off square. */
const GLOW_PAD = space.xl5;

/**
 * Roll one digit strip to `toDigit`, always forward.
 *
 * Runs on the UI thread, which is the whole point: the strip's live position is
 * the only authority on where a digit physically is. A value change landing
 * mid-roll used to be reconciled against the JS-side string, which had already
 * advanced, so the wrap check no-opped, the replacement spring inherited the
 * previous velocity, and the digit span BACKWARDS. Here nothing about the roll
 * is decided from stale JS state:
 *
 * 1. Normalize the strip into its first revolution. STRIP repeats 0-9, so a
 *    whole number of cycles is an invisible shift, and re-assigning the value
 *    cancels any in-flight spring at an equivalent spot with no stale velocity.
 * 2. Aim at the next occurrence of `toDigit` at or ahead of that position, so
 *    the strip is monotonic: the digit can only ever roll forward.
 *
 * Both steps keep the index inside STRIP's 20 cells.
 */
function rollDigit(position: SharedValue<number>, toDigit: number, leader: boolean) {
  'worklet';
  let start = position.value % STRIP_CYCLE;
  if (start < 0) start += STRIP_CYCLE;
  const target = toDigit < start ? toDigit + STRIP_CYCLE : toDigit;
  position.value = start;
  if (leader) {
    position.value = withSpring(target, springs.settle, (finished) => {
      'worklet';
      if (finished) runOnJS(haptic.tick)();
    });
  } else {
    position.value = withSpring(target, springs.settle);
  }
}

function groupDigits(n: number): string {
  return Math.max(0, Math.round(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function digitTextStyle(color: string): TextStyle {
  return {
    fontFamily: fonts.monoMedium,
    fontSize: numHeroSize,
    lineHeight: CELL_HEIGHT,
    height: CELL_HEIGHT,
    width: CELL_WIDTH,
    textAlign: 'center',
    includeFontPadding: false,
    color,
  };
}

type Register = (index: number, position: SharedValue<number> | null) => void;

interface RollingDigitProps {
  /** Stable identity: the ones place is 0 no matter how many digits exist. */
  indexFromRight: number;
  /** Initial digit; subsequent rolls are driven by the parent via the registry. */
  digit: number;
  color: string;
  register: Register;
}

const RollingDigit = React.memo(function RollingDigit({
  indexFromRight,
  digit,
  color,
  register,
}: RollingDigitProps) {
  const position = useSharedValue(digit);

  React.useEffect(() => {
    register(indexFromRight, position);
    return () => register(indexFromRight, null);
  }, [indexFromRight, position, register]);

  const rolling = useAnimatedStyle(() => ({
    transform: [{ translateY: -position.value * CELL_HEIGHT }],
  }));

  const style = digitTextStyle(color);
  return (
    <View style={{ width: CELL_WIDTH, height: CELL_HEIGHT, overflow: 'hidden' }}>
      <Animated.View style={rolling}>
        {STRIP.map((d, i) => (
          <Text key={i} allowFontScaling={false} style={style}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
});

/** Static digit or separator glyph, used by the reduce-motion crossfade path. */
function StaticGlyph({ char, color, muted }: { char: string; color: string; muted: string }) {
  const separator = char === ',';
  const style = digitTextStyle(separator ? muted : color);
  return (
    <Text
      allowFontScaling={false}
      // Let the comma keep its mono advance but pull the neighbors in.
      style={separator ? [style, { width: undefined, marginHorizontal: -space.sm }] : style}
    >
      {char}
    </Text>
  );
}

export function Odometer({ value, unit }: OdometerProps) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const t = useT();
  const [row, setRow] = React.useState({ w: 0, h: 0 });

  const display = Math.max(0, Math.round(value));
  const grouped = groupDigits(display);
  const stamp = unitLabel(t, unit);
  // Spoken, not stamped: a screen reader says the unit in full.
  const unitWord = t(unit === 'km' ? 'domain.unit.kilometers' : 'domain.unit.miles');

  const registry = React.useRef(new Map<number, SharedValue<number>>());
  const register = React.useCallback<Register>((index, position) => {
    if (position) registry.current.set(index, position);
    else registry.current.delete(index);
  }, []);

  // Drive every changed digit strip from here; only the highest-order changed
  // digit carries the completion callback, so exactly one tick fires per roll.
  const prevRef = React.useRef(display);
  React.useEffect(() => {
    const prev = prevRef.current;
    if (prev === display) return;
    prevRef.current = display;
    const len = Math.max(String(prev).length, String(display).length);
    const from = String(prev).padStart(len, '0');
    const to = String(display).padStart(len, '0');
    let leader = -1;
    for (let i = 0; i < len; i++) {
      if (from[i] !== to[i]) {
        leader = len - 1 - i;
        break;
      }
    }
    if (leader < 0) return;
    // The strings only decide WHICH digits changed and which one leads. Where a
    // strip physically is, and therefore how far forward it must roll, is read
    // on the UI thread inside rollDigit.
    for (let i = 0; i < len; i++) {
      if (from[i] === to[i]) continue;
      const indexFromRight = len - 1 - i;
      const position = registry.current.get(indexFromRight);
      if (!position) continue;
      runOnUI(rollDigit)(position, Number(to[i]), indexFromRight === leader);
    }
  }, [display]);

  const onRowLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    setRow((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
  };

  // Build the cells left to right; digits are keyed by place value so the
  // ones cell stays the ones cell when the reading gains a digit.
  const cells: React.ReactNode[] = [];
  if (!reduced) {
    let remaining = grouped.replace(/,/g, '').length;
    for (const ch of grouped) {
      if (ch === ',') {
        cells.push(<StaticGlyph key={`s${remaining}`} char="," color={colors.text} muted={colors.textMuted} />);
      } else {
        remaining -= 1;
        cells.push(
          <RollingDigit
            key={`d${remaining}`}
            indexFromRight={remaining}
            digit={Number(ch)}
            color={colors.text}
            register={register}
          />
        );
      }
    }
  }

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${grouped} ${unitWord}`}
      style={{ alignSelf: 'flex-start' }}
    >
      {row.w > 0 ? (
        <Canvas
          pointerEvents="none"
          style={{
            position: 'absolute',
            start: -GLOW_PAD,
            top: -GLOW_PAD,
            width: row.w + GLOW_PAD * 2,
            height: row.h + GLOW_PAD * 2,
          }}
        >
          {/* Layered glow: one wide soft pass, one tight hot core. Never a plain fade. */}
          <RoundedRect
            x={GLOW_PAD}
            y={GLOW_PAD}
            width={row.w}
            height={row.h}
            r={row.h / 2}
            color={colors.glow}
          >
            <BlurMask blur={space.xl2} style="normal" />
          </RoundedRect>
          <RoundedRect
            x={GLOW_PAD}
            y={GLOW_PAD + row.h * 0.2}
            width={row.w}
            height={row.h * 0.6}
            r={row.h * 0.3}
            color={colors.glowCore}
            opacity={0.08}
          >
            <BlurMask blur={space.md} style="normal" />
          </RoundedRect>
        </Canvas>
      ) : null}
      <View
        onLayout={onRowLayout}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', alignItems: 'flex-end' }}
      >
        {/*
          The digit block is its own ltr island. The row around it stays logical,
          so the numeral sits on the start edge with the stamp after it, the same
          order formatMileage writes. Inside the block the cells must not reverse:
          that would print the reading backwards.
        */}
        {reduced ? (
          <Animated.View
            key={display}
            entering={FadeIn.duration(durations.fade).reduceMotion(ReduceMotion.Never)}
            exiting={FadeOut.duration(durations.fade).reduceMotion(ReduceMotion.Never)}
            style={{ flexDirection: 'row', direction: 'ltr' }}
          >
            {grouped.split('').map((ch, i) => (
              <StaticGlyph key={i} char={ch} color={colors.text} muted={colors.textMuted} />
            ))}
          </Animated.View>
        ) : (
          <View style={{ flexDirection: 'row', direction: 'ltr' }}>{cells}</View>
        )}
        <AppText variant="label" color="textMuted" style={{ marginStart: space.sm, marginBottom: space.md }}>
          {stamp}
        </AppText>
      </View>
    </View>
  );
}
