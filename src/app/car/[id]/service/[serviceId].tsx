import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { AppText, Button, Card, Icon, PressableScale, Screen, type IconName } from '@/components/ui';
import { useT } from '@/i18n';
import { serviceLabel } from '@/lib/labels';
import type { ServiceType } from '@/lib/types';
import { useAttribution } from '@/lib/useAttribution';
import { useFormat } from '@/lib/useFormat';
import { useGarageStore } from '@/stores/garage';
import { useSheetsStore } from '@/stores/sheets';
import {
  backChevron,
  durations,
  haptic,
  hitTarget,
  radius,
  space,
  springs,
  useDirection,
  useMotion,
  useTheme,
} from '@/theme';

/**
 * Service detail: a real expo-router route (the push target for the
 * expanding-card transition later). Root content is one full-width card
 * reading like a printed spec sheet: stamped mono labels, body values,
 * hairline rules.
 */

const TYPE_ICONS: Record<ServiceType, IconName> = {
  oil: 'oil',
  tires: 'tire',
  brakes: 'brake',
  filters: 'filter',
  battery: 'battery',
  inspection: 'inspection',
  custom: 'wrench',
};

export default function ServiceDetailScreen() {
  const { serviceId } = useLocalSearchParams<{ id: string; serviceId: string }>();
  const service = useGarageStore((s) => s.services.find((r) => r.id === serviceId));
  const fixedIssue = useGarageStore((s) => s.issues.find((i) => i.resolvedByServiceId === serviceId));
  const openSheet = useSheetsStore((s) => s.open);
  const { colors } = useTheme();
  const { reduced, stagger } = useMotion();
  const { isRTL } = useDirection();
  const t = useT();
  const f = useFormat();
  // The record knows its own car, which saves this screen an opinion about
  // route params. Empty while the record is still being found, which resolves
  // to "not shared" and prints nothing.
  const attribution = useAttribution(service?.vehicleId ?? '');
  // A flag, not the sentence: the message is translated at render time so a
  // language switch while it is showing repaints it.
  const [deleteFailed, setDeleteFailed] = React.useState(false);
  const popped = React.useRef(false);

  /** The record can vanish while this screen is open (deleted elsewhere). */
  React.useEffect(() => {
    if (!service && !popped.current) {
      popped.current = true;
      router.back();
    }
  }, [service]);

  if (!service) return null;

  const label = serviceLabel(t, service.type, service.customLabel);

  const enter = (group: number) =>
    reduced
      ? FadeIn.duration(durations.fadeFast)
      : FadeInDown.delay(stagger(group))
          .springify()
          .damping(springs.settle.damping)
          .stiffness(springs.settle.stiffness)
          .mass(springs.settle.mass)
          .overshootClamping(1);

  // Keyed by field, not by the rendered label: the label is translated copy.
  const specRows: { key: string; label: string; value: string }[] = [
    { key: 'date', label: t('service.detail.date'), value: f.date(service.date) },
    { key: 'mileage', label: t('service.detail.mileage'), value: f.mileage(service.mileage) },
  ];
  if (service.shop) {
    specRows.push({ key: 'shop', label: t('service.detail.shop'), value: service.shop });
  }
  if (service.cost != null) {
    specRows.push({ key: 'cost', label: t('service.detail.cost'), value: f.money(service.cost) });
  }
  // Last, and only on a shared car: on your own car every record has the same
  // answer and the row would be furniture.
  const loggedBy = attribution.name(service.createdBy);
  if (loggedBy) {
    specRows.push({ key: 'loggedBy', label: t('service.detail.loggedBy'), value: loggedBy });
  }

  const confirmDelete = () => {
    haptic.warn();
    Alert.alert(t('service.detail.deleteTitle'), t('service.detail.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          useGarageStore
            .getState()
            .deleteService(service.id)
            .then(() => {
              if (!popped.current) {
                popped.current = true;
                router.back();
              }
            })
            .catch(() => setDeleteFailed(true));
        },
      },
    ]);
  };

  return (
    <Screen>
      <Animated.View entering={enter(0)}>
        <PressableScale
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.xs,
            minHeight: hitTarget,
            alignSelf: 'flex-start',
            paddingEnd: space.lg,
          }}
        >
          {/* Back points the way the stack came from, which reverses with the language. */}
          <Icon name={backChevron(isRTL)} size={18} color={colors.accentText} />
          <AppText variant="smallMedium" color="accentText">
            {t('common.back')}
          </AppText>
        </PressableScale>
      </Animated.View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.xl4 }}>
        <Animated.View entering={enter(1)}>
          <Card padding={space.xl}>
            <AppText variant="label" color="textMuted">
              {t('service.detail.overline')}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm }}>
              <Icon name={TYPE_ICONS[service.type]} size={26} color={colors.accentText} />
              <AppText variant="displayL" style={{ flex: 1 }}>
                {label}
              </AppText>
            </View>

            <View style={{ marginTop: space.lg, borderTopWidth: 1, borderTopColor: colors.hairline }}>
              {specRows.map((row) => (
                <View
                  key={row.key}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    paddingVertical: space.md,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.hairline,
                  }}
                >
                  <AppText variant="label" color="textMuted" style={{ width: 88 }}>
                    {row.label}
                  </AppText>
                  <AppText alignEnd style={{ flex: 1 }}>
                    {row.value}
                  </AppText>
                </View>
              ))}
            </View>

            {service.notes ? (
              <View style={{ marginTop: space.lg }}>
                <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
                  {t('service.detail.notes')}
                </AppText>
                <AppText color="textSecondary">{service.notes}</AppText>
              </View>
            ) : null}

            {service.photoUris.length > 0 ? (
              <View style={{ marginTop: space.lg }}>
                <AppText variant="label" color="textMuted" style={{ marginBottom: space.sm }}>
                  {t('service.detail.receipts')}
                </AppText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
                  {service.photoUris.map((uri, i) => (
                    <Image
                      key={uri}
                      source={{ uri }}
                      contentFit="cover"
                      style={{ width: 96, height: 96, borderRadius: radius.sm, backgroundColor: colors.inset }}
                      accessible
                      accessibilityLabel={t('service.detail.receiptA11y', {
                        index: i + 1,
                        total: service.photoUris.length,
                      })}
                    />
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {fixedIssue ? (
              <View
                accessible
                accessibilityLabel={t('service.detail.fixedA11y', { title: fixedIssue.title })}
                style={{
                  marginTop: space.lg,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.sm,
                  padding: space.md,
                  borderRadius: radius.sm,
                  borderWidth: 1,
                  borderColor: colors.successText,
                  backgroundColor: colors.surface,
                }}
              >
                <Icon name="check" size={16} color={colors.successText} strokeWidth={1.8} />
                <AppText variant="smallMedium" color="successText" style={{ flex: 1 }}>
                  {t('service.detail.fixed', { title: fixedIssue.title })}
                </AppText>
              </View>
            ) : null}
          </Card>
        </Animated.View>

        <Animated.View
          entering={enter(2)}
          style={{ flexDirection: 'row', gap: space.md, marginTop: space.lg }}
        >
          <View style={{ flex: 1 }}>
            <Button
              label={t('common.edit')}
              variant="ghost"
              icon="edit"
              onPress={() => openSheet({ kind: 'logService', vehicleId: service.vehicleId, service })}
              full
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={t('common.delete')} variant="danger" icon="trash" onPress={confirmDelete} full />
          </View>
        </Animated.View>

        {deleteFailed ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.sm }}>
            <Icon name="alert" size={14} color={colors.dangerText} />
            <AppText variant="caption" color="dangerText">
              {t('service.detail.deleteError')}
            </AppText>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
