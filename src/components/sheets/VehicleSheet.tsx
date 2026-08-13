import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React from 'react';
import { Alert, View } from 'react-native';

import { useT } from '@/i18n';
import { buildCarImageUrl, downloadCarImage } from '@/lib/carImage';
import { persistPhoto } from '@/lib/photos';
import { displayToKm, kmToDisplay } from '@/lib/format';
import type { Vehicle } from '@/lib/types';
import { useFormat } from '@/lib/useFormat';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { haptic, radius, space, useTheme } from '@/theme';
import { AppText, Button, Icon, PressableScale } from '@/components/ui';
import { CarSilhouette } from '@/components/signature/CarSilhouette';
import { Field, FieldRow } from './Field';
import { GarageSheet, type GarageSheetHandle } from './GarageSheet';

export interface VehicleSheetProps {
  vehicle?: Vehicle;
  onClose: () => void;
}

export function VehicleSheet({ vehicle, onClose }: VehicleSheetProps) {
  const sheetRef = React.useRef<GarageSheetHandle>(null);
  const t = useT();
  const f = useFormat();
  const { colors } = useTheme();
  const unit = useSettingsStore((s) => s.unit);
  const carImageKey = useSettingsStore((s) => s.carImageKey);
  const addVehicle = useGarageStore((s) => s.addVehicle);
  const updateVehicle = useGarageStore((s) => s.updateVehicle);
  const deleteVehicle = useGarageStore((s) => s.deleteVehicle);

  const [make, setMake] = React.useState(vehicle?.make ?? '');
  const [model, setModel] = React.useState(vehicle?.model ?? '');
  const [year, setYear] = React.useState(vehicle ? String(vehicle.year) : '');
  const [nickname, setNickname] = React.useState(vehicle?.nickname ?? '');
  const [plate, setPlate] = React.useState(vehicle?.plate ?? '');
  const [vin, setVin] = React.useState(vehicle?.vin ?? '');
  const [mileage, setMileage] = React.useState(
    vehicle ? String(Math.round(kmToDisplay(vehicle.currentMileage, unit))) : ''
  );
  const [photoUri, setPhotoUri] = React.useState<string | null>(vehicle?.photoUri ?? null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      quality: 0.8,
      allowsEditing: true,
      aspect: [16, 9],
    });
    const asset = result.assets?.[0];
    if (asset) setPhotoUri(persistPhoto(asset.uri));
  };

  const canFetchStudio = !!carImageKey && !!make.trim() && !!model.trim();
  const isStudioUrl = !!photoUri && photoUri.startsWith('https://');

  const useStudioImage = () => {
    setPhotoUri(
      buildCarImageUrl({
        key: carImageKey,
        make: make.trim(),
        model: model.trim(),
        year: Number(year) || undefined,
      })
    );
  };

  const save = async () => {
    const nextErrors: Record<string, string> = {};
    const yearNum = Number(year);
    const mileageNum = Number(mileage.replace(/[^0-9.]/g, ''));
    if (!make.trim()) nextErrors.make = t('sheets.vehicle.makeError');
    if (!model.trim()) nextErrors.model = t('sheets.vehicle.modelError');
    if (!year.trim() || !Number.isInteger(yearNum) || yearNum < 1950 || yearNum > new Date().getFullYear() + 1) {
      nextErrors.year = t('sheets.vehicle.yearError');
    }
    if (mileage.trim() === '' || Number.isNaN(mileageNum) || mileageNum < 0) {
      nextErrors.mileage = t('sheets.vehicle.mileageError');
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    // Studio renders are downloaded so the garage stays local-first; if the
    // download fails we keep the URL and expo-image caches it when online.
    let finalPhotoUri = photoUri;
    if (isStudioUrl && photoUri) {
      finalPhotoUri = (await downloadCarImage(photoUri)) ?? photoUri;
    }

    const fields = {
      make: make.trim(),
      model: model.trim(),
      year: yearNum,
      nickname: nickname.trim() || null,
      plate: plate.trim() || null,
      vin: vin.trim() || null,
      photoUri: finalPhotoUri,
      currentMileage: Math.round(displayToKm(mileageNum, unit)),
    };
    if (vehicle) {
      await updateVehicle({ ...vehicle, ...fields });
    } else {
      await addVehicle(fields);
    }
    haptic.save();
    sheetRef.current?.dismiss();
  };

  // Only the owner can delete. An editor or viewer gets "Leave this car" on the
  // sharing screen instead, which takes the car off their phone and leaves the
  // original alone. The server enforces the same split, so this is the UI
  // agreeing with the policy rather than being the thing that protects it.
  const isOwner = vehicle?.role === 'owner';

  const confirmDelete = () => {
    if (!vehicle) return;
    const name = vehicle.nickname ?? `${vehicle.make} ${vehicle.model}`;
    Alert.alert(t('sheets.vehicle.deleteTitle'), t('sheets.vehicle.deleteBody', { name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await deleteVehicle(vehicle.id);
            haptic.save();
            sheetRef.current?.dismiss();
            // The car route resolves through the active car, so a screen
            // still pointing at this one would render empty rather than
            // error. Leaving for the garage is the only safe landing.
            router.replace('/garage');
          })();
        },
      },
    ]);
  };

  return (
    <GarageSheet
      ref={sheetRef}
      title={vehicle ? t('sheets.vehicle.edit') : t('sheets.vehicle.add')}
      onClose={onClose}
      snapPoints={['88%']}
    >
      <PressableScale
        accessibilityLabel={photoUri ? t('sheets.vehicle.changePhoto') : t('sheets.action.addPhoto')}
        onPress={pickPhoto}
        style={{
          height: 150,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.stroke,
          borderStyle: 'dashed',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: space.xl,
          overflow: 'hidden',
          backgroundColor: colors.inset,
        }}
      >
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : (
          <View style={{ alignItems: 'center', gap: space.sm }}>
            <CarSilhouette width={150} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="camera" size={14} color={colors.accentText} />
              <AppText variant="label" color="accentText">
                {t('sheets.action.addPhoto')}
              </AppText>
            </View>
          </View>
        )}
      </PressableScale>

      {canFetchStudio && !photoUri ? (
        <View style={{ marginTop: -space.md, marginBottom: space.xl }}>
          <Button
            label={t('sheets.vehicle.studioImage')}
            icon="image"
            variant="ghost"
            onPress={useStudioImage}
            full
          />
        </View>
      ) : null}

      <FieldRow>
        <Field
          label={t('sheets.vehicle.make')}
          value={make}
          onChangeText={setMake}
          placeholder={t('sheets.vehicle.makePlaceholder')}
          error={errors.make}
        />
        <Field
          label={t('sheets.vehicle.model')}
          value={model}
          onChangeText={setModel}
          placeholder={t('sheets.vehicle.modelPlaceholder')}
          error={errors.model}
        />
      </FieldRow>
      <FieldRow>
        <Field
          label={t('sheets.vehicle.year')}
          value={year}
          onChangeText={setYear}
          placeholder="2021"
          keyboardType="number-pad"
          error={errors.year}
        />
        <Field
          label={t('sheets.field.mileage')}
          value={mileage}
          onChangeText={setMileage}
          placeholder="62400"
          keyboardType="number-pad"
          unit={f.unitLabel}
          error={errors.mileage}
        />
      </FieldRow>
      <Field
        label={t('sheets.vehicle.nickname')}
        value={nickname}
        onChangeText={setNickname}
        placeholder={t('sheets.vehicle.nicknamePlaceholder')}
      />
      <FieldRow>
        {/* Plate and VIN hold Latin registration data, which stays left to right
            in Arabic: the base direction would throw their digits and spacing to
            the wrong end of the field. */}
        <Field
          label={t('sheets.vehicle.plate')}
          value={plate}
          onChangeText={setPlate}
          placeholder={t('sheets.vehicle.platePlaceholder')}
          autoCapitalize="characters"
          ltr
        />
        <Field
          label={t('sheets.vehicle.vin')}
          value={vin}
          onChangeText={setVin}
          placeholder={t('common.optional')}
          autoCapitalize="characters"
          ltr
        />
      </FieldRow>
      <Button
        label={vehicle ? t('sheets.action.saveChanges') : t('sheets.vehicle.add')}
        onPress={save}
        full
      />
      {vehicle && isOwner ? (
        <View style={{ marginTop: space.md }}>
          <Button
            label={t('sheets.vehicle.delete')}
            variant="danger"
            icon="trash"
            onPress={confirmDelete}
            full
          />
        </View>
      ) : null}
    </GarageSheet>
  );
}
