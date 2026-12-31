import { Canvas, Circle, Group, RadialGradient, Skia, vec } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import React from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CarSilhouette } from '@/components/signature/CarSilhouette';
import {
  AppText,
  BackLink,
  Button,
  Card,
  HeaderAction,
  Icon,
  PressableScale,
  ReminderPill,
  Screen,
  SectionHeader,
  SegmentedControl,
  SERVICE_ICONS,
  SpecRow,
} from '@/components/ui';
import { useT } from '@/i18n';
import { resolveCarImage } from '@/lib/carImage';
import { CORE_FLUIDS, fluidRule, sortFluids } from '@/lib/fluids';
import { formatDecimal } from '@/lib/format';
import { fluidLabel, ownedLabel, quantityLabel, reminderStateLabel, ruleLabel } from '@/lib/labels';
import { ownedFor } from '@/lib/ownership';
import { isCutout, photoSource } from '@/lib/photos';
import { reminderStatus, sortByUrgency, type ReminderStatus } from '@/lib/reminders';
import { FLUID_TYPES, type Fluid, type Vehicle } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useRouteVehicle } from '@/lib/useRouteVehicle';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { useSheetsStore } from '@/stores/sheets';
import { hitTarget, radius, space, springs, useMotion, useTheme } from '@/theme';

/**
 * My car: what it is, how long it has been theirs, and what it takes to look
 * after. Pushed from the dashboard.
 *
 * Every interval on this screen is a reminder rule, the same row Service shows
 * and nags about. A fluid finds its rule by type; the rules no fluid claims are
 * listed at the end, so none of them is ever shown twice or lost between two.
 */

const HERO_HEIGHT = 190;

/**
 * Typed text with no Arabic in it runs left to right even on an Arabic screen.
 * Left to the base direction, anything opening with a number falls apart:
 * "1.6 A16XER" is drawn as "A16XER 1.6". Reading the value is safe here, where
 * it is only shown. A field being typed into must not do this: see Field.
 */
function isLatin(text: string | null): boolean {
  return text !== null && !/[\u0600-\u06FF]/.test(text);
}

/** The car and its engine, standing in one pool of amber light. */
function Hero({ vehicle, onEdit }: { vehicle: Vehicle; onEdit: () => void }) {
  const { colors, isDark } = useTheme();
  const t = useT();
  const { width } = useWindowDimensions();
  const carImageKey = useSettingsStore((s) => s.carImageKey);
  const carImage = resolveCarImage(vehicle, carImageKey);
  const engine = vehicle.enginePhotoUri;

  // Stops come from Skia.Color, not from rgba() strings: see IgnitionHero. The
  // pool is a circle as wide as the screen, flattened to the height of the
  // region, so it reaches zero on every edge of the canvas and shows none.
  const glow = React.useMemo(() => {
    const [r, g, b] = Skia.Color(colors.accent);
    return [Float32Array.of(r, g, b, isDark ? 0.24 : 0.16), Float32Array.of(r, g, b, 0)];
  }, [colors.accent, isDark]);
  const center = vec(width / 2, HERO_HEIGHT / 2);
  const reach = width / 2;

  const frame = { width: '100%', height: '100%' } as const;
  return (
    <View style={{ height: HERO_HEIGHT, marginHorizontal: -space.lg }}>
      <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Group origin={center} transform={[{ scaleY: HERO_HEIGHT / 2 / reach }]}>
          <Circle c={center} r={reach}>
            <RadialGradient c={center} r={reach} colors={glow} />
          </Circle>
        </Group>
      </Canvas>
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingHorizontal: space.lg,
        }}
      >
        <PressableScale
          accessibilityLabel={t('myCar.carPhotoA11y')}
          onPress={onEdit}
          style={{ flex: 1.35, height: HERO_HEIGHT * 0.8, alignItems: 'center', justifyContent: 'center' }}
        >
          {carImage ? (
            <Image
              source={{ uri: carImage }}
              contentFit={isCutout(vehicle.photoUri ?? carImage) ? 'contain' : 'cover'}
              style={[frame, { borderRadius: radius.md }]}
            />
          ) : (
            <CarSilhouette width={(width - space.lg * 2) * 0.54} emphasis="hero" />
          )}
        </PressableScale>
        <PressableScale
          accessibilityLabel={t(engine ? 'myCar.enginePhotoA11y' : 'myCar.addEnginePhotoA11y')}
          onPress={onEdit}
          style={{
            flex: 1,
            height: HERO_HEIGHT * (engine ? 0.8 : 0.5),
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.xs,
            borderRadius: radius.md,
            borderStyle: 'dashed',
            borderWidth: engine ? 0 : 1,
            borderColor: colors.stroke,
          }}
        >
          {engine ? (
            <Image
              source={{ uri: photoSource(engine) }}
              contentFit={isCutout(engine) ? 'contain' : 'cover'}
              style={[frame, { borderRadius: radius.md }]}
            />
          ) : (
            <>
              <Icon name="engine" size={28} color={colors.textMuted} />
              <AppText variant="label" color="textMuted" center>
                {t('myCar.addEnginePhoto')}
              </AppText>
            </>
          )}
        </PressableScale>
      </View>
    </View>
  );
}

