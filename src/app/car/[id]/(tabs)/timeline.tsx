import { FlashList, type FlashListProps, type ListRenderItemInfo } from '@shopify/flash-list';
import { router } from 'expo-router';
import React from 'react';
import { Platform, RefreshControl, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  runOnJS,
  useAnimatedScrollHandler,
  useSharedValue,
  type ScrollHandlerProcessed,
} from 'react-native-reanimated';

import { CarHeader } from '@/components/CarHeader';
import { useTabBarClearance } from '@/components/CarTabBar';
import { REFRESH_TRIGGER, RefreshGauge } from '@/components/signature/RefreshGauge';
import { RAIL_GUTTER, TimelineRail } from '@/components/signature/TimelineRail';
import {
  AppText,
  EmptyState,
  Icon,
  IssueStatusPill,
  PressableScale,
  Screen,
  SectionHeader,
  SeverityPill,
  type IconName,
} from '@/components/ui';
import { useT } from '@/i18n';
import { litersOf } from '@/lib/fuel';
import { gradeLabel, serviceLabel, severityLabel, statusLabel } from '@/lib/labels';
import { buildTimeline, type TimelineEvent } from '@/lib/timeline';
import type {
  FuelLog,
  Issue,
  IssueSeverity,
  MileageLog,
  Note,
  ServiceRecord,
} from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useRouteVehicle } from '@/lib/useRouteVehicle';
import { useGarageStore } from '@/stores/garage';
import { useSheetsStore } from '@/stores/sheets';
import {
  durations,
  forwardChevron,
  haptic,
  hitTarget,
  radius,
  space,
  springs,
  staggerStep,
  type ColorToken,
  useDirection,
  useMotion,
  useTheme,
} from '@/theme';

/**
 * The living event timeline: every service, fuel-up, issue, note, and mileage
 * update on one odometer tape. One Skia canvas draws the rail behind the list; the
 * scroll offset lives in a shared value so the tape and the iOS refresh
 * gauge both run entirely on the UI thread.
 */

const AnimatedFlashList = Animated.createAnimatedComponent(
  FlashList as unknown as React.ComponentType<FlashListProps<TimelineEvent>>
) as unknown as React.ComponentType<
  Omit<FlashListProps<TimelineEvent>, 'onScroll'> & {
    onScroll?: ScrollHandlerProcessed | FlashListProps<TimelineEvent>['onScroll'];
  }
>;

const NODE_SIZE = 28;
/** Rows past this index enter together: deep scrolling is never delayed. */
const STAGGER_CAP = 8;
/** After this window the mount choreography is over; later rows enter plain. */
const ENTRANCE_WINDOW_MS = staggerStep * 16;
/**
 * The Skia tape is built in coarse steps and trimmed to the exact content end
 * by the rail's clip, so growing content rebuilds the path a handful of times
 * instead of on every content-size change. A multiple of the tick cadence keeps
 * the tick phase stable as the step grows.
 */
const RAIL_PATH_STEP = 960;

/** Reanimated entering config, as accepted by Animated.View. */
type EnteringProp = React.ComponentProps<typeof Animated.View>['entering'];

const SEVERITY_TINT: Record<IssueSeverity, ColorToken> = {
  critical: 'statusOverdue',
  medium: 'statusDueSoon',
  low: 'textSecondary',
};

/** Node glyph over the rail. Solid bg so the tape never bleeds through. */
function Node({ icon, tint, ring }: { icon: IconName; tint: string; ring: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: NODE_SIZE,
        height: NODE_SIZE,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: ring,
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={14} color={tint} strokeWidth={1.8} />
    </View>
  );
}

interface RowShellProps {
  node: React.ReactNode;
  accessibilityLabel: string;
  /** Omitted for mileage rows: they are plain, not buttons. */
  onPress?: () => void;
  children: React.ReactNode;
}

/**
 * The entrance animation lives on the wrapper in renderItem, not here: rows
 * mount fresh whenever FlashList has no free cell in the pool for their event
 * kind, so the screen gates `entering` behind a one-shot mount window.
 */
