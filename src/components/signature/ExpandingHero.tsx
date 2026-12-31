import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { durations, radius, springs, useDirection, useTheme } from '@/theme';
import { PosterCar, posterKind, posterStage } from './PosterHero';

export interface ExpandingHeroRequest {
  /** What the card was showing, from resolveCarImage. Null is the drawn car. */
  image: string | null;
  /** Window coordinates of the pressed card's image block. */
  rect: { x: number; y: number; width: number; height: number };
}

/** Matches the dashboard chrome: CarHeader minHeight. */
const HEADER_HEIGHT = 52;

/**
 * The expanding-card veneer (DESIGN.md 6.4): a clone of the pressed garage
 * card's car springs from its measured rect to where the poster stands it, while
 * the real route fades in underneath, then crossfades away. The card's own
 * backing goes on the way, so the lettering can come up behind a car that is
 * already in place. Rendered through the root Portal; purely visual, never owns
 * navigation state.
 * Reduce motion skips this entirely (plain fade push).
 */
export function ExpandingHero({ request, onDone }: { request: ExpandingHeroRequest; onDone: () => void }) {
  const { colors } = useTheme();
  const { isRTL } = useDirection();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);
  const opacity = useSharedValue(1);

  const stage = posterStage(screenWidth);
  const targetY = insets.top + HEADER_HEIGHT + stage.top;

  /**
   * Where the clone rests, measured from the start edge.
   *
   * `rect.x` came out of measureInWindow, which counts physical pixels from the
   * physical left of the screen whichever way the screen reads. The clone is
   * placed with `start` for the reason pinLeft exists (see src/theme/direction.ts):
   * a physical `left` is rewritten into `start` under a natively RTL root, so it
   * means opposite things on two phones and the clone would fly in from the
   * wrong side. Under RTL the start edge is the right one, which is why the
   * card's own width comes off the distance.
   */
  const restStart = isRTL ? screenWidth - request.rect.x - request.rect.width : request.rect.x;

  React.useEffect(() => {
    progress.value = withSpring(1, springs.settle, (finished) => {
      'worklet';
      if (finished) {
        opacity.value = withTiming(0, { duration: durations.fade }, (faded) => {
          'worklet';
          if (faded) runOnJS(onDone)();
        });
      } else {
        runOnJS(onDone)();
      }
    });
    // Mount-once choreography by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    start: interpolate(progress.value, [0, 1], [restStart, 0]),
    top: interpolate(progress.value, [0, 1], [request.rect.y, targetY]),
    width: interpolate(progress.value, [0, 1], [request.rect.width, screenWidth]),
    height: interpolate(progress.value, [0, 1], [request.rect.height, stage.height]),
    borderRadius: interpolate(progress.value, [0, 1], [radius.lg, 0]),
    opacity: opacity.value,
    overflow: 'hidden' as const,
  }));

  const backing = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.6], [1, 0], 'clamp') }));

  return (
    <Animated.View pointerEvents="none" style={[style, { alignItems: 'center', justifyContent: 'flex-end' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.inset }, backing]} />
      <PosterCar image={request.image} kind={posterKind(request.image)} width={screenWidth} />
    </Animated.View>
  );
}