/** How long it has been theirs, in the unit they pick right here. */
function OwnershipCard({ vehicle, onAddDate }: { vehicle: Vehicle; onAddDate: () => void }) {
  const t = useT();
  const f = useFormat();
  const ownershipUnit = useSettingsStore((s) => s.ownershipUnit);
  const setOwnershipUnit = useSettingsStore((s) => s.setOwnershipUnit);
  const owned = vehicle.purchaseDate ? ownedFor(vehicle.purchaseDate) : null;

  if (!vehicle.purchaseDate || !owned) {
    return (
      <Card>
        <AppText variant="label" color="textMuted">
          {t('myCar.owned.label')}
        </AppText>
        <AppText
          variant="small"
          color="textSecondary"
          style={{ marginTop: space.xs, marginBottom: space.md }}
        >
          {t('myCar.owned.missing')}
        </AppText>
        <Button label={t('myCar.owned.addDate')} icon="calendar" variant="ghost" onPress={onAddDate} />
      </Card>
    );
  }

  return (
    <Card>
      <View accessible accessibilityLiveRegion="polite">
        <AppText variant="label" color="textMuted">
          {t('myCar.owned.label')}
        </AppText>
        <AppText
          variant="displayXL"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ marginTop: space.xs }}
        >
          {ownedLabel(t, owned, ownershipUnit)}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {t('myCar.owned.since', { date: f.date(vehicle.purchaseDate) })}
        </AppText>
      </View>
      <View style={{ marginTop: space.lg }}>
        <SegmentedControl
          options={[
            { value: 'years', label: t('myCar.owned.unitYears') },
            { value: 'days', label: t('myCar.owned.unitDays') },
          ]}
          value={ownershipUnit}
          onChange={setOwnershipUnit}
        />
      </View>
    </Card>
  );
}

