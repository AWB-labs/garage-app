import { Image } from 'expo-image';
import React from 'react';
import { View } from 'react-native';

import { useT } from '@/i18n';
import { parseDecimal } from '@/lib/format';
import { isCutout, pickPhoto, photoSource } from '@/lib/photos';
import type { Vehicle } from '@/lib/types';
import { useGarageStore } from '@/stores/garage';
import { haptic, hitTarget, radius, space, useTheme } from '@/theme';
import { AppText, Button, Icon, PressableScale, type IconName } from '@/components/ui';
import { DateField } from './DateField';
import { Field, FieldRow } from './Field';
import { GarageSheet, type GarageSheetHandle } from './GarageSheet';

export interface CarDetailsSheetProps {
  vehicle: Vehicle;
  onClose: () => void;
}

const TILE_HEIGHT = 112;
/** Visible remove chip; hitSlop pads it out to the 44pt target. */
const REMOVE_SIZE = 24;

interface PhotoTileProps {
  label: string;
  icon: IconName;
  uri: string | null;
  onChange: (uri: string | null) => void;
}

function PhotoTile({ label, icon, uri, onChange }: PhotoTileProps) {
  const { colors } = useTheme();
  const t = useT();
  const choose = async () => {
    const picked = await pickPhoto();
    if (picked) onChange(picked);
  };
  return (
    <View style={{ flex: 1 }}>
      <PressableScale
        accessibilityLabel={t('myCar.details.choosePhoto', { label })}
        onPress={choose}
        style={{
          height: TILE_HEIGHT,
          borderRadius: radius.md,
          borderWidth: 1,
          borderStyle: uri ? 'solid' : 'dashed',
          borderColor: uri ? colors.hairline : colors.stroke,
          backgroundColor: colors.inset,
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.xs,
          overflow: 'hidden',
        }}
      >
        {uri ? (
          <Image
            source={{ uri: photoSource(uri) }}
            contentFit={isCutout(uri) ? 'contain' : 'cover'}
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <>
            <Icon name={icon} size={28} color={colors.textMuted} />
            <AppText variant="label" color="accentText">
              {label}
            </AppText>
          </>
        )}
      </PressableScale>
      {uri ? (
        <PressableScale
          accessibilityLabel={t('myCar.details.removePhoto', { label })}
          hitSlop={(hitTarget - REMOVE_SIZE) / 2}
          onPress={() => onChange(null)}
          style={{
            position: 'absolute',
            top: space.xs,
            end: space.xs,
            width: REMOVE_SIZE,
            height: REMOVE_SIZE,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.stroke,
            backgroundColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="close" size={12} color={colors.text} strokeWidth={1.8} />
        </PressableScale>
      ) : null}
    </View>
  );
}

/** Whole positive number or nothing. `undefined` is a value that is neither. */
function optionalNumber(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  const value = parseDecimal(text);
  return value !== null && value > 0 ? Math.round(value) : undefined;
}

/**
 * Everything My car shows that adding a car does not ask for. Kept out of the
 * Add car sheet on purpose: none of it is needed to start, and nobody knows
 * their torque figure on the first day.
 */
export function CarDetailsSheet({ vehicle, onClose }: CarDetailsSheetProps) {
  const sheetRef = React.useRef<GarageSheetHandle>(null);
  const t = useT();
  const updateVehicle = useGarageStore((s) => s.updateVehicle);

  const [photoUri, setPhotoUri] = React.useState(vehicle.photoUri);
  const [enginePhotoUri, setEnginePhotoUri] = React.useState(vehicle.enginePhotoUri);
  const [purchased, setPurchased] = React.useState<Date | null>(
    vehicle.purchaseDate ? new Date(vehicle.purchaseDate) : null
  );
  const [engine, setEngine] = React.useState(vehicle.engine ?? '');
  const [gearbox, setGearbox] = React.useState(vehicle.gearbox ?? '');
  const [displacement, setDisplacement] = React.useState(vehicle.displacementCc?.toString() ?? '');
  const [power, setPower] = React.useState(vehicle.powerHp?.toString() ?? '');
  const [torque, setTorque] = React.useState(vehicle.torqueNm?.toString() ?? '');
  const [plate, setPlate] = React.useState(vehicle.plate ?? '');
  const [wheelSize, setWheelSize] = React.useState(vehicle.wheelSize ?? '');
  const [vin, setVin] = React.useState(vehicle.vin ?? '');
  const [chassisNumber, setChassisNumber] = React.useState(vehicle.chassisNumber ?? '');
  const [engineNumber, setEngineNumber] = React.useState(vehicle.engineNumber ?? '');
  const [licenseExpiry, setLicenseExpiry] = React.useState<Date | null>(
    vehicle.licenseExpiry ? new Date(vehicle.licenseExpiry) : null
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  const save = async () => {
    const displacementCc = optionalNumber(displacement);
    const powerHp = optionalNumber(power);
    const torqueNm = optionalNumber(torque);
    const next: Record<string, string> = {};
    if (displacementCc === undefined) next.displacement = t('myCar.details.numberError');
    if (powerHp === undefined) next.power = t('myCar.details.numberError');
    if (torqueNm === undefined) next.torque = t('myCar.details.numberError');
    setErrors(next);
    if (displacementCc === undefined || powerHp === undefined || torqueNm === undefined) return;

    // Read again rather than trusting the car this sheet opened on: a mileage
    // logged since then would be written back to what it was.
    const current =
      useGarageStore.getState().vehicles.find((v) => v.id === vehicle.id) ?? vehicle;
    setSaving(true);
    try {
      await updateVehicle({
        ...current,
        photoUri,
        enginePhotoUri,
        purchaseDate: purchased?.toISOString() ?? null,
        engine: engine.trim() || null,
        gearbox: gearbox.trim() || null,
        displacementCc,
        powerHp,
        torqueNm,
        plate: plate.trim() || null,
        wheelSize: wheelSize.trim() || null,
        vin: vin.trim() || null,
        chassisNumber: chassisNumber.trim() || null,
        engineNumber: engineNumber.trim() || null,
        licenseExpiry: licenseExpiry?.toISOString() ?? null,
      });
    } catch {
      setErrors({ save: t('myCar.saveError') });
      setSaving(false);
      return;
    }
    haptic.save();
    sheetRef.current?.dismiss();
  };

  return (
    <GarageSheet
      ref={sheetRef}
      title={t('myCar.details.title')}
      onClose={onClose}
      snapPoints={['88%']}
    >
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <PhotoTile
          label={t('myCar.details.carPhoto')}
          icon="car"
          uri={photoUri}
          onChange={setPhotoUri}
        />
        <PhotoTile
          label={t('myCar.details.enginePhoto')}
          icon="engine"
          uri={enginePhotoUri}
          onChange={setEnginePhotoUri}
        />
      </View>
      <AppText
        variant="caption"
        color="textMuted"
        style={{ marginTop: space.sm, marginBottom: space.xl }}
      >
        {t('myCar.details.photoHint')}
      </AppText>

      <DateField
        label={t('myCar.details.purchased')}
        value={purchased}
        onChange={setPurchased}
        emptyLabel={t('myCar.details.purchasedEmpty')}
      />
      <FieldRow>
        <Field
          label={t('myCar.spec.plate')}
          value={plate}
          onChangeText={setPlate}
          placeholder={t('sheets.vehicle.platePlaceholder')}
          autoCapitalize="characters"
          autoCorrect={false}
          ltr
        />
        <Field
          label={t('myCar.spec.wheels')}
          value={wheelSize}
          onChangeText={setWheelSize}
          placeholder="225/45 R17"
          autoCapitalize="characters"
          autoCorrect={false}
          ltr
        />
      </FieldRow>
      {/* A line each: seventeen characters do not fit half a row. */}
      <Field
        label={t('myCar.spec.vin')}
        value={vin}
        onChangeText={setVin}
        placeholder={t('common.optional')}
        autoCapitalize="characters"
        autoCorrect={false}
        ltr
      />
      <Field
        label={t('myCar.spec.chassisNumber')}
        value={chassisNumber}
        onChangeText={setChassisNumber}
        placeholder={t('common.optional')}
        autoCapitalize="characters"
        autoCorrect={false}
        ltr
      />
      <Field
        label={t('myCar.spec.engineNumber')}
        value={engineNumber}
        onChangeText={setEngineNumber}
        placeholder={t('common.optional')}
        autoCapitalize="characters"
        autoCorrect={false}
        ltr
      />
      <DateField
        label={t('myCar.spec.licenseExpiry')}
        value={licenseExpiry}
        onChange={setLicenseExpiry}
        emptyLabel={t('myCar.details.purchasedEmpty')}
        allowFuture
      />
      <Field
        label={t('myCar.spec.engine')}
        value={engine}
        onChangeText={setEngine}
        placeholder={t('myCar.details.enginePlaceholder')}
        autoCorrect={false}
        ltr
      />
      <Field
        label={t('myCar.spec.gearbox')}
        value={gearbox}
        onChangeText={setGearbox}
        placeholder={t('myCar.details.gearboxPlaceholder')}
      />
      <Field
        label={t('myCar.spec.displacement')}
        value={displacement}
        onChangeText={setDisplacement}
        placeholder="1598"
        keyboardType="number-pad"
        unit={t('myCar.unit.cc')}
        error={errors.displacement}
      />
      <FieldRow>
        <Field
          label={t('myCar.spec.power')}
          value={power}
          onChangeText={setPower}
          placeholder="115"
          keyboardType="number-pad"
          unit={t('myCar.unit.hp')}
          error={errors.power}
        />
        <Field
          label={t('myCar.spec.torque')}
          value={torque}
          onChangeText={setTorque}
          placeholder="155"
          keyboardType="number-pad"
          unit={t('myCar.unit.nm')}
          error={errors.torque}
        />
      </FieldRow>
      {errors.save ? (
        <AppText variant="caption" color="dangerText" style={{ marginBottom: space.md }}>
          {errors.save}
        </AppText>
      ) : null}
      <Button label={t('sheets.action.saveChanges')} onPress={save} loading={saving} full />
    </GarageSheet>
  );
}
