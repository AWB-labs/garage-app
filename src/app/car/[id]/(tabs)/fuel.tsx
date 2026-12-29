import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { CarHeader } from '@/components/CarHeader';
import { useTabBarClearance } from '@/components/CarTabBar';
import { FuelGauge } from '@/components/signature/FuelGauge';
import {
  AppText,
  Button,
  EmptyState,
  HeaderAction,
  PressableScale,
  Screen,
  SectionHeader,
  SpecRow,
} from '@/components/ui';
import { useT } from '@/i18n';
import { currencyLabel } from '@/lib/format';
import {
  consumptionByMonth,
  fuelMonth,
  fuelOverall,
  fuelReadings,
  litersOf,
  type FuelReading,
  type MonthConsumption,
} from '@/lib/fuel';
import { fuelReadingLabel, gradeLabel } from '@/lib/labels';
import type { FuelLog } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useRouteVehicle } from '@/lib/useRouteVehicle';
import { useGarageStore } from '@/stores/garage';
import { useSheetsStore } from '@/stores/sheets';
import { space, springs, staggerStep, useMotion, useTheme } from '@/theme';

/**
 * The Fuel section: what the car really burns, what the month cost, and the
 * log both of those are worked out from. All of the arithmetic is in
 * src/lib/fuel.ts; nothing on this screen is stored.
 */

/** The dial stops growing here, so it stays one glance on a wide phone. */
const GAUGE_MAX = 300;
const CHART_HEIGHT = 96;
/** Columns stay thin and sit together at the start: two months are not a wall. */
const COLUMN_WIDTH = 24;
const COLUMN_SLOT = 56;
/** Rows past this index enter together: deep scrolling is never delayed. */
const ENTRANCE_CAP = 8;
/** After this window the mount choreography is over; later rows enter plain. */
const ENTRANCE_WINDOW_MS = staggerStep * 16;

/** One readout under the dial. A hairline divides it from the one before. */
function Stat({ value, label, first }: { value: string; label: string; first?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: space.xs,
        borderStartWidth: first ? 0 : 1,
        borderStartColor: colors.hairline,
      }}
    >
      <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      <AppText variant="caption" color="textMuted" center>
        {label}
      </AppText>
    </View>
  );
}

/**
 * Monthly consumption, columns from zero. Plain views rather than Skia: the
 * dial is this screen's canvas, and Yoga mirrors the month order in Arabic on
 * its own. Every column carries its figure, so there is nothing to tap for.
 */
function ConsumptionChart({ months }: { months: MonthConsumption[] }) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const max = Math.max(...months.map((m) => m.litersPer100));
  return (
    <View style={{ marginTop: space.xl2 }}>
      <AppText variant="smallMedium" accessibilityRole="header">
        {t('fuel.chart.title', { unit: f.unitLabel })}
      </AppText>
      <AppText variant="caption" color="textMuted" style={{ marginBottom: space.lg }}>
        {t('fuel.chart.caption')}
      </AppText>
      <View
        style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.hairline }}
      >
        {months.map((m, index) => (
          <View
            key={m.month}
            accessible
            accessibilityLabel={t('fuel.chart.a11y', {
              month: f.month(m.start),
              value: f.per100(m.litersPer100),
            })}
            style={{ width: COLUMN_SLOT, alignItems: 'center', justifyContent: 'flex-end' }}
          >
            <AppText variant="caption" color="textSecondary" style={{ marginBottom: space.xs }}>
              {f.per100Value(m.litersPer100)}
            </AppText>
            <View
              style={{
                width: COLUMN_WIDTH,
                height: Math.round((m.litersPer100 / max) * CHART_HEIGHT),
                borderTopStartRadius: space.xs,
                borderTopEndRadius: space.xs,
                backgroundColor: index === months.length - 1 ? colors.accent : colors.accentDim,
              }}
            />
          </View>
        ))}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', marginTop: space.xs }}
      >
        {months.map((m, index) => (
          <View key={m.month} style={{ width: COLUMN_SLOT, alignItems: 'center' }}>
            <AppText
              variant="caption"
              color={index === months.length - 1 ? 'text' : 'textMuted'}
              numberOfLines={1}
            >
              {f.month(m.start)}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const FuelRow = React.memo(function FuelRow({
  log,
  reading,
  onOpen,
}: {
  log: FuelLog;
  reading: FuelReading | undefined;
  onOpen: (log: FuelLog) => void;
}) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const title = t('fuel.row.title', {
    liters: f.liters(litersOf(log)),
    grade: gradeLabel(t, log.grade),
  });
  const readingText = fuelReadingLabel(t, f, reading);
  const cost = f.money(log.cost);
  const date = f.date(log.date);
  const mileage = f.mileage(log.mileage);
  return (
    <PressableScale
      accessibilityLabel={t('fuel.row.a11y', { title, date, mileage, cost, reading: readingText })}
      onPress={() => onOpen(log)}
      pressedScale={0.98}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
      }}
    >
      <View style={{ flex: 1, gap: space.xs2 }}>
        <AppText variant="bodySemi">{title}</AppText>
        <AppText variant="caption" color="textMuted">
          {t('fuel.row.caption', { date, mileage })}
        </AppText>
        <AppText
          variant="smallMedium"
          color={reading?.kind === 'measured' ? 'textSecondary' : 'textMuted'}
        >
          {readingText}
        </AppText>
      </View>
      <AppText variant="title">{cost}</AppText>
    </PressableScale>
  );
});

