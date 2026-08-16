import { Image } from 'expo-image';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CarSilhouette } from '@/components/signature/CarSilhouette';
import { ExpandingHero, type ExpandingHeroRequest } from '@/components/signature/ExpandingHero';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Icon,
  Pill,
  Portal,
  PressableScale,
  Screen,
} from '@/components/ui';
import { useT } from '@/i18n';
import { resolveCarImage } from '@/lib/carImage';
import type { Vehicle } from '@/lib/types';
import { useAttribution } from '@/lib/useAttribution';
import { useFormat } from '@/lib/useFormat';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { useSheetsStore } from '@/stores/sheets';
import { space, springs, useMotion, useTheme } from '@/theme';

export default function GarageScreen() {
  const t = useT();
  const { colors } = useTheme();
  const { reduced, stagger } = useMotion();
  const vehicles = useGarageStore((s) => s.vehicles);
  const activeVehicleId = useGarageStore((s) => s.activeVehicleId);
  const openSheet = useSheetsStore((s) => s.open);
  const [expanding, setExpanding] = React.useState<ExpandingHeroRequest | null>(null);

  return (
    <Screen>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          marginTop: space.lg,
          marginBottom: space.xl,
        }}
      >
        <View>
          <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
            {t('garage.carCount', { count: vehicles.length })}
          </AppText>
          <AppText variant="displayXL">{t('garage.title')}</AppText>
        </View>
        <PressableScale
          accessibilityLabel={t('garage.settings')}
          onPress={() => router.push('/settings')}
          style={{ padding: space.sm }}
        >
          <Icon name="settings" size={22} color={colors.textSecondary} />
        </PressableScale>
      </View>

      {vehicles.length === 0 ? (
        <EmptyState
          icon="car"
          title={t('garage.empty.title')}
          body={t('garage.empty.body')}
          actionLabel={t('garage.empty.action')}
          onAction={() => openSheet({ kind: 'vehicle' })}
        />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.xl4 }}>
          {vehicles.map((vehicle, index) => (
            <Animated.View
              key={vehicle.id}
              entering={
                reduced
                  ? FadeInDown.duration(120)
                  : FadeInDown.delay(stagger(index))
                      .springify()
                      .damping(springs.settle.damping)
                      .stiffness(springs.settle.stiffness)
                      .overshootClamping(1)
              }
            >
              <GarageCard
                vehicle={vehicle}
                active={vehicle.id === activeVehicleId}
                onExpand={setExpanding}
              />
            </Animated.View>
          ))}
          <Button
            label={t('garage.addCar')}
            icon="plus"
            variant="ghost"
            full
            onPress={() => openSheet({ kind: 'vehicle' })}
          />
        </ScrollView>
      )}
      {expanding ? (
        <Portal id="garage-expand">
          <ExpandingHero request={expanding} onDone={() => setExpanding(null)} />
        </Portal>
      ) : null}
    </Screen>
  );
}

function GarageCard({
  vehicle,
  active,
  onExpand,
}: {
  vehicle: Vehicle;
  active: boolean;
  onExpand: (request: ExpandingHeroRequest) => void;
}) {
  const t = useT();
  const f = useFormat();
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const carImageKey = useSettingsStore((s) => s.carImageKey);
  const setActiveVehicle = useGarageStore((s) => s.setActiveVehicle);
  const openSheet = useSheetsStore((s) => s.open);
  const heroRef = React.useRef<View>(null);
  const name = vehicle.nickname ?? `${vehicle.make} ${vehicle.model}`;
  const spec = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
  const cardImage = resolveCarImage(vehicle, carImageKey);

  /**
   * Somebody else's car says so from the role, not from the member list: the
   * role arrives with the car on the very first sync, while the mirror of who
   * else is on it lands a cycle later, and a car that appeared out of nowhere
   * should explain itself immediately.
   */
  const { shared, others } = useAttribution(vehicle.id);
  const sharing =
    vehicle.role !== 'owner'
      ? t('garage.shared.withYou')
      : shared
        ? t('garage.shared.withOthers', { count: others })
        : null;

  const mileage = f.mileage(vehicle.currentMileage);
  const a11y = sharing
    ? t('garage.card.a11yShared', { name, spec, mileage, sharing })
    : t('garage.card.a11y', { name, spec, mileage });

  const open = () => {
    setActiveVehicle(vehicle.id);
    const push = () => router.push({ pathname: '/car/[id]', params: { id: vehicle.id } });
    if (reduced || !heroRef.current) {
      // Reduce motion: no clone, the route's plain fade carries the change.
      push();
      return;
    }
    heroRef.current.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) onExpand({ vehicle, rect: { x, y, width, height } });
      push();
    });
  };

  return (
    <Card
      accessibilityLabel={a11y}
      onPress={open}
      onLongPress={() => openSheet({ kind: 'vehicle', vehicle })}
      padding={0}
      style={{ marginBottom: space.lg, overflow: 'hidden', borderColor: active ? colors.accentText : colors.hairline }}
    >
      <View
        ref={heroRef}
        collapsable={false}
        style={{ height: 150, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' }}
      >
        {cardImage ? (
          <Image
            source={{ uri: cardImage }}
            style={{ width: '100%', height: '100%' }}
            contentFit="contain"
            transition={200}
          />
        ) : (
          <CarSilhouette width={230} emphasis="hero" />
        )}
      </View>
      <View style={{ padding: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText variant="displayL" numberOfLines={1} style={{ flex: 1, marginEnd: space.sm }}>
            {name}
          </AppText>
          {active ? <Pill label={t('garage.active')} icon="check" color="accentText" /> : null}
        </View>
        <AppText variant="small" color="textSecondary" style={{ marginTop: space.xs }}>
          {spec}
        </AppText>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: space.md,
          }}
        >
          <AppText variant="numM" color="text">
            {mileage}
          </AppText>
          {/* Both stamps sit together on the end edge. The card is one
              accessibility element, so the sharing line is already in its
              label rather than being read from here. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {sharing ? <Pill label={sharing} icon="share" color="textSecondary" /> : null}
            {vehicle.plate ? <Pill label={vehicle.plate} color="textSecondary" /> : null}
          </View>
        </View>
      </View>
    </Card>
  );
}
