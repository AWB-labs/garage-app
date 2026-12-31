import { BlurMask, Canvas, Circle, Group, Oval, Path, RadialGradient, Skia, vec } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { isCutout } from '@/lib/photos';
import type { Vehicle } from '@/lib/types';
import { arabicFonts, durations, fonts, space, springs, useMotion, useTheme } from '@/theme';
import { CarSilhouette } from './CarSilhouette';

/** How much of the lettering shows above the car before the car covers it. */
const STAGE_TOP = 80;
/** The car's box, as a share of the screen. A sedan at three-quarters fills it edge to edge. */
const STAGE_RATIO = 0.54;
const STAGE_MAX_HEIGHT = 260;
/** A cutout stops just short of the glass on either side. A photograph runs off it. */
const CUTOUT_WIDTH = '96%';
/** Tape tick spacing and heights, the same ruler the drawn car stands on. */
const TICK_GAP = 9;
const TAPE_HEIGHT = 9;
/** Glow below the tape, so the light never ends on a line. */
const SPILL = space.xl5;

/**
 * Where the car stands. Exported because the expanding card has to land on
 * exactly this box, and a second copy of the numbers would drift.
 */
export function posterStage(screenWidth: number) {
  const height = Math.round(Math.min(screenWidth * STAGE_RATIO, STAGE_MAX_HEIGHT));
  return { top: STAGE_TOP, height, tape: STAGE_TOP + height + space.sm };
}

/** The drawn car's width on the poster. */
export function posterSilhouetteWidth(screenWidth: number): number {
  return Math.min(screenWidth - space.xl4, 344);
}

/**
 * The two display faces, as shares of the font size: cap height, ascent, and how
 * far a mark stands above the capitals (an alif's hamza, a ring on an A). Read
 * out of the font files: Text places a line box, and lettering that has to
 * sit behind a roof needs to be placed by its capitals.
 */
const FACES = {
  latin: { family: fonts.display, cap: 0.8, ascent: 0.984, mark: 0.21 },
  arabic: { family: arabicFonts.display, cap: 0.7, ascent: 1.303, mark: 0.3 },
} as const;

/** Lettering is measured once at this size and scaled from there. */
const REFERENCE_SIZE = 40;
/** Wide enough that no name wraps or truncates while it is being measured. */
const MEASURE_WIDTH = 4000;

/** "Astra J", or "BMW X5" where the model alone is too short to stand behind a car. */
function posterName(vehicle: Vehicle): { text: string; withMake: boolean } {
  const model = vehicle.model.trim();
  const withMake = model.length <= 2;
  return { text: (withMake ? `${vehicle.make} ${model}` : model).trim().toUpperCase(), withMake };
}

/** How a picture meets the lettering: see PosterHero. */
export type PosterKind = 'drawn' | 'cutout' | 'photo';

export function posterKind(image: string | null): PosterKind {
  if (!image) return 'drawn';
  return isCutout(image) ? 'cutout' : 'photo';
}

/** The line under the poster. The make is left out when the lettering already says it. */
export function posterCaption(vehicle: Vehicle): string {
  return posterName(vehicle).withMake ? String(vehicle.year) : `${vehicle.year} · ${vehicle.make}`;
}

export interface PosterHeroProps {
  vehicle: Vehicle;
  /** From resolveCarImage. Null draws the car instead. */
  image: string | null;
  width: number;
}

/**
 * The dashboard hero: the model name set as large as the screen allows, with
 * the car standing in front of it.
 *
 * Three kinds of picture reach this, and each one meets the lettering its own
 * way. A cutout covers the feet of the letters with its roof. A photograph has
 * an edge of its own, so the letters rise from behind that edge and the picture
 * runs the width of the screen. The drawn car is an outline you could read
 * letters through, so it stands clear below them.
 *
 * The lettering is a picture of a name the header already says, so assistive
 * tech gets the car and not the letters. It ignores text size for the same
 * reason, and because it is already fitted to the screen.
 */
