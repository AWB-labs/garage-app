import { router } from 'expo-router';
import React from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';

import { AppText, Button, Icon, PressableScale, Screen, SectionHeader, SegmentedControl } from '@/components/ui';
import { useLanguage, useT } from '@/i18n';
import { DEMO_CAR_IMAGE_KEY } from '@/lib/carImage';
import { exportGarage } from '@/lib/export';
import { exportGaragePdf } from '@/lib/pdf';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useFormat } from '@/lib/useFormat';
import { deleteAccountAndClearLocal, signOutAndClearLocal, syncNow, useSyncStore } from '@/sync/engine';
import { removeMember } from '@/sync/sharing';
import { useAuthStore } from '@/stores/auth';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { backChevron, fonts, radius, space, useIsRTL, useTheme } from '@/theme';

type ImageryMode = 'off' | 'demo' | 'key';

const CURRENCIES = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED'] as const;

export default function SettingsScreen() {
  const { colors } = useTheme();
  const isRTL = useIsRTL();
  const t = useT();
  const f = useFormat();
  const language = useLanguage();
  const settings = useSettingsStore();
  const [exporting, setExporting] = React.useState(false);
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
   * The readable export. Everything it prints is already in memory, and the
   * builder is pure, so this never waits on the network any more than the JSON
   * one does. The share sheet is the only asynchronous part.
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
        },
        { t, f, language }
      );
    } catch {
      Alert.alert(t('settings.export.pdfFailed'), t('settings.export.pdfFailedBody'));
    } finally {
      setPrinting(false);
    }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const s = useGarageStore.getState();
      await exportGarage({
        settings: {
          theme: settings.theme,
          unit: settings.unit,
          currency: settings.currency,
          carImageKey: settings.carImageKey,
          language: settings.language,
        },
        vehicles: s.vehicles,
        services: s.services,
        reminders: s.reminders,
        issues: s.issues,
        notes: s.notes,
        mileageLogs: s.mileageLogs,
      });
    } finally {
      setExporting(false);
    }
  };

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

        {isSupabaseConfigured ? <AccountSection /> : null}

        <SectionHeader overline={t('settings.export.overline')} title={t('settings.export.title')} />
        <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
          {isSupabaseConfigured ? t('settings.export.blurbAccount') : t('settings.export.blurbLocal')}
        </AppText>
        <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
          {t('settings.export.pdfBlurb')}
        </AppText>
        <View style={{ gap: space.md }}>
          <Button
            label={t('settings.export.pdf')}
            icon="note"
            variant="ghost"
            onPress={exportPdf}
            loading={printing}
            disabled={exporting}
            full
          />
          <Button
            label={t('settings.export.action')}
            icon="share"
            variant="ghost"
            onPress={exportData}
            loading={exporting}
            disabled={printing}
            full
          />
        </View>

        <AppText variant="caption" color="textMuted" center style={{ marginTop: space.xl3 }}>
          {isSupabaseConfigured ? t('settings.version.account') : t('settings.version.local')}
        </AppText>
      </ScrollView>
    </Screen>
  );
}

/**
 * Only rendered when the build carries Supabase credentials. Shows the account,
 * whether anything is still waiting to upload, and the way out.
 */
