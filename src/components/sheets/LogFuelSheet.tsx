import React from 'react';
import { Alert, View } from 'react-native';

import { useT } from '@/i18n';
import { currencyLabel, displayToKm, kmToDisplay, parseDecimal } from '@/lib/format';
import { fuelNeighbors, fuelReadings, lastPrice, newest } from '@/lib/fuel';
import { fuelReadingLabel, gradeLabel } from '@/lib/labels';
import { FUEL_GRADES, type FuelGrade, type FuelLog } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { haptic, hitTarget, radius, space, useTheme } from '@/theme';
import { AppText, Button, Icon, PressableScale, SegmentedControl } from '@/components/ui';
import { DateField } from './DateField';
import { Field, FieldRow } from './Field';
import { GarageSheet, type GarageSheetHandle } from './GarageSheet';

export interface LogFuelSheetProps {
  vehicleId: string;
  log?: FuelLog;
  onClose: () => void;
}

const CHECKBOX = 24;

type FieldErrors = Partial<Record<'mileage' | 'cost' | 'price' | 'save', string>>;

/**
 * The receipt, typed in: what was paid, the price on the pump, the odometer.
 *
 * Liters are worked out rather than asked for, and the result shows itself
 * before anything is saved. That line is also the typo check: a price of 2.45
 * passes every rule here and still reads as 449 liters.
 */