export default function FuelScreen() {
  const { vehicle } = useRouteVehicle();
  const fuelLogs = useGarageStore((s) => s.fuelLogs);
  const openSheet = useSheetsStore((s) => s.open);
  const { reduced, stagger, fadeDuration } = useMotion();
  const { width: windowWidth } = useWindowDimensions();
  const barClearance = useTabBarClearance();
  const t = useT();
  const f = useFormat();

  const vehicleId = vehicle?.id ?? '';

  const { logs, readings, overall, month, months } = React.useMemo(() => {
    const mine = fuelLogs
      .filter((l) => l.vehicleId === vehicleId)
      .sort((a, b) => +new Date(b.date) - +new Date(a.date) || b.mileage - a.mileage);
    const byId = fuelReadings(mine);
    return {
      logs: mine,
      readings: byId,
      overall: fuelOverall(byId),
      month: fuelMonth(mine, byId),
      months: consumptionByMonth(mine, byId),
    };
  }, [fuelLogs, vehicleId]);

  const entranceActive = React.useRef(true);
  React.useEffect(() => {
    const timer = setTimeout(() => {
      entranceActive.current = false;
    }, ENTRANCE_WINDOW_MS);
    return () => clearTimeout(timer);
  }, []);

  const enter = React.useCallback(
    (index: number) =>
      reduced
        ? FadeIn.duration(fadeDuration)
        : FadeInDown.delay(stagger(Math.min(index, ENTRANCE_CAP)))
            .springify()
            .damping(springs.settle.damping)
            .stiffness(springs.settle.stiffness)
            .mass(springs.settle.mass)
            .overshootClamping(1),
    [reduced, fadeDuration, stagger]
  );

  const logFuel = React.useCallback(
    () => openSheet({ kind: 'logFuel', vehicleId }),
    [openSheet, vehicleId]
  );
  const openLog = React.useCallback(
    (log: FuelLog) => openSheet({ kind: 'logFuel', vehicleId, log }),
    [openSheet, vehicleId]
  );

  const renderItem = React.useCallback(
    ({ item, index }: ListRenderItemInfo<FuelLog>) => (
      <Animated.View entering={entranceActive.current ? enter(index + 3) : undefined}>
        <FuelRow log={item} reading={readings.get(item.id)} onOpen={openLog} />
      </Animated.View>
    ),
    [enter, readings, openLog]
  );

  if (!vehicle) return null;

  // Printed apart at two sizes, so the stamp comes back out of the formatted
  // amount: which end it sits on depends on the language. Same as Stats.
  const stamp = currencyLabel(t, f.currency);
  const spent = f.money(month.spent).replace(stamp, '').trim();
  const gaugeWidth = Math.min(windowWidth - space.xl4 * 2, GAUGE_MAX);

  const header = (
    <>
      <Animated.View entering={enter(0)}>
        <SectionHeader overline={t('fuel.overline')} title={t('fuel.title')} />
        <FuelGauge
          kmPerLiter={overall?.kmPerLiter ?? null}
          litersPer100={overall?.litersPer100}
          width={gaugeWidth}
        />
        {overall ? (
          <View style={{ flexDirection: 'row', marginTop: space.xl }}>
            <Stat
              first
              value={f.per100Value(overall.litersPer100)}
              label={t('fuel.stat.per100', { unit: f.unitLabel })}
            />
            <Stat
              value={f.costPerDistance(overall.costPerKm)}
              label={t('fuel.stat.costPer', { unit: f.unitLabel })}
            />
            <Stat value={String(logs.length)} label={t('fuel.stat.count', { count: logs.length })} />
          </View>
        ) : (
          <View style={{ alignItems: 'center', marginTop: space.lg }}>
            <AppText variant="title" center>
              {t('fuel.waiting.title')}
            </AppText>
            <AppText
              variant="small"
              color="textSecondary"
              center
              style={{ marginTop: space.xs, maxWidth: 300 }}
            >
              {t('fuel.waiting.body')}
            </AppText>
          </View>
        )}
        {/* In the page rather than floating over it: the figures below are set
            at the end edge, exactly where a pinned button would sit. */}
        <View style={{ marginTop: space.xl }}>
          <Button label={t('fuel.log.action')} icon="plus" onPress={logFuel} full />
        </View>
      </Animated.View>

      <Animated.View entering={enter(1)} style={{ marginTop: space.lg }}>
        <SectionHeader overline={f.monthYear(new Date())} title={t('fuel.month.title')} />
        {month.count === 0 ? (
          <AppText variant="small" color="textSecondary">
            {t('fuel.month.empty')}
          </AppText>
        ) : (
          <>
            <View
              accessible
              accessibilityLabel={`${t('fuel.month.spent')}: ${f.money(month.spent)}`}
              style={{ marginBottom: space.lg }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                <AppText variant="numL">{spent}</AppText>
                <AppText variant="label" color="textMuted">
                  {stamp}
                </AppText>
              </View>
              <AppText variant="small" color="textSecondary">
                {t('fuel.month.spent')}
              </AppText>
            </View>
            {month.driven !== null ? (
              <SpecRow label={t('fuel.month.driven')} value={f.distance(month.driven)} />
            ) : null}
            {month.measured ? (
              <>
                <SpecRow
                  label={t('fuel.month.consumption')}
                  value={f.per100(month.measured.litersPer100)}
                />
                <SpecRow
                  label={t('fuel.stat.costPer', { unit: f.unitLabel })}
                  value={f.costPerDistance(month.measured.costPerKm)}
                />
              </>
            ) : null}
          </>
        )}
        {/* One month is a number, not a trend. */}
        {months.length > 1 ? <ConsumptionChart months={months} /> : null}
      </Animated.View>

      <Animated.View entering={enter(2)} style={{ marginTop: space.lg }}>
        <SectionHeader
          overline={t('fuel.log.overline')}
          title={t('fuel.log.title')}
          accessory={<HeaderAction label={t('fuel.log.action')} onPress={logFuel} />}
        />
      </Animated.View>
    </>
  );

  return (
    <Screen>
      <CarHeader vehicle={vehicle} />
      {logs.length === 0 ? (
        <EmptyState
          icon="fuel"
          title={t('fuel.log.emptyTitle')}
          body={t('fuel.log.emptyBody')}
          actionLabel={t('fuel.log.action')}
          onAction={logFuel}
        />
      ) : (
        <FlashList
          style={{ flex: 1 }}
          data={logs}
          keyExtractor={(log) => log.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: barClearance + space.xl2 }}
          ListHeaderComponent={header}
        />
      )}
    </Screen>
  );
}
