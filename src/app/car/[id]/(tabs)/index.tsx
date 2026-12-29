import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { CarHeader } from '@/components/CarHeader';
import { useTabBarClearance } from '@/components/CarTabBar';
import { CarSilhouette } from '@/components/signature/CarSilhouette';
import { HealthGauge } from '@/components/signature/HealthGauge';
import { Odometer } from '@/components/signature/Odometer';
import { RadialFab } from '@/components/signature/RadialFab';
import {
  AppText,
  Card,
  Icon,
  Pill,
  PressableScale,
  ReminderPill,
  Screen,
  type IconName,
} from '@/components/ui';
import { useT, type TFunction } from '@/i18n';
import { resolveCarImage } from '@/lib/carImage';
import { kmToDisplay } from '@/lib/format';
import { healthScore } from '@/lib/health';
import { ownedLabel, reminderStateLabel, serviceLabel } from '@/lib/labels';
import { ownedFor } from '@/lib/ownership';
import { reminderStatus, sortByUrgency, type ReminderStatus } from '@/lib/reminders';
import { useFormat, type Formatters } from '@/lib/useFormat';
import { useRouteVehicle } from '@/lib/useRouteVehicle';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { durations, forwardChevron, space, springs, useDirection, useMotion, useTheme } from '@/theme';

/**
 * The per-car home: an instrument cluster. Full-bleed hero over a dot-matrix
 * backdrop, the odometer roll, the health gauge, the next-up strip, and the
 * radial FAB. Layout is deliberately asymmetric: no two adjacent cards share
 * a width.
 */

/** Fine pixel-LCD dot grid behind the hero cluster. One canvas for the region. */
const DotMatrix = React.memo(function DotMatrix({
  width,
  height,
  color,
}: {
  width: number;
  height: number;
  color: string;
}) {
  const path = React.useMemo(() => {
    const p = Skia.PathBuilder.Make();
    const gap = space.lg;
    for (let y = gap / 2; y < height; y += gap) {
      for (let x = gap / 2; x < width; x += gap) {
        p.addCircle(x, y, 1);
      }
    }
    return p.build();
  }, [width, height]);
  // The grid is symmetric about both axes, so there is nothing to mirror under
  // RTL: only the pinning edge has to stop being a physical one.
  return (
    <Canvas
      pointerEvents="none"
      style={{ position: 'absolute', start: 0, top: 0, width, height, opacity: 0.5 }}
    >
      <Path path={path} color={color} />
    </Canvas>
  );
});

/** "1,000 km or 10 days left", or "Overdue by 35 days". */
function dueCopy(status: ReminderStatus, t: TFunction, f: Formatters): string {
  const days = (n: number) => t('dashboard.due.days', { count: n });
  if (status.state === 'overdue') {
    if (status.daysLeft != null && status.daysLeft < 0)
      return t('dashboard.due.overdueBy', { amount: days(-status.daysLeft) });
    if (status.kmLeft != null && status.kmLeft < 0)
      return t('dashboard.due.overdueBy', { amount: f.distance(-status.kmLeft) });
    return t('domain.reminder.overdue');
  }
  const parts: string[] = [];
  if (status.kmLeft != null && status.kmLeft >= 0) parts.push(f.distance(status.kmLeft));
  if (status.daysLeft != null && status.daysLeft >= 0) parts.push(days(status.daysLeft));
  return parts.length > 0
    ? t('dashboard.due.left', { parts: parts.join(` ${t('dashboard.due.or')} `) })
    : t('dashboard.due.scheduled');
}

interface EntryRowProps {
  icon: IconName;
  title: string;
  summary: string;
  accessibilityLabel: string;
  onPress: () => void;
}

/** A way into a screen that has no tab: what it is, and the one line worth knowing. */
function EntryRow({ icon, title, summary, accessibilityLabel, onPress }: EntryRowProps) {
  const { colors } = useTheme();
  const { isRTL } = useDirection();
  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      pressedScale={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}
    >
      <Icon name={icon} size={20} color={colors.accentText} />
      <View style={{ flex: 1 }}>
        <AppText variant="title">{title}</AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={1}>
          {summary}
        </AppText>
      </View>
      <Icon name={forwardChevron(isRTL)} size={16} color={colors.textMuted} strokeWidth={1.8} />
    </PressableScale>
  );
}