export function PosterHero({ vehicle, image, width }: PosterHeroProps) {
  const { colors, isDark } = useTheme();
  const { reduced, stagger } = useMotion();
  const [measured, setMeasured] = React.useState<{ text: string; width: number } | null>(null);

  const kind = posterKind(image);
  const stage = posterStage(width);
  const height = stage.tape + TAPE_HEIGHT;
  const { text } = posterName(vehicle);
  const face = /[\u0600-\u06FF]/.test(text) ? FACES.arabic : FACES.latin;

  const lettering = React.useMemo(() => {
    if (!measured || measured.text !== text || measured.width <= 0) return null;
    const widest = ((width - space.lg * 2) / measured.width) * REFERENCE_SIZE;
    // The drawn car's roof is 31 down a 100 tall drawing that stands on the stage floor.
    const roof = stage.top + stage.height - posterSilhouetteWidth(width) * (69 / 240);
    const hidden = kind === 'cutout' ? 0.48 : kind === 'photo' ? 0.3 : 0;
    const room = kind === 'drawn' ? roof - space.lg : stage.top / (1 - hidden);
    // Anything past ASCII may carry a mark, and the highest ink has to clear the header.
    const marks = /[^\x00-\x7F]/.test(text) ? face.mark : 0;
    const size = Math.floor(Math.min(widest, (room - space.xs) / (face.cap + marks / (1 - hidden))));
    const cap = size * face.cap;
    const baseline = kind === 'drawn' ? roof - space.lg : stage.top + cap * hidden;
    return { size, cap, baseline };
  }, [measured, text, width, stage.top, stage.height, kind, face]);

  const onMeasure = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setMeasured((prev) => (prev && prev.text === text && prev.width === w ? prev : { text, width: w }));
  };

  // The one authored moment: the name comes up from behind the car.
  const rise = useSharedValue(0);
  const shown = lettering !== null;
  React.useEffect(() => {
    if (!shown) return;
    rise.value = reduced
      ? withTiming(1, { duration: durations.fadeFast })
      : withDelay(stagger(2), withSpring(1, { ...springs.settle, overshootClamping: true }));
    // Once per mount. A renamed car is refitted in place, not announced again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  const travel = reduced ? 0 : (lettering?.cap ?? 0) * 0.4;
  const riseStyle = useAnimatedStyle(() => ({
    opacity: rise.value,
    transform: [{ translateY: (1 - rise.value) * travel }],
  }));

  const ruler = React.useMemo(() => {
    const minor = Skia.PathBuilder.Make();
    const major = Skia.PathBuilder.Make();
    const count = Math.floor((width - space.md) / TICK_GAP);
    const inset = (width - count * TICK_GAP) / 2;
    for (let i = 0; i <= count; i++) {
      const x = inset + i * TICK_GAP;
      const path = i % 4 === 0 ? major : minor;
      path.moveTo(x, stage.tape + (i % 4 === 0 ? 0 : TAPE_HEIGHT / 2));
      path.lineTo(x, stage.tape + TAPE_HEIGHT);
    }
    return { minor: minor.build(), major: major.build() };
  }, [width, stage.tape]);

  // Stops come from Skia.Color, not from rgba() strings: see IgnitionHero.
  const glow = React.useMemo(() => {
    const [r, g, b] = Skia.Color(colors.accent);
    return [Float32Array.of(r, g, b, isDark ? 0.26 : 0.16), Float32Array.of(r, g, b, 0)];
  }, [colors.accent, isDark]);
  const floor = stage.top + stage.height;
  const pool = vec(width / 2, floor - space.xl3);
  const reach = width / 2;
  const drop = height + SPILL - pool.y;

  return (
    <View style={{ width, height }}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', start: 0, top: 0, width: 0, height: 0, overflow: 'hidden' }}
      >
        <View style={{ width: MEASURE_WIDTH, alignItems: 'flex-start' }}>
          <Text
            key={text}
            allowFontScaling={false}
            numberOfLines={1}
            onLayout={onMeasure}
            style={{ fontFamily: face.family, fontSize: REFERENCE_SIZE }}
          >
            {text}
          </Text>
        </View>
      </View>

      {lettering ? (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[{ position: 'absolute', start: 0, end: 0, top: 0, height: lettering.baseline }, riseStyle]}
        >
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={{
              position: 'absolute',
              start: 0,
              end: 0,
              top: lettering.baseline - lettering.size * face.ascent,
              textAlign: 'center',
              includeFontPadding: false,
              fontFamily: face.family,
              fontSize: lettering.size,
              color: colors.accentText,
            }}
          >
            {text}
          </Text>
          {/* The light falls off down the letters, so the car's roof reads against them.
              Under the canvas, because it ends on solid page and would cut the glow. */}
          <LinearGradient
            colors={[colors.bgClear, colors.bg]}
            style={{
              position: 'absolute',
              start: 0,
              end: 0,
              top: lettering.baseline - lettering.cap * 0.85,
              height: lettering.cap * 1.35,
            }}
          />
        </Animated.View>
      ) : null}

      <Canvas
        pointerEvents="none"
        style={{ position: 'absolute', start: 0, top: 0, width, height: height + SPILL }}
      >
        {/* A pool of light on the floor, flattened, and at zero before it reaches any
            edge. A photograph brings its own light and fades into plain page. */}
        {kind === 'photo' ? null : (
          <Group origin={pool} transform={[{ scaleY: drop / reach }]}>
            <Circle c={pool} r={reach}>
              <RadialGradient c={pool} r={reach} colors={glow} />
            </Circle>
          </Group>
        )}
        {kind === 'cutout' ? (
          <Oval x={space.xl} y={floor - space.xl3} width={width - space.xl * 2} height={space.xl3} color={colors.scrim}>
            <BlurMask blur={space.md} style="normal" />
          </Oval>
        ) : null}
        {/* The drawn car brings its own tape. */}
        {kind === 'drawn' ? null : (
          <>
            <Path path={ruler.minor} style="stroke" strokeWidth={1} color={colors.hairline} />
            <Path path={ruler.major} style="stroke" strokeWidth={1} color={colors.stroke} />
          </>
        )}
      </Canvas>

      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        style={{
          position: 'absolute',
          start: 0,
          end: 0,
          top: stage.top,
          height: stage.height,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <PosterCar image={image} kind={kind} width={width} />
      </View>
      {kind === 'photo' ? (
        // Runs a hair past the picture: ending on its last pixel leaves a line there.
        <LinearGradient
          pointerEvents="none"
          colors={[colors.bgClear, colors.bg, colors.bg]}
          locations={[0, 0.95, 1]}
          style={{
            position: 'absolute',
            start: 0,
            end: 0,
            top: floor - space.xl5,
            height: space.xl5 + space.xs2,
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * The picture itself, shared with the expanding card so the two cannot disagree.
 * Memoized: fitting the lettering re-renders the hero while the picture is still
 * arriving, and a new source object at that moment starts its fade over.
 */
export const PosterCar = React.memo(function PosterCar({
  image,
  kind,
  width,
}: {
  image: string | null;
  kind: PosterKind;
  width: number;
}) {
  if (!image) return <CarSilhouette width={posterSilhouetteWidth(width)} emphasis="hero" />;
  return (
    <Image
      source={{ uri: image }}
      contentFit={kind === 'photo' ? 'cover' : 'contain'}
      contentPosition={kind === 'photo' ? 'center' : 'bottom'}
      transition={durations.fade}
      style={{ width: kind === 'photo' ? '100%' : CUTOUT_WIDTH, height: '100%' }}
    />
  );
});