function FluidCard({ fluid, status }: { fluid: Fluid; status: ReminderStatus | undefined }) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const openSheet = useSheetsStore((s) => s.open);
  const label = fluidLabel(t, fluid);
  const product = [fluid.brand, fluid.grade].filter(Boolean).join(' · ');
  const quantity = fluid.liters !== null ? quantityLabel(t, fluid.liters) : null;
  const rule = (status && ruleLabel(t, f, status.rule)) ?? t('myCar.fluids.noRule');
  const notes = (fluid.notes ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <Card
      onPress={() => openSheet({ kind: 'fluid', vehicleId: fluid.vehicleId, fluid })}
      accessibilityLabel={t('myCar.fluids.a11y', {
        label,
        details: [product, quantity, ...notes].filter(Boolean).join('. '),
        rule: status ? `${rule}. ${reminderStateLabel(t, status.state)}` : rule,
      })}
      style={{ marginBottom: space.md }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Icon name={SERVICE_ICONS[fluid.type]} size={20} color={colors.textSecondary} />
        <AppText variant="title" numberOfLines={1} style={{ flex: 1 }}>
          {label}
        </AppText>
        {status ? <ReminderPill state={status.state} /> : null}
      </View>
      {product || quantity ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: space.md,
            marginTop: space.md,
          }}
        >
          <AppText variant="bodySemi" style={{ flex: 1 }}>
            {product}
          </AppText>
          {quantity ? <AppText variant="title">{quantity}</AppText> : null}
        </View>
      ) : null}
      <AppText
        variant="small"
        color={status ? 'textSecondary' : 'textMuted'}
        style={{ marginTop: space.xs }}
      >
        {rule}
      </AppText>
      {notes.length > 0 ? (
        <View
          style={{
            marginTop: space.md,
            paddingTop: space.md,
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
            gap: space.xs,
          }}
        >
          {notes.map((line, index) => (
            <View key={index} style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ marginTop: space.xs }}>
                <Icon name="dotFilled" size={12} color={colors.accentDim} />
              </View>
              <AppText variant="small" color="textSecondary" style={{ flex: 1 }}>
                {line}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

export default function MyCarScreen() {
  const { vehicle } = useRouteVehicle();
  const allFluids = useGarageStore((s) => s.fluids);
  const reminders = useGarageStore((s) => s.reminders);
  const openSheet = useSheetsStore((s) => s.open);
  const { colors } = useTheme();
  const { reduced, stagger, fadeDuration } = useMotion();
  const insets = useSafeAreaInsets();
  const t = useT();
  const f = useFormat();

  const { fluids, missing, statusOf, otherRules } = React.useMemo(() => {
    const mine = vehicle ? allFluids.filter((l) => l.vehicleId === vehicle.id) : [];
    const statuses = vehicle
      ? reminders.filter((r) => r.vehicleId === vehicle.id).map((r) => reminderStatus(r, vehicle, t))
      : [];
    const byFluid = new Map<string, ReminderStatus>();
    for (const fluid of mine) {
      const rule = fluidRule(reminders, fluid);
      const status = statuses.find((s) => s.rule.id === rule?.id);
      if (status) byFluid.set(fluid.id, status);
    }
    const claimed = new Set([...byFluid.values()].map((s) => s.rule.id));
    return {
      fluids: sortFluids(mine, FLUID_TYPES),
      missing: CORE_FLUIDS.filter((type) => !mine.some((l) => l.type === type)),
      statusOf: byFluid,
      otherRules: sortByUrgency(statuses.filter((s) => !claimed.has(s.rule.id))),
    };
  }, [allFluids, reminders, vehicle, t]);

  if (!vehicle) return null;

  const editDetails = () => openSheet({ kind: 'carDetails', vehicle });
  const enter = (index: number) =>
    reduced
      ? FadeIn.duration(fadeDuration)
      : FadeInDown.delay(stagger(index))
          .springify()
          .damping(springs.settle.damping)
          .stiffness(springs.settle.stiffness)
          .mass(springs.settle.mass)
          .overshootClamping(1);

  const measured = (value: number | null, unit: string): string | null =>
    value === null ? null : t('myCar.spec.value', { value: formatDecimal(value, 0), unit });
  const specs: { key: string; label: string; value: string | null; ltr?: boolean }[] = [
    { key: 'engine', label: t('myCar.spec.engine'), value: vehicle.engine, ltr: isLatin(vehicle.engine) },
    { key: 'gearbox', label: t('myCar.spec.gearbox'), value: vehicle.gearbox, ltr: isLatin(vehicle.gearbox) },
    {
      key: 'displacement',
      label: t('myCar.spec.displacement'),
      value: measured(vehicle.displacementCc, t('myCar.unit.cc')),
    },
    { key: 'power', label: t('myCar.spec.power'), value: measured(vehicle.powerHp, t('myCar.unit.hp')) },
    { key: 'torque', label: t('myCar.spec.torque'), value: measured(vehicle.torqueNm, t('myCar.unit.nm')) },
    { key: 'wheels', label: t('myCar.spec.wheels'), value: vehicle.wheelSize, ltr: true },
  ];
  const described = specs.some((s) => s.value !== null);
  const name = vehicle.nickname ?? `${vehicle.make} ${vehicle.model}`;

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xl3 }}
      >
        <BackLink />
        <Animated.View entering={enter(0)}>
          <AppText variant="displayXL" accessibilityRole="header" style={{ marginTop: space.sm }}>
            {t('myCar.title')}
          </AppText>
          <Hero vehicle={vehicle} onEdit={editDetails} />
          <AppText variant="displayL">{t('myCar.heading', { name, year: vehicle.year })}</AppText>
        </Animated.View>

        <Animated.View entering={enter(1)} style={{ marginTop: space.lg }}>
          <OwnershipCard vehicle={vehicle} onAddDate={editDetails} />
        </Animated.View>

        <Animated.View entering={enter(2)}>
          <SectionHeader
            overline={t('myCar.about.overline')}
            title={t('myCar.about.title')}
            accessory={<HeaderAction icon="edit" label={t('myCar.edit')} onPress={editDetails} />}
          />
          {described ? null : (
            <AppText variant="small" color="textSecondary" style={{ marginBottom: space.lg }}>
              {t('myCar.about.empty')}
            </AppText>
          )}
          <SpecRow
            first={described}
            label={t('myCar.spec.odometer')}
            value={f.mileage(vehicle.currentMileage)}
          />
          {specs.map((s) =>
            s.value !== null ? (
              <SpecRow key={s.key} label={s.label} value={s.value} ltr={s.ltr} />
            ) : null
          )}
          {vehicle.plate ? <SpecRow label={t('myCar.spec.plate')} value={vehicle.plate} ltr /> : null}
          {vehicle.vin ? <SpecRow label={t('myCar.spec.vin')} value={vehicle.vin} ltr /> : null}
          {vehicle.chassisNumber ? (
            <SpecRow label={t('myCar.spec.chassisNumber')} value={vehicle.chassisNumber} ltr />
          ) : null}
          {vehicle.engineNumber ? (
            <SpecRow label={t('myCar.spec.engineNumber')} value={vehicle.engineNumber} ltr />
          ) : null}
          {vehicle.licenseExpiry ? (
            <SpecRow label={t('myCar.spec.licenseExpiry')} value={f.date(vehicle.licenseExpiry)} />
          ) : null}
        </Animated.View>

        <Animated.View entering={enter(3)}>
          <SectionHeader
            overline={t('myCar.fluids.overline')}
            title={t('myCar.fluids.title')}
            accessory={
              <HeaderAction
                label={t('myCar.fluids.add')}
                onPress={() => openSheet({ kind: 'fluid', vehicleId: vehicle.id })}
              />
            }
          />
          {fluids.map((fluid) => (
            <FluidCard key={fluid.id} fluid={fluid} status={statusOf.get(fluid.id)} />
          ))}
          {missing.map((type) => {
            const label = fluidLabel(t, { type, customLabel: null });
            return (
              <PressableScale
                key={type}
                accessibilityLabel={t('myCar.fluids.addA11y', { label })}
                onPress={() => openSheet({ kind: 'fluid', vehicleId: vehicle.id, prefillType: type })}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.sm,
                  minHeight: hitTarget + space.md,
                  paddingHorizontal: space.lg,
                  marginBottom: space.md,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: colors.stroke,
                }}
              >
                <Icon name={SERVICE_ICONS[type]} size={20} color={colors.textMuted} />
                <AppText variant="bodyMedium" style={{ flex: 1 }}>
                  {label}
                </AppText>
                <AppText variant="small" color="textMuted">
                  {t('myCar.fluids.notSet')}
                </AppText>
                <Icon name="plus" size={16} color={colors.accentText} strokeWidth={1.8} />
              </PressableScale>
            );
          })}
        </Animated.View>

        <Animated.View entering={enter(4)}>
          <SectionHeader
            overline={t('myCar.rules.overline')}
            title={t('myCar.rules.title')}
            accessory={
              <HeaderAction
                label={t('myCar.rules.add')}
                onPress={() => openSheet({ kind: 'reminder', vehicleId: vehicle.id })}
              />
            }
          />
          {otherRules.length === 0 ? (
            <AppText variant="small" color="textSecondary">
              {t('myCar.rules.empty')}
            </AppText>
          ) : (
            otherRules.map((status) => {
              const rule = ruleLabel(t, f, status.rule) ?? t('myCar.fluids.noRule');
              return (
                <PressableScale
                  key={status.rule.id}
                  accessibilityLabel={t('myCar.rules.a11y', {
                    label: status.label,
                    state: reminderStateLabel(t, status.state),
                    rule,
                  })}
                  onPress={() =>
                    openSheet({ kind: 'reminder', vehicleId: vehicle.id, rule: status.rule })
                  }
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
                  <Icon
                    name={SERVICE_ICONS[status.rule.serviceType]}
                    size={20}
                    color={colors.textSecondary}
                  />
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodySemi">{status.label}</AppText>
                    <AppText variant="small" color="textSecondary">
                      {rule}
                    </AppText>
                  </View>
                  <ReminderPill state={status.state} />
                </PressableScale>
              );
            })
          )}
        </Animated.View>
      </ScrollView>
    </Screen>
  );
}