export function LogFuelSheet({ vehicleId, log, onClose }: LogFuelSheetProps) {
  const sheetRef = React.useRef<GarageSheetHandle>(null);
  const t = useT();
  const f = useFormat();
  const { colors } = useTheme();
  const unit = useSettingsStore((s) => s.unit);
  const currency = useSettingsStore((s) => s.currency);
  const vehicle = useGarageStore((s) => s.vehicles.find((v) => v.id === vehicleId));
  const fuelLogs = useGarageStore((s) => s.fuelLogs);
  const logFuel = useGarageStore((s) => s.logFuel);
  const updateFuel = useGarageStore((s) => s.updateFuel);
  const deleteFuel = useGarageStore((s) => s.deleteFuel);

  /** Everything else this car has logged: what a new reading has to fit around. */
  const others = React.useMemo(
    () => fuelLogs.filter((l) => l.vehicleId === vehicleId && l.id !== log?.id),
    [fuelLogs, vehicleId, log?.id]
  );

  // Pump prices belong to the grade, not the car, so the last one paid is
  // looked up across the whole garage.
  const knownPrice = (grade: FuelGrade): string => lastPrice(fuelLogs, grade)?.toFixed(2) ?? '';
  const initialMileage = log ? String(Math.round(kmToDisplay(log.mileage, unit))) : '';

  const [grade, setGrade] = React.useState<FuelGrade>(log?.grade ?? newest(others)?.grade ?? '92');
  const [date, setDate] = React.useState<Date>(log ? new Date(log.date) : new Date());
  const [mileage, setMileage] = React.useState(initialMileage);
  const [cost, setCost] = React.useState(log ? String(log.cost) : '');
  const [price, setPrice] = React.useState(log ? log.pricePerLiter.toFixed(2) : knownPrice(grade));
  /** Once a price is typed it is theirs, and changing the grade leaves it alone. */
  const [priceTouched, setPriceTouched] = React.useState(!!log);
  const [filledTank, setFilledTank] = React.useState(log?.filledTank ?? true);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [saving, setSaving] = React.useState(false);

  const clearError = (key: keyof FieldErrors) =>
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));

  const pickGrade = (next: FuelGrade) => {
    setGrade(next);
    if (!priceTouched) setPrice(knownPrice(next));
  };

  const costValue = parseDecimal(cost);
  const priceValue = parseDecimal(price);
  const typedMileage = parseDecimal(mileage);
  const km =
    // An untouched reading keeps its exact kilometers. In miles the field shows
    // a rounded figure, and converting that back would drift it by one.
    log && mileage === initialMileage
      ? log.mileage
      : typedMileage === null
        ? null
        : Math.round(displayToKm(typedMileage, unit));

  /** Why this odometer reading cannot be right, or null when it fits. */
  const mileageProblem = (): string | null => {
    if (km === null || km <= 0) return t('fuel.sheet.mileageError');
    const { before, after, same } = fuelNeighbors(others, date, km);
    if (same) return t('fuel.sheet.mileageSame', { value: f.mileage(same.mileage) });
    if (before && km < before.mileage) {
      return t('fuel.sheet.mileageLow', { value: f.mileage(before.mileage), date: f.date(before.date) });
    }
    if (after && km > after.mileage) {
      return t('fuel.sheet.mileageHigh', { value: f.mileage(after.mileage), date: f.date(after.date) });
    }
    return null;
  };

  const liters = costValue && priceValue ? costValue / priceValue : null;

  /** What this fuel-up will read once it is in the log, run through the real log. */
  const preview = (() => {
    if (!costValue || !priceValue || km === null || mileageProblem()) return undefined;
    const draft: FuelLog = {
      id: log?.id ?? 'draft',
      vehicleId,
      date: date.toISOString(),
      mileage: km,
      grade,
      cost: costValue,
      pricePerLiter: priceValue,
      filledTank,
    };
    return fuelReadings([...others, draft]).get(draft.id);
  })();

  const save = async () => {
    const next: FieldErrors = {};
    const problem = mileageProblem();
    if (problem) next.mileage = problem;
    if (!costValue) next.cost = t('fuel.sheet.paidError');
    if (!priceValue) next.price = t('fuel.sheet.priceError');
    setErrors(next);
    if (problem || km === null || !costValue || !priceValue) return;

    const fields = {
      vehicleId,
      date: date.toISOString(),
      mileage: km,
      grade,
      cost: costValue,
      pricePerLiter: priceValue,
      filledTank,
    };
    setSaving(true);
    try {
      if (log) await updateFuel({ ...log, ...fields });
      else await logFuel(fields);
    } catch {
      setErrors({ save: t('fuel.sheet.saveError') });
      setSaving(false);
      return;
    }
    haptic.save();
    sheetRef.current?.dismiss();
  };

  const confirmDelete = () => {
    if (!log) return;
    Alert.alert(t('fuel.sheet.delete'), t('fuel.sheet.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          haptic.warn();
          void deleteFuel(log.id).then(() => sheetRef.current?.dismiss());
        },
      },
    ]);
  };

  if (!vehicle) return null;

  const title = log ? t('fuel.sheet.edit') : t('fuel.log.action');
  const stamp = currencyLabel(t, currency);

  return (
    <GarageSheet ref={sheetRef} title={title} onClose={onClose} snapPoints={['88%']}>
      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {t('fuel.sheet.grade')}
      </AppText>
      <View style={{ marginBottom: space.lg }}>
        <SegmentedControl
          options={FUEL_GRADES.map((value) => ({ value, label: gradeLabel(t, value) }))}
          value={grade}
          onChange={pickGrade}
        />
      </View>

      <DateField
        label={t('sheets.service.date')}
        value={date}
        onChange={(next) => {
          if (!next) return;
          setDate(next);
          clearError('mileage');
        }}
      />

      <Field
        label={t('dashboard.odometer')}
        value={mileage}
        onChangeText={(text) => {
          setMileage(text);
          clearError('mileage');
        }}
        placeholder={String(Math.round(kmToDisplay(vehicle.currentMileage, unit)))}
        keyboardType="number-pad"
        unit={f.unitLabel}
        error={errors.mileage}
      />
      <FieldRow>
        <Field
          label={t('fuel.sheet.paid')}
          value={cost}
          onChangeText={(text) => {
            setCost(text);
            clearError('cost');
          }}
          keyboardType="decimal-pad"
          unit={stamp}
          error={errors.cost}
        />
        <Field
          label={t('fuel.sheet.price')}
          value={price}
          onChangeText={(text) => {
            setPrice(text);
            setPriceTouched(true);
            clearError('price');
          }}
          keyboardType="decimal-pad"
          unit={stamp}
          error={errors.price}
        />
      </FieldRow>

      <PressableScale
        accessibilityRole="checkbox"
        accessibilityLabel={t('fuel.sheet.full')}
        accessibilityHint={t('fuel.sheet.fullHint')}
        accessibilityState={{ checked: filledTank }}
        onPress={() => {
          haptic.select();
          setFilledTank((prev) => !prev);
        }}
        style={{
          flexDirection: 'row',
          gap: space.md,
          minHeight: hitTarget,
          marginBottom: space.lg,
        }}
      >
        <View
          style={{
            width: CHECKBOX,
            height: CHECKBOX,
            borderRadius: radius.xs,
            borderWidth: filledTank ? 0 : 1,
            borderColor: colors.stroke,
            backgroundColor: filledTank ? colors.accent : colors.inset,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {filledTank ? <Icon name="check" size={16} color={colors.onAccent} strokeWidth={2} /> : null}
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyMedium">{t('fuel.sheet.full')}</AppText>
          <AppText variant="caption" color="textMuted" style={{ marginTop: space.xs2 }}>
            {t('fuel.sheet.fullHint')}
          </AppText>
        </View>
      </PressableScale>

      {liters !== null ? (
        <View
          accessible
          accessibilityLiveRegion="polite"
          style={{
            padding: space.md,
            borderRadius: radius.sm,
            borderWidth: 1,
            borderColor: colors.hairline,
            backgroundColor: colors.card,
            marginBottom: space.lg,
          }}
        >
          <AppText variant="label" color="textMuted">
            {t('fuel.sheet.result')}
          </AppText>
          <AppText variant="title" style={{ marginTop: space.xs }}>
            {f.liters(liters)}
          </AppText>
          {preview ? (
            <AppText variant="small" color="textSecondary">
              {preview.kind === 'measured'
                ? t('fuel.sheet.resultOver', {
                    reading: fuelReadingLabel(t, f, preview),
                    distance: f.distance(preview.distance),
                  })
                : fuelReadingLabel(t, f, preview)}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {errors.save ? (
        <AppText variant="caption" color="dangerText" style={{ marginBottom: space.md }}>
          {errors.save}
        </AppText>
      ) : null}
      <Button
        label={log ? t('sheets.action.saveChanges') : t('fuel.log.action')}
        onPress={save}
        loading={saving}
        full
      />
      {log ? (
        <PressableScale
          accessibilityLabel={t('fuel.sheet.deleteA11y', { date: f.date(log.date) })}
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
            {t('fuel.sheet.delete')}
          </AppText>
        </PressableScale>
      ) : null}
    </GarageSheet>
  );
}