function RowShell({ node, accessibilityLabel, onPress, children }: RowShellProps) {
  const { colors } = useTheme();
  const { isRTL } = useDirection();
  /**
   * The divider sits on the content column, not the row, so the hairlines
   * never cut across the Skia rail running down the gutter.
   */
  const inner = (
    <>
      <View style={{ width: RAIL_GUTTER, alignItems: 'center', paddingTop: space.xs2 }}>{node}</View>
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingBottom: space.lg,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      >
        <View style={{ flex: 1, gap: space.xs }}>{children}</View>
        {/* The chevron points at the detail, which arrives from the end edge. */}
        {onPress ? (
          <Icon
            name={forwardChevron(isRTL)}
            size={16}
            color={colors.textMuted}
            strokeWidth={1.8}
          />
        ) : null}
      </View>
    </>
  );
  const rowStyle = {
    flexDirection: 'row',
    gap: space.md,
    paddingTop: space.lg,
    minHeight: hitTarget,
  } as const;
  return onPress ? (
    <PressableScale
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      pressedScale={0.98}
      style={rowStyle}
    >
      {inner}
    </PressableScale>
  ) : (
    <View accessible accessibilityLabel={accessibilityLabel} style={rowStyle}>
      {inner}
    </View>
  );
}

/** Mono caption line: stamped date, plus the km reading where it matters. */
function RowCaption({ text }: { text: string }) {
  return (
    <AppText variant="label" color="textMuted">
      {text}
    </AppText>
  );
}

const ServiceRow = React.memo(function ServiceRow({
  service,
  vehicleId,
}: {
  service: ServiceRecord;
  vehicleId: string;
}) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const label = serviceLabel(t, service.type, service.customLabel);
  const dateText = f.date(service.date);
  return (
    <RowShell
      accessibilityLabel={t('timeline.a11y.service', { label, date: dateText })}
      onPress={() =>
        router.push({
          pathname: '/car/[id]/service/[serviceId]',
          params: { id: vehicleId, serviceId: service.id },
        })
      }
      node={<Node icon="wrench" tint={colors.accentText} ring={colors.accentText} />}
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md }}
      >
        <AppText variant="bodySemi" style={{ flex: 1 }}>
          {label}
        </AppText>
        {service.cost != null ? (
          <AppText variant="numM" color="textSecondary">
            {f.money(service.cost)}
          </AppText>
        ) : null}
      </View>
      {service.shop ? (
        <AppText variant="small" color="textSecondary">
          {service.shop}
        </AppText>
      ) : null}
      <RowCaption
        text={t('timeline.row.caption', { date: dateText, mileage: f.mileage(service.mileage) })}
      />
    </RowShell>
  );
});

const IssueRow = React.memo(function IssueRow({
  issue,
  vehicleId,
}: {
  issue: Issue;
  vehicleId: string;
}) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const dateText = f.date(issue.createdAt);
  return (
    <RowShell
      accessibilityLabel={t('timeline.a11y.issue', {
        title: issue.title,
        severity: severityLabel(t, issue.severity),
        status: statusLabel(t, issue.status),
      })}
      onPress={() =>
        router.push({
          pathname: '/car/[id]/issue/[issueId]',
          params: { id: vehicleId, issueId: issue.id },
        })
      }
      node={<Node icon="alert" tint={colors[SEVERITY_TINT[issue.severity]]} ring={colors.hairline} />}
    >
      <AppText variant="bodySemi">{issue.title}</AppText>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <SeverityPill severity={issue.severity} />
        <IssueStatusPill status={issue.status} />
      </View>
      <RowCaption text={dateText} />
    </RowShell>
  );
});

const NoteRow = React.memo(function NoteRow({
  note,
  vehicleId,
}: {
  note: Note;
  vehicleId: string;
}) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const openSheet = useSheetsStore((s) => s.open);
  const dateText = f.date(note.createdAt);
  return (
    <RowShell
      accessibilityLabel={t('timeline.a11y.note', { date: dateText })}
      onPress={() => openSheet({ kind: 'note', vehicleId, note })}
      node={<Node icon="dot" tint={colors.textMuted} ring={colors.hairline} />}
    >
      <AppText numberOfLines={2}>{note.body}</AppText>
      <RowCaption text={dateText} />
    </RowShell>
  );
});

const MileageRow = React.memo(function MileageRow({ log }: { log: MileageLog }) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const reading = f.mileage(log.mileage);
  const dateText = f.date(log.date);
  return (
    <RowShell
      accessibilityLabel={t('timeline.a11y.mileage', { reading, date: dateText })}
      node={<Node icon="odometer" tint={colors.textMuted} ring={colors.hairline} />}
    >
      <AppText variant="numM">{reading}</AppText>
      <AppText variant="small" color="textSecondary">
        {t('timeline.mileageUpdate')}
      </AppText>
      <RowCaption text={t('timeline.row.caption', { date: dateText, mileage: reading })} />
    </RowShell>
  );
});

