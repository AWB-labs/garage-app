import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import React from 'react';
import { Alert, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CarHeader } from '@/components/CarHeader';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Icon,
  PressableScale,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { useT } from '@/i18n';
import type { Note } from '@/lib/types';
import { useAttribution, withAuthor } from '@/lib/useAttribution';
import { useFormat } from '@/lib/useFormat';
import { useRouteVehicle } from '@/lib/useRouteVehicle';
import { useGarageStore } from '@/stores/garage';
import { useSheetsStore } from '@/stores/sheets';
import {
  haptic,
  hitTarget,
  radius,
  space,
  springs,
  staggerStep,
  type,
  useDirection,
  useMotion,
  useTheme,
  useTypeFonts,
} from '@/theme';

type Row = { key: string; kind: 'stamp' } | { key: string; kind: 'note'; note: Note };

/** Reanimated entering config, as accepted by Animated.View. */
type EnteringProp = React.ComponentProps<typeof Animated.View>['entering'];

/** Rows past this index enter together: deep scrolling is never delayed. */
const ENTRANCE_CAP = 8;
/** After this window the mount choreography is over; later rows enter plain. */
const ENTRANCE_WINDOW_MS = staggerStep * 16;

/**
 * No `layout` transition lives on these rows. They sit inside recycled
 * FlashList cells, where the same view instance is handed a different note on
 * scroll, so a layout spring would animate the height of unrelated content and
 * could never animate the pin reorder (FlashList moves the cell, not the row).
 */

/** Small mono stamp above the pinned group. */
const PinnedStamp = React.memo(function PinnedStamp() {
  const t = useT();
  return (
    <View style={{ paddingTop: space.xs, paddingBottom: space.sm }}>
      <AppText variant="label" color="textMuted">
        {t('notes.pinnedStamp')}
      </AppText>
    </View>
  );
});

interface NoteRowProps {
  note: Note;
  /** Already a sentence, or null on a car nobody else can see. */
  author: string | null;
  /** Undefined once the mount choreography is over, so recycled rows never replay it. */
  entering: EnteringProp;
  onOpen: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onDelete: (note: Note) => void;
}

const NoteRow = React.memo(function NoteRow({
  note,
  author,
  entering,
  onOpen,
  onTogglePin,
  onDelete,
}: NoteRowProps) {
  const { colors } = useTheme();
  const t = useT();
  const f = useFormat();

  const date = f.date(note.updatedAt);
  const dateCaption =
    note.createdAt === note.updatedAt ? t('notes.added', { date }) : t('notes.edited', { date });

  return (
    <Animated.View entering={entering} style={{ marginBottom: space.md }}>
      {/* The card nests the pin button, so it is not an accessibility element itself:
          the body and the pin button are reached separately by a screen reader. */}
      <Card accessible={false} onPress={() => onOpen(note)} onLongPress={() => onDelete(note)}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={withAuthor(
              t,
              note.pinned
                ? t('notes.a11y.rowPinned', { body: note.body, caption: dateCaption })
                : t('notes.a11y.row', { body: note.body, caption: dateCaption }),
              author
            )}
            accessibilityHint={t('notes.a11y.openHint')}
            accessibilityActions={[
              { name: 'longpress', label: t('notes.delete') },
              { name: 'delete', label: t('notes.delete') },
            ]}
            onAccessibilityAction={(event) => {
              const action = event.nativeEvent.actionName;
              if (action === 'longpress' || action === 'delete') onDelete(note);
            }}
            style={{ flex: 1 }}
          >
            <AppText numberOfLines={6}>{note.body}</AppText>
            <AppText variant="label" color="textMuted" style={{ marginTop: space.sm }}>
              {dateCaption}
            </AppText>
            {author ? (
              <AppText variant="caption" color="textMuted" numberOfLines={1}>
                {author}
              </AppText>
            ) : null}
          </View>
          <PressableScale
            onPress={() => onTogglePin(note)}
            accessibilityLabel={note.pinned ? t('notes.unpin') : t('notes.pin')}
            accessibilityState={{ selected: note.pinned }}
            style={{
              width: hitTarget,
              height: hitTarget,
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: -space.sm,
              marginEnd: -space.sm,
            }}
          >
            <Icon
              name="pin"
              size={18}
              color={note.pinned ? colors.accentText : colors.textMuted}
              strokeWidth={note.pinned ? 2 : 1.5}
            />
          </PressableScale>
        </View>
      </Card>
    </Animated.View>
  );
});

