import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import React from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';

import { AppText, Button, Card, Icon, PressableScale, Screen, SectionHeader, SegmentedControl } from '@/components/ui';
import { checkpoint } from '@/db/database';
import { useLanguage, useT } from '@/i18n';
import { exportBackup } from '@/lib/backup';
import { DEMO_CAR_IMAGE_KEY } from '@/lib/carImage';
import { exportGaragePdf } from '@/lib/pdf';
import { useFormat } from '@/lib/useFormat';
import { useRestore } from '@/lib/useRestore';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { backChevron, fonts, radius, space, useIsRTL, useTheme } from '@/theme';

type ImageryMode = 'off' | 'demo' | 'key';

const CURRENCIES = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED'] as const;

/**
 * Shown only once a new version is already on the phone.
 *
 * Expo checks on launch, downloads behind the running app, and swaps on the
 * next cold start, so doing nothing here also works. This is for somebody who
 * would rather not wait for it. Garage never restarts itself: that would throw
 * away whatever was half typed into a sheet.
 */
function UpdateReady() {
  const t = useT();
  const { isUpdatePending } = Updates.useUpdates();
  const [restarting, setRestarting] = React.useState(false);

  if (!isUpdatePending) return null;

  const restart = async () => {
    setRestarting(true);
    try {
      await checkpoint();
      await Updates.reloadAsync();
    } catch {
      setRestarting(false);
      Alert.alert(t('settings.update.failed'), t('settings.update.failedBody'));
    }
  };

  return (
    <Card style={{ marginTop: space.lg }}>
      <AppText variant="title">{t('settings.update.title')}</AppText>
      <AppText variant="small" color="textSecondary" style={{ marginTop: space.xs, marginBottom: space.md }}>
        {t('settings.update.body')}
      </AppText>
      <Button label={t('settings.update.action')} onPress={restart} loading={restarting} full />
    </Card>
  );
}

