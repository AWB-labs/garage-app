import React from 'react';
import { Alert, View } from 'react-native';

import { useT } from '@/i18n';
import { fluidRule, GRADE_CHOICES } from '@/lib/fluids';
import { displayToKm, kmToDisplay, parseDecimal } from '@/lib/format';
import { fluidLabel } from '@/lib/labels';
import { FLUID_TYPES, type Fluid, type FluidType } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { haptic, hitTarget, radius, space, useTheme } from '@/theme';
import {
  AppText,
  Button,
  Icon,
  PressableScale,
  SegmentedControl,
  SERVICE_ICONS,
} from '@/components/ui';
import { Field, FieldRow } from './Field';
import { GarageSheet, type GarageSheetHandle } from './GarageSheet';

export interface FluidSheetProps {
  vehicleId: string;
  fluid?: Fluid;
  prefillType?: FluidType;
  onClose: () => void;
}

/** The reminder sheet's month, so a rule set in either one reads the same in both. */
const DAYS_PER_MONTH = 30;

/** A positive number, null when empty, undefined when it is neither. */
function optional(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  const value = parseDecimal(text);
  return value !== null && value > 0 ? value : undefined;
}

/** One fluid: the brand and grade chosen for it, how much, and when to change it. */
export function FluidSheet({ vehicleId, fluid, prefillType, onClose }: FluidSheetProps) {
  const sheetRef = React.useRef<GarageSheetHandle>(null);
  const t = useT();
  const f = useFormat();
  const { colors } = useTheme();
  const unit = useSettingsStore((s) => s.unit);
  const fluids = useGarageStore((s) => s.fluids);
  const reminders = useGarageStore((s) => s.reminders);
  const saveFluid = useGarageStore((s) => s.saveFluid);
  const deleteFluid = useGarageStore((s) => s.deleteFluid);

  const mine = fluids.filter((l) => l.vehicleId === vehicleId);
  const taken = (type: FluidType) => type !== 'custom' && mine.some((l) => l.type === type);
  const free = FLUID_TYPES.filter((type) => !taken(type));

  const [type, setType] = React.useState<FluidType>(fluid?.type ?? prefillType ?? free[0]);
  const [name, setName] = React.useState(fluid?.customLabel ?? '');
  const [brand, setBrand] = React.useState(fluid?.brand ?? '');
  const [grade, setGrade] = React.useState(fluid?.grade ?? '');
  const [quantity, setQuantity] = React.useState(fluid?.liters?.toString() ?? '');
  const [notes, setNotes] = React.useState(fluid?.notes ?? '');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  // The interval belongs to the reminder, so it is read from there. A reminder
  // set in Service before the fluid was added shows up here already filled in.
  const intervalOf = (forType: FluidType) => {
    const rule = fluidRule(reminders, {
      vehicleId,
      type: forType,
      customLabel: fluid?.customLabel ?? null,
    });
    return {
      distance:
        rule?.mileageInterval != null
          ? String(Math.round(kmToDisplay(rule.mileageInterval, unit)))
          : '',
      months:
        rule?.timeIntervalDays != null
          ? String(Math.round(rule.timeIntervalDays / DAYS_PER_MONTH))
          : '',
    };
  };
  /** The interval as it was filled in, to tell an edited field from an untouched one. */
  const [loaded, setLoaded] = React.useState(() => intervalOf(type));
  const [distance, setDistance] = React.useState(loaded.distance);
  const [months, setMonths] = React.useState(loaded.months);

  const pickType = (next: FluidType) => {
    setType(next);
    setGrade('');
    const interval = intervalOf(next);
    setLoaded(interval);
    setDistance(interval.distance);
    setMonths(interval.months);
    setErrors({});
  };

  const customLabel = type === 'custom' ? name.trim() || null : null;
  const label = fluidLabel(t, fluid ?? { type, customLabel });

  const save = async () => {
    const liters = optional(quantity);
    const every = optional(distance);
    const everyMonths = optional(months);
    const next: Record<string, string> = {};
    if (type === 'custom' && !customLabel) next.name = t('myCar.fluid.nameError');
    if (
      type === 'custom' &&
      mine.some((l) => l.id !== fluid?.id && l.type === 'custom' && l.customLabel === customLabel)
    ) {
      next.name = t('myCar.fluid.duplicate', { label });
    }
    if (liters === undefined) next.quantity = t('myCar.fluid.quantityError');
    if (every === undefined) next.distance = t('sheets.reminder.distanceError');
    if (everyMonths === undefined) next.months = t('sheets.reminder.monthsError');
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    if (liters === undefined || every === undefined || everyMonths === undefined) return;

    // A field nobody touched keeps whatever the rule already says. For a custom
    // fluid that matters most: a reminder with the same name may exist without
    // ever having been loaded into these fields, and reading them as "no
    // interval" would delete it. It also keeps the exact kilometers behind a
    // distance shown rounded in miles.
    const existing = fluidRule(reminders, { vehicleId, type, customLabel });
    const mileageInterval =
      distance === loaded.distance
        ? (existing?.mileageInterval ?? null)
        : every === null
          ? null
          : Math.max(1, Math.round(displayToKm(every, unit)));
    const timeIntervalDays =
      months === loaded.months
        ? (existing?.timeIntervalDays ?? null)
        : everyMonths === null
          ? null
          : Math.max(1, Math.round(everyMonths)) * DAYS_PER_MONTH;

    setSaving(true);
    try {
      await saveFluid(
        {
          id: fluid?.id,
          vehicleId,
          type,
          customLabel,
          brand: brand.trim() || null,
          grade: grade.trim() || null,
          liters,
          notes: notes.trim() || null,
        },
        { mileageInterval, timeIntervalDays }
      );
    } catch {
      setErrors({ save: t('myCar.saveError') });
      setSaving(false);
      return;
    }
    haptic.save();
    sheetRef.current?.dismiss();
  };

  const confirmDelete = () => {
    if (!fluid) return;
    Alert.alert(t('myCar.fluid.delete'), t('myCar.fluid.deleteBody', { label }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          haptic.warn();
          void deleteFluid(fluid.id).then(() => sheetRef.current?.dismiss());
        },
      },
    ]);
  };

  return (
    <GarageSheet
      ref={sheetRef}
      title={fluid ? t('myCar.fluid.edit', { label }) : t('myCar.fluids.add')}
      onClose={onClose}
      snapPoints={['88%']}
    >
      {/* The type and name are what tie a fluid to its services and reminder, so
          they are chosen once. Changing them later would strand both. */}
      {fluid ? null : (
        <>
          <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
            {t('myCar.fluid.type')}
          </AppText>
          <View style={{ marginBottom: space.lg }}>
            <SegmentedControl
              wrap
              options={free.map((value) => ({
                value,
                label: fluidLabel(t, { type: value, customLabel: null }),
                icon: SERVICE_ICONS[value],
              }))}
              value={type}
              onChange={pickType}
            />
          </View>
          {type === 'custom' ? (
            <Field
              label={t('myCar.fluid.name')}
              value={name}
              onChangeText={setName}
              placeholder={t('myCar.fluid.namePlaceholder')}
              error={errors.name}
            />
          ) : null}
        </>
      )}

      <FieldRow>
        <Field
          label={t('myCar.fluid.brand')}
          value={brand}
          onChangeText={setBrand}
          placeholder={t('common.optional')}
          autoCorrect={false}
        />
        <Field
          label={t('myCar.fluid.quantity')}
          value={quantity}
          onChangeText={setQuantity}
          placeholder="4.5"
          keyboardType="decimal-pad"
          unit={t('myCar.fluid.liters')}
          error={errors.quantity}
        />
      </FieldRow>

      <Field
        label={t('myCar.fluid.grade')}
        value={grade}
        onChangeText={setGrade}
        placeholder={t('common.optional')}
        autoCapitalize="characters"
        autoCorrect={false}
        ltr
      />
      {GRADE_CHOICES[type].length > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: space.sm,
            marginTop: -space.sm,
            marginBottom: space.lg,
          }}
        >
          {GRADE_CHOICES[type].map((choice) => {
            const active = grade.trim() === choice;
            return (
              <PressableScale
                key={choice}
                accessibilityLabel={choice}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  haptic.select();
                  setGrade(active ? '' : choice);
                }}
                style={{
                  minHeight: 36,
                  justifyContent: 'center',
                  paddingHorizontal: space.md,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: active ? colors.accentText : colors.stroke,
                  backgroundColor: active ? colors.card : colors.inset,
                }}
              >
                <AppText variant="smallMedium" color={active ? 'accentText' : 'textSecondary'} ltr>
                  {choice}
                </AppText>
              </PressableScale>
            );
          })}
        </View>
      ) : null}

      <FieldRow>
        <Field
          label={t('sheets.reminder.every')}
          value={distance}
          onChangeText={setDistance}
          placeholder="10000"
          keyboardType="number-pad"
          unit={f.unitLabel}
          error={errors.distance}
        />
        <Field
          label={t('sheets.reminder.andOrEvery')}
          value={months}
          onChangeText={setMonths}
          placeholder="6"
          keyboardType="number-pad"
          unit={t('sheets.reminder.months')}
          error={errors.months}
        />
      </FieldRow>
      <AppText
        variant="caption"
        color="textMuted"
        style={{ marginTop: -space.sm, marginBottom: space.lg }}
      >
        {t('myCar.fluid.intervalHint')}
      </AppText>

      <Field
        label={t('myCar.fluid.notes')}
        value={notes}
        onChangeText={setNotes}
        placeholder={t('myCar.fluid.notesPlaceholder')}
        multiline
        style={{ minHeight: 80, textAlignVertical: 'top' }}
      />

      {errors.save ? (
        <AppText variant="caption" color="dangerText" style={{ marginBottom: space.md }}>
          {errors.save}
        </AppText>
      ) : null}
      <Button
        label={fluid ? t('sheets.action.saveChanges') : t('myCar.fluid.save')}
        onPress={save}
        loading={saving}
        full
      />
      {fluid ? (
        <PressableScale
          accessibilityLabel={t('myCar.fluid.delete')}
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
            {t('myCar.fluid.delete')}
          </AppText>
        </PressableScale>
      ) : null}
    </GarageSheet>
  );
}