const FuelRow = React.memo(function FuelRow({ log }: { log: FuelLog }) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const openSheet = useSheetsStore((s) => s.open);
  const liters = f.liters(litersOf(log));
  const dateText = f.date(log.date);
  return (
    <RowShell
      accessibilityLabel={t('timeline.a11y.fuel', { liters, date: dateText })}
      onPress={() => openSheet({ kind: 'logFuel', vehicleId: log.vehicleId, log })}
      node={<Node icon="fuel" tint={colors.textSecondary} ring={colors.hairline} />}
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md }}
      >
        <AppText variant="bodySemi" style={{ flex: 1 }}>
          {t('fuel.row.title', { liters, grade: gradeLabel(t, log.grade) })}
        </AppText>
        <AppText variant="numM" color="textSecondary">
          {f.money(log.cost)}
        </AppText>
      </View>
      <RowCaption
        text={t('timeline.row.caption', { date: dateText, mileage: f.mileage(log.mileage) })}
      />
    </RowShell>
  );
});

const TimelineRow = React.memo(function TimelineRow({
  event,
  vehicleId,
}: {
  event: TimelineEvent;
  vehicleId: string;
}) {
  switch (event.kind) {
    case 'service':
      return <ServiceRow service={event.service} vehicleId={vehicleId} />;
    case 'issue':
      return <IssueRow issue={event.issue} vehicleId={vehicleId} />;
    case 'note':
      return <NoteRow note={event.note} vehicleId={vehicleId} />;
    case 'mileage':
      return <MileageRow log={event.mileage} />;
    case 'fuel':
      return <FuelRow log={event.fuel} />;
  }
});