export default function SettingsScreen() {
  const { colors } = useTheme();
  const isRTL = useIsRTL();
  const t = useT();
  const f = useFormat();
  const language = useLanguage();
  const settings = useSettingsStore();
  const restore = useRestore();
  const [saving, setSaving] = React.useState(false);
  const [packing, setPacking] = React.useState<{ done: number; total: number } | null>(null);
  const [printing, setPrinting] = React.useState(false);
  const [keyFocused, setKeyFocused] = React.useState(false);

  // Imagery is one setting with three faces: no key, the demo key, or your own.
  const storedKey = settings.carImageKey;
  const imageryMode: ImageryMode =
    storedKey === '' ? 'off' : storedKey === DEMO_CAR_IMAGE_KEY ? 'demo' : 'key';
  const [keyDraft, setKeyDraft] = React.useState(imageryMode === 'key' ? storedKey : '');

  const setImageryMode = (mode: ImageryMode) => {
    if (mode === 'off') settings.setCarImageKey('');
    else if (mode === 'demo') settings.setCarImageKey(DEMO_CAR_IMAGE_KEY);
    else settings.setCarImageKey(keyDraft.trim());
  };

  /**
   * The readable export. Everything it prints is already in memory and the
   * builder is pure, so the share sheet is the only asynchronous part.
   */
  const exportPdf = async () => {
    setPrinting(true);
    try {
      const s = useGarageStore.getState();
      await exportGaragePdf(
        {
          vehicles: s.vehicles,
          services: s.services,
          reminders: s.reminders,
          issues: s.issues,
          notes: s.notes,
          mileageLogs: s.mileageLogs,
          fuelLogs: s.fuelLogs,
          fluids: s.fluids,
        },
        { t, f, language }
      );
    } catch {
      Alert.alert(t('settings.export.pdfFailed'), t('settings.export.pdfFailedBody'));
    } finally {
      setPrinting(false);
    }
  };

  /**
   * The backup. Unlike the PDF this one reads photos off disk as it goes, so
   * on a garage with years of receipts it is the one operation here that
   * takes real time.
   */
  const saveBackup = async () => {
    setSaving(true);
    try {
      const s = useGarageStore.getState();
      await exportBackup(
        {
          settings: {
            theme: settings.theme,
            unit: settings.unit,
            currency: settings.currency,
            carImageKey: settings.carImageKey,
            language: settings.language,
            ownershipUnit: settings.ownershipUnit,
          },
          vehicles: s.vehicles,
          services: s.services,
          reminders: s.reminders,
          issues: s.issues,
          notes: s.notes,
          mileageLogs: s.mileageLogs,
          fuelLogs: s.fuelLogs,
          fluids: s.fluids,
        },
        // A garage with years of receipts takes real time here, and a spinner
        // that sits still for twenty seconds reads as a hang.
        (done, total) => setPacking(total > 0 ? { done, total } : null)
      );
    } catch {
      Alert.alert(t('backup.export.failed'), t('backup.export.failedBody'));
    } finally {
      setPacking(null);
      setSaving(false);
    }
  };

  const busyLine =
    restore.status ??
    (packing ? t('backup.export.photos', { done: packing.done, total: packing.total }) : null);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg }}>
        <PressableScale accessibilityLabel={t('common.back')} onPress={() => router.back()} style={{ padding: space.sm }}>
          {/* The chevron is drawn, so Yoga never touches it. Back points against
              reading order, which backChevron resolves for the language. */}
          <Icon name={backChevron(isRTL)} size={22} color={colors.textSecondary} />
        </PressableScale>
        <AppText variant="displayXL">{t('settings.title')}</AppText>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.xl4 }}>
        <UpdateReady />
        <SectionHeader overline={t('settings.appearance.overline')} title={t('settings.appearance.title')} />
        <SegmentedControl
          options={[
            { value: 'system', label: t('settings.theme.system') },
            { value: 'dark', label: t('settings.theme.dark') },
            { value: 'light', label: t('settings.theme.light') },
          ]}
          value={settings.theme}
          onChange={settings.setTheme}
        />

        <SectionHeader overline={t('settings.language.overline')} title={t('settings.language.title')} />
        {/* Each option is written in its own language. Somebody hunting for
            Arabic is hunting for العربية, not for the word "Arabic". */}
        <SegmentedControl
          options={[
            { value: 'system', label: t('settings.language.system') },
            { value: 'en', label: t('settings.language.en') },
            { value: 'ar', label: t('settings.language.ar') },
          ]}
          value={settings.language}
          onChange={settings.setLanguage}
        />

        <SectionHeader overline={t('settings.units.overline')} title={t('settings.units.title')} />
        <SegmentedControl
          options={[
            { value: 'km', label: t('domain.unit.kilometers') },
            { value: 'mi', label: t('domain.unit.miles') },
          ]}
          value={settings.unit}
          onChange={settings.setUnit}
        />

        <SectionHeader overline={t('settings.currency.overline')} title={t('settings.currency.title')} />
        {/* The ISO codes stay as they are in both languages: they are what a
            bank statement prints, not copy. */}
        <SegmentedControl
          wrap
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          value={CURRENCIES.includes(settings.currency as (typeof CURRENCIES)[number]) ? settings.currency : 'EGP'}
          onChange={settings.setCurrency}
        />

        <SectionHeader overline={t('common.optional')} title={t('settings.imagery.title')} />
        <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
          {t('settings.imagery.blurb')}
        </AppText>
        <SegmentedControl
          options={[
            { value: 'off', label: t('settings.imagery.drawn') },
            { value: 'demo', label: t('settings.imagery.demo') },
            { value: 'key', label: t('settings.imagery.myKey') },
          ]}
          value={imageryMode}
          onChange={setImageryMode}
        />
        {imageryMode === 'key' ? (
          <TextInput
            accessibilityLabel={t('settings.imagery.keyLabel')}
            value={keyDraft}
            onChangeText={setKeyDraft}
            onFocus={() => setKeyFocused(true)}
            onBlur={() => {
              setKeyFocused(false);
              settings.setCarImageKey(keyDraft.trim());
            }}
            placeholder={t('settings.imagery.keyPlaceholder')}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              marginTop: space.md,
              minHeight: 48,
              borderRadius: radius.sm,
              borderWidth: 1,
              borderColor: keyFocused ? colors.accentText : colors.stroke,
              backgroundColor: colors.inset,
              paddingHorizontal: space.md,
              fontFamily: fonts.mono,
              fontSize: 14,
              color: colors.text,
              // A customer key is a Latin token typed left to right, whatever
              // the interface language is doing around it.
              textAlign: 'left',
              writingDirection: 'ltr',
            }}
          />
        ) : null}

        <SectionHeader overline={t('backup.overline')} title={t('backup.title')} />
        <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
          {t('backup.icloud')}
        </AppText>
        <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
          {t('backup.file')}
        </AppText>
        <View style={{ gap: space.md }}>
          <Button
            label={t('backup.export.action')}
            icon="share"
            variant="ghost"
            onPress={saveBackup}
            loading={saving}
            disabled={printing || restore.busy}
            full
          />
          <Button
            label={t('backup.import.action')}
            icon="garage"
            variant="ghost"
            onPress={restore.start}
            loading={restore.busy}
            disabled={saving || printing}
            full
          />
          {busyLine ? (
            <AppText variant="caption" color="textMuted" center>
              {busyLine}
            </AppText>
          ) : null}
        </View>

        <SectionHeader overline={t('settings.export.overline')} title={t('settings.export.title')} />
        <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
          {t('settings.export.pdfBlurb')}
        </AppText>
        <Button
          label={t('settings.export.pdf')}
          icon="note"
          variant="ghost"
          onPress={exportPdf}
          loading={printing}
          disabled={saving || restore.busy}
          full
        />

        <AppText variant="caption" color="textMuted" center style={{ marginTop: space.xl3 }}>
          {t('settings.version')}
        </AppText>
      </ScrollView>
    </Screen>
  );
}