export default function DashboardScreen() {
  const { id, vehicle } = useRouteVehicle();
  const reminders = useGarageStore((s) => s.reminders);
  const issues = useGarageStore((s) => s.issues);
  const services = useGarageStore((s) => s.services);
  const unit = useSettingsStore((s) => s.unit);
  const carImageKey = useSettingsStore((s) => s.carImageKey);
  const ownershipUnit = useSettingsStore((s) => s.ownershipUnit);
  const t = useT();
  const f = useFormat();
  const { colors } = useTheme();
  const { reduced, stagger, fadeDuration } = useMotion();
  const { width: windowWidth } = useWindowDimensions();
  const barClearance = useTabBarClearance();
  const [cluster, setCluster] = React.useState({ w: 0, h: 0 });

  const statuses = React.useMemo(() => {
    if (!vehicle) return [] as ReminderStatus[];
    return sortByUrgency(
      reminders.filter((r) => r.vehicleId === vehicle.id).map((r) => reminderStatus(r, vehicle, t))
    );
  }, [reminders, vehicle, t]);
  const openIssues = React.useMemo(
    () => (vehicle ? issues.filter((i) => i.vehicleId === vehicle.id && i.status !== 'fixed') : []),
    [issues, vehicle]
  );
  const lastService = React.useMemo(
    () =>
      services
        .filter((s) => s.vehicleId === vehicle?.id)
        .reduce<(typeof services)[number] | null>(
          (best, s) => (!best || +new Date(s.date) > +new Date(best.date) ? s : best),
          null
        ),
    [services, vehicle?.id]
  );
  const health = React.useMemo(
    () => healthScore(statuses, openIssues, t),
    [statuses, openIssues, t]
  );

  if (!vehicle) return null;

  const name = vehicle.nickname ?? `${vehicle.make} ${vehicle.model}`;
  const heroImage = resolveCarImage(vehicle, carImageKey);
  const displayMileage = Math.round(kmToDisplay(vehicle.currentMileage, unit));
  const gaugeWidth = Math.max(180, Math.min(300, windowWidth - space.lg * 2 - space.lg * 2));
  const topStatus: ReminderStatus | undefined = statuses[0];
  const topDue = topStatus ? dueCopy(topStatus, t, f) : null;
  const serviceSummary = lastService
    ? t('dashboard.service.last', {
        label: serviceLabel(t, lastService.type, lastService.customLabel),
        date: f.date(lastService.date),
      })
    : t('dashboard.service.none');
  const owned = vehicle.purchaseDate ? ownedFor(vehicle.purchaseDate) : null;
  const ownedSummary = owned ? ownedLabel(t, owned, ownershipUnit) : t('myCar.summary');

  const enter = (index: number) =>
    reduced
      ? FadeIn.duration(fadeDuration).reduceMotion(ReduceMotion.Never)
      : FadeInDown.springify()
          .damping(springs.settle.damping)
          .stiffness(springs.settle.stiffness)
          .overshootClamping(1)
          .delay(stagger(index));
  const shift = reduced
    ? undefined
    : LinearTransition.springify()
        .damping(springs.settle.damping)
        .stiffness(springs.settle.stiffness)
        .overshootClamping(1);

  const onClusterLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    setCluster((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
  };

  const goService = () => {
    router.push({ pathname: '/car/[id]/maintenance', params: { id: vehicle.id } } as never);
  };
  const goMyCar = () => {
    router.push({ pathname: '/car/[id]/my-car', params: { id: vehicle.id } } as never);
  };
  const goIssues = () => {
    router.navigate({ pathname: '/car/[id]/issues', params: { id: vehicle.id } } as never);
  };

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: space.lg }}>
        <CarHeader vehicle={vehicle} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        // Past the bar, then past the lamp that floats above it.
        contentContainerStyle={{ paddingBottom: barClearance + space.xl5 + space.xl3 }}
      >
        {/* The full-bleed hero cluster: car, name, plate, odometer, all over one dot grid. */}
        <View onLayout={onClusterLayout} style={{ position: 'relative' }}>
          {cluster.w > 0 ? <DotMatrix width={cluster.w} height={cluster.h} color={colors.hairline} /> : null}
          <Animated.View entering={enter(0)}>
            {heroImage ? (
              <Image
                source={{ uri: heroImage }}
                contentFit="contain"
                style={{ width: '100%', height: 190 }}
                transition={durations.fade}
                accessibilityLabel={name}
              />
            ) : (
              <View style={{ alignItems: 'center', paddingTop: space.lg }}>
                <CarSilhouette width={Math.min(windowWidth - space.xl3 * 2, 340)} emphasis="hero" />
              </View>
            )}
            <View style={{ paddingHorizontal: space.lg, marginTop: space.md }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  gap: space.md,
                }}
              >
                <AppText variant="displayXL" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {name}
                </AppText>
                {vehicle.plate ? (
                  <View style={{ marginBottom: space.xs }}>
                    <Pill label={vehicle.plate} />
                  </View>
                ) : null}
              </View>
              <AppText variant="label" color="textMuted" style={{ marginTop: space.xs }}>
                {vehicle.year} · {vehicle.make} {vehicle.model}
              </AppText>
            </View>
          </Animated.View>
          <Animated.View
            entering={enter(1)}
            style={{ paddingHorizontal: space.lg, marginTop: space.xl, paddingBottom: space.xl }}
          >
            <AppText variant="label" color="textMuted" style={{ marginBottom: space.sm }}>
              {t('dashboard.odometer')}
            </AppText>
            <Odometer value={displayMileage} unit={unit} />
          </Animated.View>
        </View>

        <Animated.View entering={enter(2)} style={{ paddingHorizontal: space.lg, marginTop: space.sm }}>
          <Card>
            <HealthGauge score={health.score} deductions={health.deductions} width={gaugeWidth} />
          </Card>
        </Animated.View>

        {/* Next up strip: one wide card, one narrow. Different widths, always. */}
        <Animated.View
          entering={enter(3)}
          layout={shift}
          style={{ flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, marginTop: space.lg }}
        >
          <Card
            onPress={goService}
            accessibilityLabel={
              topStatus && topDue
                ? t('dashboard.nextUp.a11y', {
                    label: topStatus.label,
                    state: reminderStateLabel(t, topStatus.state),
                    due: topDue,
                  })
                : t('dashboard.nextUp.emptyA11y')
            }
            style={{ flex: 1.7 }}
          >
            <AppText variant="label" color="textMuted">
              {t('dashboard.nextUp')}
            </AppText>
            {topStatus ? (
              <>
                <AppText variant="title" numberOfLines={1} style={{ marginTop: space.xs }}>
                  {topStatus.label}
                </AppText>
                <View style={{ flexDirection: 'row', marginTop: space.sm }}>
                  <ReminderPill state={topStatus.state} />
                </View>
                <AppText variant="small" color="textSecondary" style={{ marginTop: space.sm }}>
                  {topDue}
                </AppText>
              </>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm }}>
                <Icon name="clock" size={18} color={colors.textMuted} />
                <AppText variant="small" color="textSecondary" style={{ flexShrink: 1 }}>
                  {t('dashboard.nextUp.empty')}
                </AppText>
              </View>
            )}
          </Card>
          <Card
            onPress={goIssues}
            accessibilityLabel={
              openIssues.length > 0
                ? t('dashboard.issues.a11y', { count: openIssues.length })
                : t('dashboard.issues.noneA11y')
            }
            style={{ flex: 1 }}
          >
            <AppText variant="label" color="textMuted">
              {t('nav.issues')}
            </AppText>
            {openIssues.length > 0 ? (
              <>
                <AppText variant="numL" style={{ marginTop: space.xs }}>
                  {openIssues.length}
                </AppText>
                <AppText variant="small" color="textSecondary" style={{ marginTop: space.xs }}>
                  {t('dashboard.issues.openCount', { count: openIssues.length })}
                </AppText>
              </>
            ) : (
              <>
                <View style={{ marginTop: space.sm }}>
                  <Icon name="check" size={20} color={colors.successText} />
                </View>
                <AppText variant="small" color="textSecondary" style={{ marginTop: space.xs }}>
                  {t('dashboard.issues.none')}
                </AppText>
              </>
            )}
          </Card>
        </Animated.View>

        {/* The two screens without a tab. This is the way in to both. */}
        <Animated.View
          entering={enter(4)}
          layout={shift}
          style={{ paddingHorizontal: space.lg, marginTop: space.md }}
        >
          <Card padding={0}>
            <EntryRow
              icon="car"
              title={t('myCar.title')}
              summary={ownedSummary}
              accessibilityLabel={t('dashboard.myCar.a11y', { summary: ownedSummary })}
              onPress={goMyCar}
            />
            <View style={{ height: 1, marginHorizontal: space.lg, backgroundColor: colors.hairline }} />
            <EntryRow
              icon="wrench"
              title={t('nav.service')}
              summary={serviceSummary}
              accessibilityLabel={t('dashboard.service.a11y', { summary: serviceSummary })}
              onPress={goService}
            />
          </Card>
        </Animated.View>
      </ScrollView>
      <Animated.View
        entering={enter(5)}
        pointerEvents="box-none"
        style={{ position: 'absolute', end: space.lg, bottom: barClearance + space.lg }}
      >
        <RadialFab vehicleId={vehicle.id} />
      </Animated.View>
    </Screen>
  );
}
