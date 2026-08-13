import { useIsFocused } from '@react-navigation/native';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Alert, ScrollView, TextInput, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  Icon,
  Pill,
  PressableScale,
  Screen,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import { useT } from '@/i18n';
import { roleLabel } from '@/lib/labels';
import { useRouteVehicle } from '@/lib/useRouteVehicle';
import {
  cancelInvite,
  inviteToVehicle,
  listInvites,
  listMembers,
  removeMember,
  setMemberRole,
  type Member,
  type PendingInvite,
  type ShareableRole,
} from '@/sync/sharing';
import { useAuthStore } from '@/stores/auth';
import { useGarageStore } from '@/stores/garage';
import { backChevron, fonts, haptic, radius, space, useDirection, useTheme } from '@/theme';

/**
 * Who else can see this car. Owner only for every control: everybody can read
 * the list, which is what makes shared access legible rather than spooky.
 */
export default function MembersScreen() {
  const { colors } = useTheme();
  const t = useT();
  const { isRTL } = useDirection();
  const { id, vehicle } = useRouteVehicle();
  const myUserId = useAuthStore((s) => s.userId);
  const focused = useIsFocused();

  const [members, setMembers] = React.useState<Member[]>([]);
  const [invites, setInvites] = React.useState<PendingInvite[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<ShareableRole>('editor');
  const [emailFocused, setEmailFocused] = React.useState(false);
  const [inviting, setInviting] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  const isOwner = vehicle?.role === 'owner';

  // The two roles that can be handed out. Held here rather than at module scope
  // so switching language restamps the picker instead of leaving it in English.
  const roleOptions = React.useMemo<{ value: ShareableRole; label: string }[]>(
    () => [
      { value: 'editor', label: roleLabel(t, 'editor') },
      { value: 'viewer', label: roleLabel(t, 'viewer') },
    ],
    [t]
  );

  const load = React.useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const [nextMembers, nextInvites] = await Promise.all([
        listMembers(id),
        // Only the owner can read invitations, so do not ask on their behalf.
        vehicle?.role === 'owner' ? listInvites(id) : Promise.resolve<PendingInvite[]>([]),
      ]);
      setMembers(nextMembers);
      setInvites(nextInvites);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('sharing.error.load'));
    } finally {
      setLoading(false);
    }
  }, [id, vehicle?.role, t]);

  React.useEffect(() => {
    if (focused) void load();
  }, [focused, load]);

  const submitInvite = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;
    setInviting(true);
    setNotice(null);
    setError(null);
    try {
      const outcome = await inviteToVehicle(id, trimmed, role);
      haptic.save();
      setNotice(
        outcome === 'added'
          ? t('sharing.added', { email: trimmed })
          : t('sharing.invited', { email: trimmed })
      );
      setEmail('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('sharing.error.share'));
    } finally {
      setInviting(false);
    }
  };

  const changeRole = (member: Member, next: ShareableRole) => {
    setMembers((list) => list.map((m) => (m.userId === member.userId ? { ...m, role: next } : m)));
    setMemberRole(id, member.userId, next).catch((e: unknown) => {
      setError(e instanceof Error ? e.message : t('sharing.error.role'));
      void load();
    });
  };

  const confirmRemove = (member: Member) => {
    const who = member.displayName ?? member.email;
    Alert.alert(t('sharing.remove.title'), t('sharing.remove.body', { name: who }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'),
        style: 'destructive',
        onPress: () => {
          removeMember(id, member.userId)
            .then(load)
            .catch((e: unknown) =>
              setError(e instanceof Error ? e.message : t('sharing.error.remove'))
            );
        },
      },
    ]);
  };

  const confirmLeave = () => {
    if (!myUserId) return;
    Alert.alert(t('sharing.leave.title'), t('sharing.leave.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('sharing.leave.confirm'),
        style: 'destructive',
        onPress: () => {
          removeMember(id, myUserId)
            .then(async () => {
              // The next sync would notice too, but waiting for it would leave
              // the person staring at a car they no longer belong to.
              // leaveVehicle, not deleteVehicle: this car is somebody else's
              // and must not be tombstoned on their behalf.
              await useGarageStore.getState().leaveVehicle(id);
              router.replace('/garage');
            })
            .catch((e: unknown) =>
              setError(e instanceof Error ? e.message : t('sharing.error.leave'))
            );
        },
      },
    ]);
  };

  const carName = vehicle
    ? (vehicle.nickname ?? `${vehicle.make} ${vehicle.model}`)
    : t('sharing.thisCar');

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg }}>
        <PressableScale
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={{ padding: space.sm }}
        >
          {/* Back points the way you came from, which is the other side in Arabic. */}
          <Icon name={backChevron(isRTL)} size={22} color={colors.textSecondary} />
        </PressableScale>
        <AppText variant="displayXL">{t('sharing.title')}</AppText>
      </View>
      <AppText variant="small" color="textSecondary" style={{ marginStart: space.xl2 }}>
        {carName}
      </AppText>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: space.xl4 }}
      >
        {error ? (
          <View
            accessibilityLiveRegion="polite"
            style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg, alignItems: 'flex-start' }}
          >
            <Icon name="alert" size={16} color={colors.dangerText} strokeWidth={1.8} />
            <AppText variant="small" color="dangerText" style={{ flex: 1 }}>
              {error}
            </AppText>
          </View>
        ) : null}

        <SectionHeader overline={t('sharing.section.access')} title={t('sharing.section.people')} />

        {loading ? (
          <ActivityIndicator color={colors.accentText} style={{ marginTop: space.xl }} />
        ) : members.length === 0 ? (
          <EmptyState
            icon="garage"
            title={t('sharing.empty.title')}
            body={t('sharing.empty.body')}
          />
        ) : (
          <View style={{ gap: space.sm }}>
            {members.map((member) => {
              const isMe = member.userId === myUserId;
              const canManage = isOwner && !isMe && member.role !== 'owner';
              const who = member.displayName ?? member.email;
              return (
                <Card key={member.userId} accessible={false}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: space.sm,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodySemi" numberOfLines={1}>
                        {isMe ? t('sharing.member.self', { name: who }) : who}
                      </AppText>
                      {/* No `ltr` here: an address is one Latin run either way, and
                          forcing it left would strand it under a right aligned name. */}
                      {member.displayName ? (
                        <AppText variant="caption" color="textMuted" numberOfLines={1}>
                          {member.email}
                        </AppText>
                      ) : null}
                    </View>
                    <Pill
                      label={roleLabel(t, member.role)}
                      color={member.role === 'owner' ? 'accentText' : 'textSecondary'}
                    />
                  </View>

                  {canManage ? (
                    <View style={{ marginTop: space.md, gap: space.sm }}>
                      <SegmentedControl
                        options={roleOptions}
                        value={member.role === 'viewer' ? 'viewer' : 'editor'}
                        onChange={(next) => changeRole(member, next)}
                      />
                      <Button
                        label={t('common.remove')}
                        variant="danger"
                        icon="trash"
                        onPress={() => confirmRemove(member)}
                        full
                      />
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}

        {isOwner && invites.length > 0 ? (
          <>
            <SectionHeader
              overline={t('sharing.section.waiting')}
              title={t('sharing.section.invitations')}
            />
            <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
              {t('sharing.invites.body')}
            </AppText>
            <View style={{ gap: space.sm }}>
              {invites.map((invite) => (
                <Card key={invite.id} accessible={false}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: space.sm,
                    }}
                  >
                    <AppText variant="body" style={{ flex: 1 }} numberOfLines={1}>
                      {invite.email}
                    </AppText>
                    <Pill label={roleLabel(t, invite.role)} />
                    <PressableScale
                      accessibilityLabel={t('sharing.invites.cancelA11y', { email: invite.email })}
                      onPress={() => {
                        cancelInvite(invite.id)
                          .then(load)
                          .catch((e: unknown) =>
                            setError(e instanceof Error ? e.message : t('sharing.error.cancelInvite'))
                          );
                      }}
                      style={{ padding: space.xs }}
                    >
                      <Icon name="close" size={18} color={colors.textMuted} />
                    </PressableScale>
                  </View>
                </Card>
              ))}
            </View>
          </>
        ) : null}

        {isOwner ? (
          <>
            <SectionHeader
              overline={t('sharing.section.add')}
              title={t('sharing.section.shareCar')}
            />
            <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
              {t('sharing.add.body')}
            </AppText>
            <TextInput
              accessibilityLabel={t('sharing.add.emailA11y')}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setEmailFocused(true)}
              onBlur={() => setEmailFocused(false)}
              placeholder={t('sharing.add.emailPlaceholder')}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="go"
              onSubmitEditing={() => void submitInvite()}
              style={{
                minHeight: 48,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: emailFocused ? colors.accentText : colors.stroke,
                backgroundColor: colors.inset,
                paddingHorizontal: space.md,
                fontFamily: fonts.body,
                fontSize: 16,
                // An address is typed left to right in every language, so the
                // caret starts where the first character goes.
                textAlign: 'left',
                writingDirection: 'ltr',
                color: colors.text,
              }}
            />
            <View style={{ marginTop: space.md }}>
              <SegmentedControl options={roleOptions} value={role} onChange={setRole} />
            </View>
            <View style={{ marginTop: space.md }}>
              <Button
                label={t('sharing.add.action')}
                icon="plus"
                onPress={() => void submitInvite()}
                loading={inviting}
                disabled={email.trim() === ''}
                full
              />
            </View>
            {notice ? (
              <AppText
                variant="small"
                color="successText"
                accessibilityLiveRegion="polite"
                style={{ marginTop: space.md }}
              >
                {notice}
              </AppText>
            ) : null}
          </>
        ) : (
          <>
            <SectionHeader
              overline={t('sharing.section.yourAccess')}
              title={roleLabel(t, vehicle?.role ?? 'viewer')}
            />
            <AppText variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
              {vehicle?.role === 'editor' ? t('sharing.access.editor') : t('sharing.access.viewer')}
            </AppText>
            <Button
              label={t('sharing.leave.action')}
              variant="danger"
              onPress={confirmLeave}
              full
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
