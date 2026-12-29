import { Tabs } from 'expo-router/js-tabs';
import React from 'react';

import { CarTabBar } from '@/components/CarTabBar';
import { useT } from '@/i18n';
import { useTheme } from '@/theme';

export default function CarTabsLayout() {
  const { colors } = useTheme();
  // Service is a section without a tab. It lives one level up, on the car's own
  // stack, and the dashboard opens it.
  //
  // The tab bar reads `options.title`, and descriptors recompute their options
  // on every render of the navigator, so switching language repaints the labels.
  const t = useT();
  return (
    <Tabs
      tabBar={(props) => <CarTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('nav.dashboard') }} />
      <Tabs.Screen name="timeline" options={{ title: t('nav.timeline') }} />
      <Tabs.Screen name="fuel" options={{ title: t('nav.fuel') }} />
      <Tabs.Screen name="issues" options={{ title: t('nav.issues') }} />
      <Tabs.Screen name="notes" options={{ title: t('nav.notes') }} />
      <Tabs.Screen name="stats" options={{ title: t('nav.stats') }} />
    </Tabs>
  );
}