function AccountSection() {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();
  const email = useAuthStore((s) => s.email);
  const userId = useAuthStore((s) => s.userId);
  const vehicles = useGarageStore((s) => s.vehicles);
  const { phase, pending, lastSyncedAt, error } = useSyncStore();
  const [leaving, setLeaving] = React.useState(false);
  const [deletingAccount, setDeletingAccount] = React.useState(false);

  const status =
    phase === 'syncing'
      ? t('settings.sync.syncing')
      : pending > 0
        ? t('settings.sync.pending', { count: pending })
        : lastSyncedAt
          ? t('settings.sync.syncedAgo', { when: f.relative(lastSyncedAt) })
          : t('settings.sync.never');

  const confirmSignOut = () => {
    const warning =
      pending > 0 ? t('settings.signOut.pending', { count: pending }) : t('settings.signOut.safe');

    Alert.alert(t('settings.signOut.title'), t('settings.signOut.body', { warning }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.signOut.action'),
        style: 'destructive',
        onPress: () => {
          setLeaving(true);
          // Best effort push before the local copy goes. A failure here is not
          // a reason to trap somebody in an account they want to leave.
          syncNow()
            .catch(() => {})
            .then(() => useAuthStore.getState().signOut())
            .then(() => signOutAndClearLocal())
            .catch(() => {})
            .finally(() => setLeaving(false));
        },
      },
    ]);
  };

  const confirmDeleteAccount = () => {
    if (!userId) return;
    const owned = vehicles.filter((v) => v.role === 'owner');
    const shared = vehicles.filter((v) => v.role !== 'owner');

    // Each clause is a whole sentence, so the body is a join rather than a
    // template with leading spaces baked into the translations.
    const body = [
      t('settings.delete.lead'),
      owned.length > 0 ? t('settings.delete.owned', { count: owned.length }) : '',
      shared.length > 0 ? t('settings.delete.shared', { count: shared.length }) : '',
      pending > 0 ? t('settings.delete.pending', { count: pending }) : '',
    ]
      .filter(Boolean)
      .join(' ');

    Alert.alert(t('settings.delete.title'), body, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setDeletingAccount(true);
          void (async () => {
            try {
              // Best effort: whatever else is still queued gets a chance to
              // land before the owned cars below queue their own tombstone.
              await syncNow().catch(() => {});

              for (const v of useGarageStore.getState().vehicles) {
                if (v.role === 'owner') {
                  await useGarageStore.getState().deleteVehicle(v.id);
                } else {
                  // Online only, same as leaving from the sharing screen:
                  // the server has to accept the membership is gone rather
                  // than have it queued and hoped for.
                  await removeMember(v.id, userId);
                  await useGarageStore.getState().leaveVehicle(v.id);
                }
              }

              // Pushes the tombstones just queued for anything owned, so
              // other members have a chance to see the delete before the
              // account RPC below cascades the row away for good.
              await syncNow().catch(() => {});

              await deleteAccountAndClearLocal();
            } catch (e) {
              Alert.alert(
                t('settings.delete.failedTitle'),
                e instanceof Error ? e.message : t('settings.delete.failedBody')
              );
            } finally {
              setDeletingAccount(false);
            }
          })();
        },
      },
    ]);
  };

  return (
    <>
      <SectionHeader overline={t('settings.account.overline')} title={t('settings.account.title')} />
      <View style={{ gap: space.xs, marginBottom: space.md }}>
        {/* An address is a Latin run: Arabic base direction would swing its
            dots and @ to the wrong end. The signed in fallback is copy. */}
        <AppText variant="body" numberOfLines={1} ltr={!!email}>
          {email ?? t('settings.account.signedIn')}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Icon
            name={error ? 'alert' : phase === 'syncing' ? 'clock' : 'check'}
            size={14}
            color={error ? colors.dangerText : colors.textMuted}
            strokeWidth={1.8}
          />
          <AppText variant="caption" color={error ? 'dangerText' : 'textMuted'} style={{ flex: 1 }}>
            {error ?? status}
          </AppText>
        </View>
      </View>
      <View style={{ gap: space.md }}>
        <Button
          label={t('settings.sync.action')}
          icon="clock"
          variant="ghost"
          onPress={() => void syncNow()}
          loading={phase === 'syncing'}
          full
        />
        <Button
          label={t('settings.signOut.action')}
          variant="danger"
          onPress={confirmSignOut}
          loading={leaving}
          disabled={deletingAccount}
          full
        />
        <Button
          label={t('settings.delete.action')}
          icon="trash"
          variant="danger"
          onPress={confirmDeleteAccount}
          loading={deletingAccount}
          disabled={leaving}
          full
        />
      </View>
    </>
  );
}