export default function TimelineScreen() {
  const { id, vehicle } = useRouteVehicle();
  const services = useGarageStore((s) => s.services);
  const issues = useGarageStore((s) => s.issues);
  const notes = useGarageStore((s) => s.notes);
  const mileageLogs = useGarageStore((s) => s.mileageLogs);
  const fuelLogs = useGarageStore((s) => s.fuelLogs);
  const openSheet = useSheetsStore((s) => s.open);
  const { colors } = useTheme();
  const t = useT();
  const { reduced, fadeDuration, stagger } = useMotion();
  /** Clear of the floating bar. The tape stops here too, not at the screen edge. */
  const listBottomPad = useTabBarClearance() + space.xl2;

  const events = React.useMemo(
    () =>
      vehicle ? buildTimeline(vehicle.id, services, issues, notes, mileageLogs, fuelLogs) : [],
    [vehicle, services, issues, notes, mileageLogs, fuelLogs]
  );

  const scrollY = useSharedValue(0);
  /**
   * Exact content-space end of the tape, in a shared value: the rail's clip
   * follows the growing content on the UI thread, so a content-size change
   * never re-renders this screen or rebuilds the Skia path.
   */
  const railEnd = useSharedValue(0);
  const [refreshing, setRefreshing] = React.useState(false);
  /** A flag, not the sentence: the message is read at render so it follows the language. */
  const [refreshFailed, setRefreshFailed] = React.useState(false);
  const [viewport, setViewport] = React.useState({ width: 0, height: 0 });
  /** Coarse, monotone path length. Only this crosses back into React. */
  const [railPathEnd, setRailPathEnd] = React.useState(0);
  const [headerHeight, setHeaderHeight] = React.useState(0);
  const refreshBusy = React.useRef(false);
  const mounted = React.useRef(true);

  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    []
  );

  // Entrance choreography runs once per mount; rows mounted later (scroll,
  // recycling into a pool with no free cell) skip it so the list never
  // re-staggers mid-fling.
  const entranceActive = React.useRef(true);
  React.useEffect(() => {
    const t = setTimeout(() => {
      entranceActive.current = false;
    }, ENTRANCE_WINDOW_MS);
    return () => clearTimeout(t);
  }, []);

  /** iOS with motion on shows the Skia gauge; every path keeps a RefreshControl. */
  const iosGauge = Platform.OS === 'ios' && !reduced;

  const onContentSizeChange = React.useCallback(
    (_w: number, h: number) => {
      const next = Math.max(0, Math.round(h) - listBottomPad);
      railEnd.value = next;
      const step = Math.ceil(next / RAIL_PATH_STEP) * RAIL_PATH_STEP;
      setRailPathEnd((prev) => (prev >= step ? prev : step));
    },
    [railEnd, listBottomPad]
  );

  const startRefresh = React.useCallback(() => {
    if (refreshBusy.current) return;
    refreshBusy.current = true;
    setRefreshFailed(false);
    setRefreshing(true);
    /** hydrate() is cheap and local; hold briefly so the gauge spin reads. */
    const settle = new Promise((resolve) => setTimeout(resolve, 650));
    void Promise.all([useGarageStore.getState().hydrate(), settle])
      .then(() => {
        /** Confirming tick on the success path only, and only where the needle settles. */
        if (mounted.current && iosGauge) haptic.tick();
      })
      .catch(() => {
        if (mounted.current) setRefreshFailed(true);
      })
      .finally(() => {
        refreshBusy.current = false;
        if (mounted.current) setRefreshing(false);
      });
  }, [iosGauge]);

  const scrollHandler = useAnimatedScrollHandler(
    {
      onScroll: (e) => {
        scrollY.value = e.contentOffset.y;
      },
      onEndDrag: (e) => {
        if (iosGauge && e.contentOffset.y <= -REFRESH_TRIGGER) {
          runOnJS(startRefresh)();
        }
      },
    },
    [iosGauge, startRefresh]
  );

  const renderItem = React.useCallback(
    ({ item, index }: ListRenderItemInfo<TimelineEvent>) => {
      const entering: EnteringProp = !entranceActive.current
        ? undefined
        : reduced
          ? FadeIn.duration(durations.fadeFast)
          : FadeInDown.delay(stagger(Math.min(index, STAGGER_CAP)))
              .springify()
              .damping(springs.settle.damping)
              .stiffness(springs.settle.stiffness)
              .mass(springs.settle.mass)
              .overshootClamping(1);
      return (
        <Animated.View entering={entering}>
          <TimelineRow event={item} vehicleId={id} />
        </Animated.View>
      );
    },
    [id, reduced, stagger]
  );

  if (!vehicle) return null;

  const headerEntering = reduced
    ? FadeIn.duration(fadeDuration)
    : FadeInDown.delay(stagger(0))
        .springify()
        .damping(springs.settle.damping)
        .stiffness(springs.settle.stiffness)
        .mass(springs.settle.mass)
        .overshootClamping(1);

  const railTop = headerHeight + space.md;
  const showRail = events.length > 0 && viewport.height > 0 && railPathEnd > railTop;

  return (
    <Screen padded={false}>
      <View
        style={{ flex: 1 }}
        onLayout={(e) =>
          setViewport({
            width: Math.round(e.nativeEvent.layout.width),
            height: Math.round(e.nativeEvent.layout.height),
          })
        }
      >
        {showRail ? (
          /**
           * `x` is the offset from the START edge, matching the gutter column
           * Yoga puts the node glyphs in. The canvas is what mirrors under RTL
           * (see the Skia note in src/theme/direction.ts), so this must NOT be
           * flipped here as well: two flips put the rail back under the text.
           */
          <TimelineRail
            scrollY={scrollY}
            x={space.lg + RAIL_GUTTER / 2}
            top={railTop}
            end={railEnd}
            pathEnd={railPathEnd}
            width={viewport.width}
            viewportHeight={viewport.height}
          />
        ) : null}
        <AnimatedFlashList
          data={events}
          keyExtractor={(e: TimelineEvent) => e.id}
          getItemType={(e: TimelineEvent) => e.kind}
          renderItem={renderItem}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          onContentSizeChange={onContentSizeChange}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: listBottomPad }}
          refreshControl={
            /**
             * Always mounted, on both platforms: it holds the pulled-open gutter
             * while refreshing and it is the only refresh affordance a screen
             * reader can reach. On the iOS gauge path its own spinner is tinted
             * out so the Skia gauge is the single visual (DESIGN.md 6.8).
             */
            <RefreshControl
              refreshing={refreshing}
              onRefresh={startRefresh}
              tintColor={iosGauge ? 'transparent' : colors.accent}
              colors={[colors.accent]}
              progressBackgroundColor={colors.card}
            />
          }
          ListHeaderComponent={
            <View onLayout={(e) => setHeaderHeight(Math.round(e.nativeEvent.layout.height))}>
              <CarHeader vehicle={vehicle} />
              <Animated.View entering={headerEntering}>
                <SectionHeader
                  overline={t('timeline.overline')}
                  title={t('nav.timeline')}
                  accessory={
                    events.length > 0 ? (
                      <AppText variant="label" color="textMuted">
                        {t('timeline.eventCount', { count: events.length })}
                      </AppText>
                    ) : undefined
                  }
                />
              </Animated.View>
              {refreshFailed ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.xs,
                    marginBottom: space.md,
                  }}
                >
                  <Icon name="alert" size={14} color={colors.dangerText} />
                  <AppText variant="caption" color="dangerText" style={{ flex: 1 }}>
                    {t('timeline.refreshError')}
                  </AppText>
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="timeline"
              title={t('timeline.empty.title')}
              body={t('timeline.empty.body')}
              actionLabel={t('timeline.empty.action')}
              onAction={() => openSheet({ kind: 'logService', vehicleId: vehicle.id })}
            />
          }
        />
        {iosGauge ? (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: space.xs, start: 0, end: 0, alignItems: 'center' }}
          >
            <RefreshGauge scrollY={scrollY} refreshing={refreshing} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
