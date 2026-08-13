import React from 'react';
import { Alert, View } from 'react-native';

import { useT } from '@/i18n';
import { displayToKm, kmToDisplay } from '@/lib/format';
import { serviceLabel } from '@/lib/labels';
import type { ReminderRule, ServiceType } from '@/lib/types';
import { SERVICE_TYPES } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { haptic, hitTarget, space, useTheme } from '@/theme';
import { AppText, Button, Icon, PressableScale, SegmentedControl } from '@/components/ui';
import { Field, FieldRow } from './Field';
import { GarageSheet, type GarageSheetHandle } from './GarageSheet';

export interface ReminderSheetProps {
  vehicleId: string;
  rule?: ReminderRule;
  onClose: () => void;
}

/** Recurring service reminder: by km, by days, or both. */
export function ReminderSheet({ vehicleId, rule, onClose }: ReminderSheetProps) {
  const sheetRef = React.useRef<GarageSheetHandle>(null);
  const t = useT();
  const f = useFormat();
  const { colors } = useTheme();
  const unit = useSettingsStore((s) => s.unit);
  const vehicle = useGarageStore((s) => s.vehicles.find((v) => v.id === vehicleId));
  const addReminder = useGarageStore((s) => s.addReminder);
  const updateReminder = useGarageStore((s) => s.updateReminder);
  const deleteReminder = useGarageStore((s) => s.deleteReminder);

  const [serviceType, setServiceType] = React.useState<ServiceType>(rule?.serviceType ?? 'oil');
  const [customLabel, setCustomLabel] = React.useState(rule?.customLabel ?? '');
  const [mileageInterval, setMileageInterval] = React.useState(
    rule?.mileageInterval != null ? String(Math.round(kmToDisplay(rule.mileageInterval, unit))) : ''
  );
  const [months, setMonths] = React.useState(
    rule?.timeIntervalDays != null ? String(Math.round(rule.timeIntervalDays / 30)) : ''
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const save = async () => {
    const nextErrors: Record<string, string> = {};
    const kmNum = mileageInterval.trim() === '' ? null : Number(mileageInterval.replace(/[^0-9]/g, ''));
    const monthsNum = months.trim() === '' ? null : Number(months.replace(/[^0-9]/g, ''));
    if (serviceType === 'custom' && !customLabel.trim()) {
      nextErrors.customLabel = t('sheets.field.serviceNameError');
    }
    if (kmNum == null && monthsNum == null) {
      nextErrors.mileageInterval = t('sheets.reminder.intervalError');
    }
    if (kmNum != null && kmNum <= 0) nextErrors.mileageInterval = t('sheets.reminder.distanceError');
    if (monthsNum != null && monthsNum <= 0) nextErrors.months = t('sheets.reminder.monthsError');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const fields = {
      vehicleId,
      serviceType,
      customLabel: serviceType === 'custom' ? customLabel.trim() : null,
      mileageInterval: kmNum != null ? Math.round(displayToKm(kmNum, unit)) : null,
      timeIntervalDays: monthsNum != null ? monthsNum * 30 : null,
    };
    if (rule) {
      await updateReminder({ ...rule, ...fields });
    } else {
      await addReminder({
        ...fields,
        lastDoneMileage: vehicle?.currentMileage ?? null,
        lastDoneDate: new Date().toISOString(),
      });
    }
    haptic.save();
    sheetRef.current?.dismiss();
  };

  const confirmDelete = () => {
    if (!rule) return;
    Alert.alert(t('sheets.reminder.delete'), t('sheets.reminder.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          haptic.warn();
          void deleteReminder(rule.id).then(() => sheetRef.current?.dismiss());
        },
      },
    ]);
  };

  return (
    <GarageSheet
      ref={sheetRef}
      title={rule ? t('sheets.reminder.edit') : t('sheets.reminder.add')}
      onClose={onClose}
      snapPoints={['72%']}
    >
      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {t('sheets.reminder.service')}
      </AppText>
      <View style={{ marginBottom: space.lg }}>
        <SegmentedControl
          wrap
          options={SERVICE_TYPES.map((value) => ({ value, label: serviceLabel(t, value) }))}
          value={serviceType}
          onChange={setServiceType}
        />
      </View>
      {serviceType === 'custom' ? (
        <Field
          label={t('sheets.field.serviceName')}
          value={customLabel}
          onChangeText={setCustomLabel}
          placeholder={t('sheets.field.serviceNamePlaceholder')}
          error={errors.customLabel}
        />
      ) : null}
      <FieldRow>
        <Field
          label={t('sheets.reminder.every')}
          value={mileageInterval}
          onChangeText={setMileageInterval}
          keyboardType="number-pad"
          placeholder="10000"
          unit={f.unitLabel}
          error={errors.mileageInterval}
        />
        <Field
          label={t('sheets.reminder.andOrEvery')}
          value={months}
          onChangeText={setMonths}
          keyboardType="number-pad"
          placeholder="6"
          unit={t('sheets.reminder.months')}
          error={errors.months}
        />
      </FieldRow>
      <AppText variant="caption" color="textMuted" style={{ marginBottom: space.xl }}>
        {t('sheets.reminder.hint')}
      </AppText>
      <Button
        label={rule ? t('sheets.action.saveChanges') : t('sheets.reminder.add')}
        onPress={save}
        full
      />
      {rule ? (
        <PressableScale
          accessibilityLabel={t('sheets.reminder.deleteA11y', {
            label: serviceLabel(t, rule.serviceType, rule.customLabel),
          })}
          onPress={confirmDelete}
          style={{
            minHeight: hitTarget,
            marginTop: space.lg,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.sm,
          }}
        >
          <Icon name="trash" size={16} color={colors.dangerText} />
          <AppText variant="smallMedium" color="dangerText">
            {t('sheets.reminder.delete')}
          </AppText>
        </PressableScale>
      ) : null}
    </GarageSheet>
  );
}
