import { format } from 'date-fns';
import React from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CarHeader } from '@/components/CarHeader';
import { SpendChart } from '@/components/signature/SpendChart';
import {
  AppText,
  EmptyState,
  Icon,
  Screen,
  SectionHeader,
  type IconName,
} from '@/components/ui';
import { useDateLocale, useT } from '@/i18n';
import { currencyLabel } from '@/lib/format';
import { costByType, servicesPerYear, spendByMonth, totalSpent } from '@/lib/stats';
import type { ServiceType } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useRouteVehicle } from '@/lib/useRouteVehicle';
import { useGarageStore } from '@/stores/garage';
import { useSheetsStore } from '@/stores/sheets';
import { fonts, radius, space, springs, useMotion, useTheme } from '@/theme';

const TYPE_ICONS: Record<ServiceType, IconName> = {
  oil: 'oil',
  tires: 'tire',
  brakes: 'brake',
  filters: 'filter',
  battery: 'battery',
  inspection: 'inspection',
  custom: 'wrench',
};

/** Display-size hero numeral: numL is too small for the one oversized number this screen is built around. */
const HERO_SIZE = 48;
const HERO_LINE = 54;

export default function StatsScreen() {
  const { id, vehicle } = useRouteVehicle();
  const services = useGarageStore((s) => s.services);
  const openSheet = useSheetsStore((s) => s.open);
  const { colors } = useTheme();
  const { reduced, stagger } = useMotion();
  const t = useT();
  const f = useFormat();
  const locale = useDateLocale();

  const history = React.useMemo(() => services.filter((s) => s.vehicleId === id), [services, id]);
  const months = React.useMemo(() => spendByMonth(history, locale), [history, locale]);
  const byType = React.useMemo(() => costByType(history, t), [history, t]);
  const years = React.useMemo(() => servicesPerYear(history), [history]);

  if (!vehicle) return null;

  const currency = f.currency;
  const total = totalSpent(history);
  // f.money prints the amount and the stamp together, in the order the language
  // writes them ("EGP 14,250", "14,250 ج.م"). The hero sets the two apart at
  // different sizes, so the stamp comes back out rather than being sliced off a
  // fixed end: which end it sits on depends on the language.
  const stamp = currencyLabel(t, currency);
  const grouped = f.money(total).replace(stamp, '').trim();
  const count = history.length;
  // Local year, matching lib/stats and the Service log. The stored value is a
  // UTC instant, so slicing it would file a record under the wrong year. This
  // one is read as a number and never shown as text, so it takes no locale.
  const firstYear = history.reduce(
    (min, s) => Math.min(min, Number(format(new Date(s.date), 'yyyy'))),
    Number.POSITIVE_INFINITY
  );
  const countPhrase = t('stats.serviceCount', { count });
  const costless = history.filter((s) => s.cost == null).length;
  const maxTypeTotal = byType.reduce((m, entry) => Math.max(m, entry.total), 0);

  const enter = (index: number) =>
    reduced
      ? undefined
      : FadeInDown.delay(stagger(index))
          .springify()
          .damping(springs.settle.damping)
          .stiffness(springs.settle.stiffness)
          .overshootClamping(1);

  return (
    <Screen>
      <CarHeader vehicle={vehicle} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: space.xl4 }}
      >
        <SectionHeader overline={t('stats.overline')} title={t('stats.title')} />
        {count === 0 ? (
          <EmptyState
            icon="stats"
            title={t('stats.empty.title')}
            body={t('stats.empty.body')}
            actionLabel={t('stats.logService')}
            onAction={() => openSheet({ kind: 'logService', vehicleId: id })}
          />
        ) : (
          <>
            <Animated.View
              entering={enter(0)}
              accessible
              accessibilityLabel={t('stats.a11y.total', {
                amount: f.money(total),
                services: countPhrase,
                year: firstYear,
              })}
            >
              <AppText variant="label" color="textMuted" style={{ marginBottom: space.sm }}>
                {t('stats.totalSpent')}
              </AppText>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                <AppText
                  variant="numL"
                  style={{ fontFamily: fonts.monoMedium, fontSize: HERO_SIZE, lineHeight: HERO_LINE }}
                >
                  {grouped}
                </AppText>
                <AppText variant="label" color="textMuted">
                  {stamp}
                </AppText>
              </View>
              <AppText variant="caption" color="textSecondary" style={{ marginTop: space.xs }}>
                {t('stats.acrossSince', { services: countPhrase, year: firstYear })}
              </AppText>
            </Animated.View>

            <Animated.View entering={enter(1)} style={{ marginTop: space.xl2 }}>
              <SpendChart data={months} currency={currency} />
            </Animated.View>

            <Animated.View entering={enter(2)} style={{ marginTop: space.xl3 }}>
              <AppText variant="label" color="textMuted" style={{ marginBottom: space.md }}>
                {t('stats.costByCategory')}
              </AppText>
              <View style={{ gap: space.lg }}>
                {byType.map((entry, index) => {
                  const share = maxTypeTotal > 0 ? entry.total / maxTypeTotal : 0;
                  const fill = index === 0 && entry.total > 0 ? colors.accent : colors.accentDim;
                  const entryCount = t('stats.serviceCount', { count: entry.count });
                  return (
                    <View
                      key={`${entry.type}:${entry.label}`}
                      accessible
                      accessibilityLabel={t('stats.a11y.category', {
                        label: entry.label,
                        services: entryCount,
                        amount: f.money(entry.total),
                      })}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                        <Icon name={TYPE_ICONS[entry.type]} size={16} color={colors.textSecondary} />
                        <AppText variant="smallMedium" numberOfLines={1} style={{ flexShrink: 1 }}>
                          {entry.label}
                        </AppText>
                        <AppText variant="label" color="textMuted">
                          · {entry.count}
                        </AppText>
                        <View style={{ flex: 1 }} />
                        <AppText variant="smallMedium">{f.money(entry.total)}</AppText>
                      </View>
                      <View
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        style={{
                          height: space.xs,
                          borderRadius: radius.pill,
                          backgroundColor: colors.hairline,
                          marginTop: space.sm,
                          overflow: 'hidden',
                        }}
                      >
                        <View
                          style={{
                            width: `${Math.round(share * 100)}%`,
                            height: '100%',
                            borderRadius: radius.pill,
                            backgroundColor: fill,
                          }}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            </Animated.View>

            <Animated.View entering={enter(3)} style={{ marginTop: space.xl3 }}>
              <AppText variant="label" color="textMuted" style={{ marginBottom: space.sm }}>
                {t('stats.servicesPerYear')}
              </AppText>
              <View
                accessible
                accessibilityLabel={years
                  .map((y) =>
                    t('stats.a11y.yearCount', {
                      services: t('stats.serviceCount', { count: y.count }),
                      year: y.year,
                    })
                  )
                  .join(t('stats.a11y.separator'))}
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  columnGap: space.xl,
                  rowGap: space.sm,
                  borderTopWidth: 1,
                  borderTopColor: colors.hairline,
                  paddingTop: space.md,
                }}
              >
                {years.map((y) => (
                  <AppText key={y.year} variant="label" color="textSecondary">
                    {y.year} · {y.count}
                  </AppText>
                ))}
              </View>
            </Animated.View>

            {costless > 0 ? (
              <Animated.View entering={enter(4)}>
                <AppText variant="caption" color="textMuted" style={{ marginTop: space.xl2 }}>
                  {t('stats.costless', { count: costless })}
                </AppText>
              </Animated.View>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
