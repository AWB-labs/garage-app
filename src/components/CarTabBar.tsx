import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Platform, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, GlassSurface, Icon, PressableScale, type IconName } from '@/components/ui';
import { durations, radius, space, springs, useDirection, useMotion, useTheme } from '@/theme';

const TAB_ICONS: Record<string, IconName> = {
  index: 'gauge',
  timeline: 'timeline',
  fuel: 'fuel',
  issues: 'alert',
  notes: 'note',
  stats: 'stats',
};

const BAR_HEIGHT = 62;
/** Gap between the glass and everything inside it. */
const BAR_INSET = space.xs;
/** How much height the lens gives up at full stretch, so it reads as one drop. */
const LENS_SQUASH = 0.14;
/** Furthest the lens stretches, in cells, however long the jump. */
const LENS_STRETCH_MAX = 0.35;

/** Distance from the bottom of the screen to the bottom of the bar. */
function useBarOffset(): number {
  const { bottom } = useSafeAreaInsets();
  // iOS only reserves a strip for the home indicator, which the system's own
  // floating bar also dips into. Android's inset can be three real buttons.
  return Platform.OS === 'ios' ? Math.max(bottom - space.md, space.md) : bottom + space.sm;
}

/**
 * How much of the bottom of a section screen the floating bar covers.
 *
 * The bar takes no layout space, which is what lets content run underneath it,
 * so every section owes this much padding at the end of its scroll content and
 * under anything it pins to the bottom. A section that forgets has a last row
 * nobody can reach.
 */
export function useTabBarClearance(): number {
  return useBarOffset() + BAR_HEIGHT;
}

/**
 * The section bar: a floating pane of glass with an amber lens sliding between
 * six fixed cells.
 *
 * Nothing in here animates a layout property. The cells are equal and never
 * move, so the icons cannot shove each other around mid-transition; the only
 * thing that travels is the lens, and it stretches with a transform.
 */
export function CarTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const { flipX, isRTL } = useDirection();
  const offset = useBarOffset();
  const [rowWidth, setRowWidth] = React.useState(0);

  const cellWidth = rowWidth / state.routes.length;

  // The lens is two springs, not one: its leading edge leaves first and the
  // trailing edge catches up. The gap between them is the stretch, which is
  // what makes it move like a liquid rather than like a slider. Both are
  // clamped, so it arrives and stops, and can never spill past the glass.
  const lead = useSharedValue(0);
  const trail = useSharedValue(0);
  const placed = React.useRef(false);

  React.useEffect(() => {
    if (cellWidth === 0) return;
    // The cells reverse themselves under RTL, the lens does not: translateX is
    // the one thing Yoga never mirrors, so the travel is signed by hand.
    const target = state.index * cellWidth * flipX;
    if (!placed.current) {
      // First measure lands the lens without a slide.
      placed.current = true;
      lead.value = target;
      trail.value = target;
      return;
    }
    if (reduced) {
      lead.value = withTiming(target, { duration: durations.fadeFast });
      trail.value = withTiming(target, { duration: durations.fadeFast });
      return;
    }
    lead.value = withSpring(target, { ...springs.snappy, overshootClamping: true });
    trail.value = withSpring(target, { ...springs.settle, overshootClamping: true });
  }, [state.index, cellWidth, reduced, flipX, lead, trail]);

  const lensStyle = useAnimatedStyle(() => {
    const stretch = cellWidth > 0 ? Math.min(Math.abs(lead.value - trail.value) / cellWidth, LENS_STRETCH_MAX) : 0;
    return {
      transform: [
        { translateX: (lead.value + trail.value) / 2 },
        { scaleX: 1 + stretch },
        { scaleY: 1 - stretch * LENS_SQUASH },
      ],
    };
  });

  const onRowLayout = (e: LayoutChangeEvent) => {
    const width = Math.round(e.nativeEvent.layout.width);
    setRowWidth((prev) => (prev === width ? prev : width));
  };

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', start: 0, end: 0, bottom: 0 }}
    >
      {/* Content is meant to show through the glass, not in the strip below it,
          where a half line of text would sit under the home indicator. */}
      <LinearGradient
        pointerEvents="none"
        colors={[colors.bgClear, colors.bg]}
        style={{ position: 'absolute', start: 0, end: 0, bottom: 0, height: offset + BAR_HEIGHT / 2 }}
      />
      <GlassSurface
        radius={BAR_HEIGHT / 2}
        style={{
          height: BAR_HEIGHT,
          marginHorizontal: space.md,
          marginBottom: offset,
          padding: BAR_INSET,
        }}
      >
        <View
          accessibilityRole="tablist"
          onLayout={onRowLayout}
          style={{ flex: 1, flexDirection: 'row' }}
        >
          {cellWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  start: 0,
                  width: cellWidth,
                  borderRadius: radius.pill,
                  backgroundColor: colors.glow,
                },
                lensStyle,
              ]}
            />
          ) : null}

          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label = options.title ?? route.name;
            const active = state.index === index;

            const onPress = () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (active || event.defaultPrevented) return;
              // Nothing is passed along: the [id] belongs to the parent car route,
              // and every section finds its car through useRouteVehicle().
              navigateToTab(route.key);
            };

            return (
              <PressableScale
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
                // The labels cannot grow in a cell this narrow, so at large text
                // sizes a long press shows the section name big, the way the
                // system's own bar answers the same problem.
                accessibilityShowsLargeContentViewer
                accessibilityLargeContentTitle={label}
                onPress={onPress}
                pressedScale={0.92}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs }}
              >
                <Icon
                  name={TAB_ICONS[route.name] ?? 'dot'}
                  size={20}
                  color={active ? colors.accentText : colors.textSecondary}
                />
                <AppText
                  variant="label"
                  color={active ? 'accentText' : 'textSecondary'}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.1}
                  // Arabic joins, so tracking prises the letters of a word apart
                  // rather than airing it out. The Arabic label token sets 0 for
                  // that reason; this override has to respect it.
                  style={{ fontSize: 9, letterSpacing: isRTL ? 0 : 0.2 }}
                >
                  {label}
                </AppText>
              </PressableScale>
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}
