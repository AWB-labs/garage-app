import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import { Platform, View } from 'react-native';

import { useLanguage, useT } from '@/i18n';
import { useFormat } from '@/lib/useFormat';
import { hitTarget, radius, space, useTheme } from '@/theme';
import { AppText, Icon, PressableScale } from '@/components/ui';

export interface DateFieldProps {
  label: string;
  value: Date | null;
  onChange: (date: Date | null) => void;
  /** Shown when there is no date. Passing it is also what makes the field clearable. */
  emptyLabel?: string;
  /** For a day still to come, like an expiry. Everything else here records the past. */
  allowFuture?: boolean;
}

/** A date in a sheet, picked from a calendar that opens under the field. */
export function DateField({ label, value, onChange, emptyLabel, allowFuture }: DateFieldProps) {
  const t = useT();
  const f = useFormat();
  const language = useLanguage();
  const { colors, scheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const shown = value ? f.date(value) : (emptyLabel ?? '');

  return (
    <View style={{ marginBottom: space.lg }}>
      <AppText variant="label" color="textMuted" style={{ marginBottom: space.xs }}>
        {label}
      </AppText>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor: colors.stroke,
          backgroundColor: colors.inset,
        }}
      >
        <PressableScale
          accessibilityLabel={`${label}: ${shown}`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((prev) => !prev)}
          style={{
            flex: 1,
            minHeight: 48,
            paddingHorizontal: space.md,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <AppText color={value ? 'text' : 'textMuted'}>{shown}</AppText>
          <Icon name="calendar" size={18} color={colors.textSecondary} />
        </PressableScale>
        {value && emptyLabel ? (
          <PressableScale
            accessibilityLabel={t('myCar.details.clearDate')}
            onPress={() => {
              setOpen(false);
              onChange(null);
            }}
            style={{ width: hitTarget, height: hitTarget, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="close" size={16} color={colors.textMuted} />
          </PressableScale>
        ) : null}
      </View>
      {open ? (
        // The calendar rather than the wheels: this closes on the first pick,
        // and on a wheel the first pick is whichever column stopped first.
        <DateTimePicker
          value={value ?? new Date()}
          mode="date"
          locale={language === 'ar' ? 'ar-EG' : 'en-US'}
          themeVariant={scheme}
          accentColor={colors.accentText}
          maximumDate={allowFuture ? undefined : new Date()}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(event, selected) => {
            setOpen(false);
            if (event.type !== 'dismissed' && selected) onChange(selected);
          }}
        />
      ) : null}
    </View>
  );
}
