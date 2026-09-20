import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';
import { Alert, Platform, View } from 'react-native';

import { useLanguage, useT } from '@/i18n';
import { currencyLabel, displayToKm, kmToDisplay } from '@/lib/format';
import { serviceLabel } from '@/lib/labels';
import { persistPhoto, photoSource } from '@/lib/photos';
import type { ServiceRecord, ServiceType } from '@/lib/types';
import { SERVICE_TYPES } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { useSheetsStore } from '@/stores/sheets';
import { haptic, hitTarget, radius, space, useTheme } from '@/theme';
import { AppText, Button, Icon, PressableScale, SegmentedControl, type IconName } from '@/components/ui';
import { Field, FieldRow } from './Field';
import { GarageSheet, type GarageSheetHandle } from './GarageSheet';

export interface LogServiceSheetProps {
  vehicleId: string;
  service?: ServiceRecord;
  resolvesIssueId?: string;
  prefillType?: ServiceType;
  /** Seeds the Service name when a custom reminder was marked done. */
  prefillCustomLabel?: string;
  onClose: () => void;
}

const TYPE_ICONS: Record<ServiceType, IconName> = {
  oil: 'oil',
  tires: 'tire',
  brakes: 'brake',
  filters: 'filter',
  battery: 'battery',
  inspection: 'inspection',
  custom: 'wrench',
};

/** Receipt thumbnails are 64pt squares. */
const PHOTO_TILE = 64;
/** Visible remove chip; hitSlop pads it out to the 44pt target. */
const REMOVE_SIZE = 22;
const REMOVE_HIT_SLOP = (hitTarget - REMOVE_SIZE) / 2;

