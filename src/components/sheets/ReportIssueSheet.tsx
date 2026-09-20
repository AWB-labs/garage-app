import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';
import { View } from 'react-native';

import { SeverityDial } from '@/components/signature/SeverityDial';
import { useT } from '@/i18n';
import { persistPhoto, photoSource } from '@/lib/photos';
import type { Issue, IssueSeverity } from '@/lib/types';
import { useGarageStore } from '@/stores/garage';
import { haptic, radius, space, useTheme } from '@/theme';
import { AppText, Button, Icon, PressableScale } from '@/components/ui';
import { Field } from './Field';
import { GarageSheet, type GarageSheetHandle } from './GarageSheet';

export interface ReportIssueSheetProps {
  vehicleId: string;
  issue?: Issue;
  onClose: () => void;
}

const THUMB = 64;

export function ReportIssueSheet({ vehicleId, issue, onClose }: ReportIssueSheetProps) {
  const sheetRef = React.useRef<GarageSheetHandle>(null);
  const t = useT();
  const { colors } = useTheme();
  const reportIssue = useGarageStore((s) => s.reportIssue);
  const updateIssue = useGarageStore((s) => s.updateIssue);

  const [title, setTitle] = React.useState(issue?.title ?? '');
  const [description, setDescription] = React.useState(issue?.description ?? '');
  const [severity, setSeverity] = React.useState<IssueSeverity>(issue?.severity ?? 'low');
  const [photoUris, setPhotoUris] = React.useState<string[]>(issue?.photoUris ?? []);
  const [error, setError] = React.useState<string | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  const pickPhotos = async () => {
    setPhotoError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        quality: 0.8,
        allowsMultipleSelection: true,
        selectionLimit: 6,
      });
      if (result.canceled) return;
      const persisted = result.assets.map((asset) => persistPhoto(asset.uri));
      setPhotoUris((prev) => [...prev, ...persisted]);
    } catch {
      setPhotoError(t('sheets.issue.photoError'));
    }
  };

  const removePhoto = (index: number) => {
    setPhotoUris((prev) => prev.filter((_, i) => i !== index));
  };

  const save = async () => {
    if (!title.trim()) {
      setError(t('sheets.issue.titleError'));
      return;
    }
    if (issue) {
      await updateIssue({
        ...issue,
        title: title.trim(),
        description: description.trim(),
        severity,
        photoUris,
      });
    } else {
      await reportIssue({
        vehicleId,
        title: title.trim(),
        description: description.trim(),
        severity,
        photoUris,
      });
    }
    haptic.save();
    sheetRef.current?.dismiss();
  };

  return (
    <GarageSheet
      ref={sheetRef}
      title={issue ? t('sheets.issue.edit') : t('sheets.issue.report')}
      onClose={onClose}
      snapPoints={['88%']}
    >
      <Field
        label={t('sheets.issue.title')}
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          setError(null);
        }}
        placeholder={t('sheets.issue.titlePlaceholder')}
        error={error}
        autoFocus={!issue}
      />
      <Field
        label={t('sheets.issue.description')}
        value={description}
        onChangeText={setDescription}
        placeholder={t('sheets.issue.descriptionPlaceholder')}
        multiline
        style={{ minHeight: 100, textAlignVertical: 'top' }}
      />

      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {t('sheets.issue.severity')}
      </AppText>
      <View style={{ marginBottom: space.lg }}>
        <SeverityDial value={severity} onChange={setSeverity} />
      </View>

      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {t('sheets.issue.photos')}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {photoUris.map((uri, index) => (
          <View key={`${uri}-${index}`} style={{ width: THUMB, height: THUMB }}>
            <Image
              source={{ uri: photoSource(uri) }}
              contentFit="cover"
              accessibilityLabel={t('sheets.issue.photo', { index: index + 1 })}
              style={{ width: THUMB, height: THUMB, borderRadius: radius.xs, backgroundColor: colors.inset }}
            />
            <PressableScale
              accessibilityLabel={t('sheets.issue.removePhoto', { index: index + 1 })}
              hitSlop={12}
              onPress={() => removePhoto(index)}
              style={{
                position: 'absolute',
                top: space.xs2,
                end: space.xs2,
                width: 20,
                height: 20,
                borderRadius: radius.pill,
                backgroundColor: colors.scrim,
                borderWidth: 1,
                borderColor: colors.hairline,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="close" size={10} color={colors.text} strokeWidth={2} />
            </PressableScale>
          </View>
        ))}
        <PressableScale
          accessibilityLabel={t('sheets.issue.addPhotos')}
          onPress={pickPhotos}
          style={{
            width: THUMB,
            height: THUMB,
            borderRadius: radius.xs,
            borderWidth: 1,
            borderColor: colors.stroke,
            borderStyle: 'dashed',
            backgroundColor: colors.inset,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="camera" size={20} color={colors.textSecondary} />
        </PressableScale>
      </View>
      {photoError ? (
        <AppText variant="caption" color="dangerText" style={{ marginTop: space.xs }}>
          {photoError}
        </AppText>
      ) : null}

      <View style={{ marginTop: space.xl }}>
        <Button
          label={issue ? t('sheets.action.saveChanges') : t('sheets.issue.report')}
          onPress={save}
          full
        />
      </View>
    </GarageSheet>
  );
}