export default function NotesScreen() {
  const { id, vehicle } = useRouteVehicle();
  const notes = useGarageStore((s) => s.notes);
  const togglePinNote = useGarageStore((s) => s.togglePinNote);
  const deleteNote = useGarageStore((s) => s.deleteNote);
  const openSheet = useSheetsStore((s) => s.open);
  const { colors } = useTheme();
  const { reduced, stagger } = useMotion();
  const t = useT();
  const typeFonts = useTypeFonts();
  const { textAlign } = useDirection();
  const attribution = useAttribution(id);

  const [query, setQuery] = React.useState('');
  const [focused, setFocused] = React.useState(false);

  const vehicleNotes = React.useMemo(() => notes.filter((n) => n.vehicleId === id), [notes, id]);
  const needle = query.trim().toLowerCase();
  const searching = needle.length > 0;

  const rows = React.useMemo<Row[]>(() => {
    const matches = searching
      ? vehicleNotes.filter((n) => n.body.toLowerCase().includes(needle))
      : vehicleNotes;
    const byRecency = (a: Note, b: Note) =>
      a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0;
    const pinned = matches.filter((n) => n.pinned).sort(byRecency);
    const rest = matches.filter((n) => !n.pinned).sort(byRecency);
    const out: Row[] = [];
    if (pinned.length > 0) {
      out.push({ key: 'stamp:pinned', kind: 'stamp' });
      for (const n of pinned) out.push({ key: n.id, kind: 'note', note: n });
    }
    for (const n of rest) out.push({ key: n.id, kind: 'note', note: n });
    return out;
  }, [vehicleNotes, needle, searching]);

  const matchCount = React.useMemo(() => rows.filter((r) => r.kind === 'note').length, [rows]);

  const openNote = React.useCallback(
    (note?: Note) => openSheet({ kind: 'note', vehicleId: id, note }),
    [openSheet, id]
  );
  const togglePin = React.useCallback(
    (note: Note) => {
      haptic.select();
      void togglePinNote(note.id);
    },
    [togglePinNote]
  );
  const confirmDelete = React.useCallback(
    (note: Note) => {
      haptic.warn();
      Alert.alert(t('notes.delete'), t('notes.deleteBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => void deleteNote(note.id) },
      ]);
    },
    [deleteNote, t]
  );

  // Entrance choreography runs once per mount; rows mounted later (scroll,
  // recycling, a search query that regrows the list) skip it so the list never
  // re-staggers mid-session.
  const entranceActive = React.useRef(true);
  React.useEffect(() => {
    const timer = setTimeout(() => {
      entranceActive.current = false;
    }, ENTRANCE_WINDOW_MS);
    return () => clearTimeout(timer);
  }, []);

  const renderItem = React.useCallback(
    ({ item, index }: ListRenderItemInfo<Row>) => {
      if (item.kind === 'stamp') return <PinnedStamp />;
      const entering =
        !entranceActive.current || reduced
          ? undefined
          : FadeInDown.delay(stagger(Math.min(index + 2, ENTRANCE_CAP)))
              .springify()
              .damping(springs.settle.damping)
              .stiffness(springs.settle.stiffness)
              .overshootClamping(1);
      return (
        <NoteRow
          note={item.note}
          author={attribution.by(item.note.createdBy)}
          entering={entering}
          onOpen={openNote}
          onTogglePin={togglePin}
          onDelete={confirmDelete}
        />
      );
    },
    [openNote, togglePin, confirmDelete, reduced, stagger, attribution]
  );

  if (!vehicle) return null;

  const count = vehicleNotes.length;
  const enter = (index: number) =>
    reduced
      ? undefined
      : FadeInDown.delay(stagger(index))
          .springify()
          .damping(springs.settle.damping)
          .stiffness(springs.settle.stiffness)
          .overshootClamping(1);

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: space.lg }}>
        <CarHeader vehicle={vehicle} />
        <Animated.View entering={enter(0)}>
          <SectionHeader
            overline={t('notes.overline')}
            title={t('nav.notes')}
            accessory={
              <AppText variant="label" color="textMuted">
                {t('notes.count', { count })}
              </AppText>
            }
          />
        </Animated.View>
        <Animated.View entering={enter(1)} style={{ marginBottom: space.md }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.inset,
              borderRadius: radius.sm,
              borderWidth: 1,
              borderColor: focused ? colors.accentText : colors.stroke,
              minHeight: 48,
              paddingStart: space.md,
            }}
          >
            <Icon name="search" size={18} color={focused ? colors.accentText : colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('notes.search')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('notes.search')}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              selectionColor={colors.accent}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              style={{
                flex: 1,
                minHeight: 48,
                paddingHorizontal: space.md,
                paddingVertical: space.md,
                // A raw TextInput cannot go through AppText, so the language's
                // body face and the start edge are resolved here by hand.
                fontFamily: typeFonts.body,
                fontSize: type.body.fontSize,
                color: colors.text,
                textAlign,
              }}
            />
            {query.length > 0 ? (
              <PressableScale
                onPress={() => setQuery('')}
                accessibilityLabel={t('notes.clearSearch')}
                style={{
                  width: hitTarget,
                  height: hitTarget,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="close" size={16} color={colors.textMuted} />
              </PressableScale>
            ) : null}
          </View>
          {searching ? (
            <AppText
              variant="label"
              color="textMuted"
              accessibilityLiveRegion="polite"
              style={{ marginTop: space.sm }}
            >
              {t('notes.resultCount', { count: matchCount })}
            </AppText>
          ) : null}
        </Animated.View>
      </View>
      <FlashList
        style={{ flex: 1 }}
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => (row.kind === 'stamp' ? 'stamp' : row.note.pinned ? 'pinned' : 'note')}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingTop: space.xs,
          paddingBottom: space.xl4,
        }}
        ListEmptyComponent={
          searching ? (
            <View style={{ alignItems: 'center', paddingVertical: space.xl3, gap: space.sm }}>
              <Icon name="search" size={28} color={colors.textMuted} />
              <AppText variant="bodyMedium">{t('notes.noMatch')}</AppText>
              <AppText variant="small" color="textSecondary">
                {t('notes.noMatchBody')}
              </AppText>
            </View>
          ) : (
            <EmptyState
              icon="note"
              title={t('notes.empty.title')}
              body={t('notes.empty.body')}
              actionLabel={t('notes.add')}
              onAction={() => openNote()}
            />
          )
        }
        ListFooterComponent={
          rows.length > 0 ? (
            <View style={{ marginTop: space.xs }}>
              <Button
                label={t('notes.add')}
                icon="plus"
                variant="ghost"
                onPress={() => openNote()}
                full
              />
            </View>
          ) : null
        }
      />
    </Screen>
  );
}