export function LogServiceSheet({
  vehicleId,
  service,
  resolvesIssueId,
  prefillType,
  prefillCustomLabel,
  onClose,
}: LogServiceSheetProps) {
  const sheetRef = React.useRef<GarageSheetHandle>(null);
  const t = useT();
  const f = useFormat();
  const language = useLanguage();
  const { colors } = useTheme();
  const unit = useSettingsStore((s) => s.unit);
  const currency = useSettingsStore((s) => s.currency);
  const vehicle = useGarageStore((s) => s.vehicles.find((v) => v.id === vehicleId));
  const issue = useGarageStore((s) => s.issues.find((i) => i.id === resolvesIssueId));
  const reminders = useGarageStore((s) => s.reminders);
  const logService = useGarageStore((s) => s.logService);
  const updateService = useGarageStore((s) => s.updateService);
  const deleteService = useGarageStore((s) => s.deleteService);

  // "Mark done" on a custom reminder carries the rule's name on the request.
  // Read it straight off the request as well as the prop, so the label lands
  // here whichever way the host wires it: without the name the saved service
  // cannot match the rule, and the reminder would never reset.
  const requestedLabel = useSheetsStore((s) =>
    s.current?.kind === 'logService' ? s.current.prefillCustomLabel : undefined
  );

  const [type, setType] = React.useState<ServiceType>(service?.type ?? prefillType ?? 'oil');
  const [customLabel, setCustomLabel] = React.useState(
    service?.customLabel ?? prefillCustomLabel ?? requestedLabel ?? ''
  );
  const [date, setDate] = React.useState<Date>(service ? new Date(service.date) : new Date());
  const [showDatePicker, setShowDatePicker] = React.useState(false);
  const [mileage, setMileage] = React.useState(
    String(Math.round(kmToDisplay(service?.mileage ?? vehicle?.currentMileage ?? 0, unit)))
  );
  const [cost, setCost] = React.useState(service?.cost != null ? String(service.cost) : '');
  const [shop, setShop] = React.useState(service?.shop ?? '');
  const [notes, setNotes] = React.useState(service?.notes ?? '');
  const [photoUris, setPhotoUris] = React.useState<string[]>(service?.photoUris ?? []);
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  // Honest copy: logging a matching service resets its reminder in the store.
  const matchingReminder = React.useMemo(() => {
    if (service) return undefined;
    return reminders.find(
      (r) =>
        r.vehicleId === vehicleId &&
        r.serviceType === type &&
        (type !== 'custom' || (r.customLabel ?? '') === customLabel.trim())
    );
  }, [service, reminders, vehicleId, type, customLabel]);

  const addPhotos = async () => {
    try {
      setPhotoError(null);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        quality: 0.7,
        allowsMultipleSelection: true,
      });
      if (result.canceled || !result.assets) return;
      const persisted = result.assets.map((asset) => persistPhoto(asset.uri));
      setPhotoUris((prev) => [...prev, ...persisted]);
    } catch {
      setPhotoError(t('sheets.service.photoError'));
    }
  };

  const removePhoto = (index: number) => {
    setPhotoUris((prev) => prev.filter((_, i) => i !== index));
  };

  const save = async () => {
    const nextErrors: Record<string, string> = {};
    const mileageNum = Number(mileage.replace(/[^0-9.]/g, ''));
    const costNum = cost.trim() === '' ? null : Number(cost.replace(/[^0-9.]/g, ''));
    if (type === 'custom' && !customLabel.trim()) {
      nextErrors.customLabel = t('sheets.field.serviceNameError');
    }
    if (mileage.trim() === '' || Number.isNaN(mileageNum) || mileageNum < 0) {
      nextErrors.mileage = t('sheets.service.mileageError');
    }
    if (costNum != null && (Number.isNaN(costNum) || costNum < 0)) {
      nextErrors.cost = t('sheets.service.costError');
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const fields = {
      vehicleId,
      type,
      customLabel: type === 'custom' ? customLabel.trim() : null,
      date: date.toISOString(),
      mileage: Math.round(displayToKm(mileageNum, unit)),
      cost: costNum,
      shop: shop.trim() || null,
      notes: notes.trim() || null,
    };
    if (service) {
      await updateService({ ...service, ...fields, photoUris });
    } else {
      await logService({ ...fields, photoUris, resolvesIssueId: resolvesIssueId ?? null });
    }
    haptic.save();
    sheetRef.current?.dismiss();
  };

  const confirmDelete = () => {
    if (!service) return;
    Alert.alert(t('sheets.service.delete'), t('sheets.service.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          haptic.warn();
          void deleteService(service.id).then(() => sheetRef.current?.dismiss());
        },
      },
    ]);
  };

  return (
    <GarageSheet
      ref={sheetRef}
      title={service ? t('sheets.service.edit') : t('sheets.service.log')}
      onClose={onClose}
      snapPoints={['88%']}
    >
      {issue ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            padding: space.md,
            borderRadius: radius.sm,
            borderWidth: 1,
            borderColor: colors.hairline,
            backgroundColor: colors.card,
            marginBottom: space.lg,
          }}
        >
          <Icon name="check" size={16} color={colors.successText} />
          <AppText variant="small" color="textSecondary" style={{ flex: 1 }}>
            {t('sheets.service.resolves', { title: issue.title })}
          </AppText>
        </View>
      ) : null}

      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {t('sheets.service.type')}
      </AppText>
      <View style={{ marginBottom: space.lg }}>
        <SegmentedControl
          wrap
          options={SERVICE_TYPES.map((value) => ({
            value,
            label: serviceLabel(t, value),
            icon: TYPE_ICONS[value],
          }))}
          value={type}
          onChange={setType}
        />
      </View>
      {type === 'custom' ? (
        <Field
          label={t('sheets.field.serviceName')}
          value={customLabel}
          onChangeText={setCustomLabel}
          placeholder={t('sheets.field.serviceNamePlaceholder')}
          error={errors.customLabel}
        />
      ) : null}
      {matchingReminder ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.xs,
            marginTop: -space.sm,
            marginBottom: space.lg,
          }}
        >
          <Icon name="clock" size={12} color={colors.textMuted} />
          <AppText variant="caption" color="textMuted">
            {t('sheets.service.resetsReminder', {
              label: serviceLabel(t, matchingReminder.serviceType, matchingReminder.customLabel),
            })}
          </AppText>
        </View>
      ) : null}

      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {t('sheets.service.date')}
      </AppText>
      <PressableScale
        accessibilityLabel={t('sheets.service.dateA11y', { date: f.date(date) })}
        onPress={() => setShowDatePicker(true)}
        style={{
          minHeight: 48,
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor: colors.stroke,
          backgroundColor: colors.inset,
          paddingHorizontal: space.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: space.lg,
        }}
      >
        <AppText>{f.date(date)}</AppText>
        <Icon name="calendar" size={18} color={colors.textSecondary} />
      </PressableScale>
      {showDatePicker ? (
        // The iOS spinner writes its own month names, so it is told the language
        // too. Android takes it from the system and ignores the prop.
        <DateTimePicker
          value={date}
          mode="date"
          locale={language === 'ar' ? 'ar-EG' : 'en-US'}
          maximumDate={new Date()}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selected) => {
            setShowDatePicker(Platform.OS === 'ios');
            if (event.type !== 'dismissed' && selected) setDate(selected);
            if (Platform.OS === 'ios') setShowDatePicker(false);
          }}
        />
      ) : null}

      <FieldRow>
        <Field
          label={t('sheets.field.mileage')}
          value={mileage}
          onChangeText={setMileage}
          keyboardType="number-pad"
          unit={f.unitLabel}
          error={errors.mileage}
        />
        <Field
          label={t('sheets.service.cost')}
          value={cost}
          onChangeText={setCost}
          keyboardType="decimal-pad"
          placeholder={t('common.optional')}
          unit={currencyLabel(t, currency)}
          error={errors.cost}
        />
      </FieldRow>
      <Field
        label={t('sheets.service.shop')}
        value={shop}
        onChangeText={setShop}
        placeholder={t('common.optional')}
      />
      <Field
        label={t('sheets.service.notes')}
        value={notes}
        onChangeText={setNotes}
        placeholder={t('sheets.service.notesPlaceholder')}
        multiline
        style={{ minHeight: 80, textAlignVertical: 'top' }}
      />

      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {t('sheets.service.receipts')}
      </AppText>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: space.sm,
          marginBottom: photoError ? space.xs : space.xl,
        }}
      >
        {photoUris.map((uri, index) => (
          <View key={`${uri}-${index}`} style={{ width: PHOTO_TILE, height: PHOTO_TILE }}>
            <Image
              source={{ uri: photoSource(uri) }}
              contentFit="cover"
              accessibilityLabel={t('sheets.service.receiptPhoto', { index: index + 1 })}
              style={{
                width: PHOTO_TILE,
                height: PHOTO_TILE,
                borderRadius: radius.xs,
                backgroundColor: colors.inset,
              }}
            />
            <PressableScale
              accessibilityLabel={t('sheets.service.removeReceipt', { index: index + 1 })}
              hitSlop={REMOVE_HIT_SLOP}
              onPress={() => removePhoto(index)}
              style={{
                position: 'absolute',
                top: -space.xs,
                end: -space.xs,
                width: REMOVE_SIZE,
                height: REMOVE_SIZE,
                borderRadius: radius.pill,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.stroke,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="close" size={12} color={colors.text} strokeWidth={1.8} />
            </PressableScale>
          </View>
        ))}
        <PressableScale
          accessibilityLabel={t('sheets.action.addPhoto')}
          onPress={addPhotos}
          style={{
            width: PHOTO_TILE,
            height: PHOTO_TILE,
            borderRadius: radius.xs,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.stroke,
            backgroundColor: colors.inset,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="camera" size={20} color={colors.textSecondary} />
        </PressableScale>
      </View>
      {photoError ? (
        <AppText variant="caption" color="dangerText" style={{ marginBottom: space.lg }}>
          {photoError}
        </AppText>
      ) : null}

      <Button
        label={service ? t('sheets.action.saveChanges') : t('sheets.service.log')}
        onPress={save}
        full
      />
      {service ? (
        <PressableScale
          accessibilityLabel={t('sheets.service.deleteA11y', {
            label: serviceLabel(t, service.type, service.customLabel),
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
            {t('sheets.service.delete')}
          </AppText>
        </PressableScale>
      ) : null}
    </GarageSheet>
  );
}
