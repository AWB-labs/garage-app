import {
  BigShouldersDisplay_600SemiBold,
  BigShouldersDisplay_700Bold,
} from '@expo-google-fonts/big-shoulders-display';
import { Cairo_600SemiBold, Cairo_700Bold } from '@expo-google-fonts/cairo';
import { ChivoMono_400Regular, ChivoMono_500Medium } from '@expo-google-fonts/chivo-mono';
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  useFonts,
} from '@expo-google-fonts/instrument-sans';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SheetHost } from '@/components/sheets/SheetHost';
import { PortalProvider } from '@/components/ui';
import { startSync, stopSync } from '@/sync/engine';
import { useAuthStore } from '@/stores/auth';
import { useGarageStore } from '@/stores/garage';
import { useSettingsStore } from '@/stores/settings';
import { useDirection, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  // Both scripts load up front, in every language. Loading Arabic lazily would
  // mean the picker in Settings switches the language onto faces that are not
  // in memory yet, and the whole app renders one frame of fallback before they
  // arrive. Chivo Mono is shared: numerals are Western in both languages.
  const [fontsLoaded] = useFonts({
    BigShouldersDisplay_600SemiBold,
    BigShouldersDisplay_700Bold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    ChivoMono_400Regular,
    ChivoMono_500Medium,
    Cairo_600SemiBold,
    Cairo_700Bold,
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
  });
  const settingsHydrated = useSettingsStore((s) => s.hydrated);
  const garageHydrated = useGarageStore((s) => s.hydrated);
  const authStatus = useAuthStore((s) => s.status);
  const userId = useAuthStore((s) => s.userId);
  const { colors, isDark } = useTheme();
  const { direction } = useDirection();

  React.useEffect(() => {
    useSettingsStore
      .getState()
      .hydrate()
      .catch((error) => console.error('Settings hydration failed', error));
    useGarageStore
      .getState()
      .hydrate()
      .catch((error) => console.error('Garage hydration failed', error));
    // Resolves to 'disabled' immediately when the build carries no Supabase
    // credentials, which is what keeps the local-only app unchanged.
    useAuthStore
      .getState()
      .initialize()
      .catch((error) => console.error('Auth initialization failed', error));
  }, []);

  // One sync engine, tied to whoever is signed in. Changing account tears the
  // old one down first so its timers and listeners cannot outlive it.
  React.useEffect(() => {
    if (!userId) return;
    void startSync(userId).catch((error) => console.error('Sync failed to start', error));
    return () => stopSync();
  }, [userId]);

  React.useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  const ready = fontsLoaded && settingsHydrated && garageHydrated && authStatus !== 'loading';
  // 'disabled' means no backend in this build, so there is nobody to sign in.
  const signedIn = authStatus !== 'signedOut';

  React.useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // The native splash stays up until fonts and data are in, so every first
  // frame is the real, fully styled screen: no flash of fallback fonts.
  if (!ready) return null;

  // The one place layout direction is set. Fabric hands `direction` to Yoga,
  // and every `flexDirection: 'row'`, `start`, `end`, `marginStart` and
  // `paddingEnd` below this node resolves against it, on both platforms. That
  // is why switching language is a re-render rather than a restart: there is no
  // `I18nManager.forceRTL` anywhere in this app, deliberately. See
  // src/theme/direction.ts for the three things Yoga will not flip for us.
  return (
    <GestureHandlerRootView style={{ flex: 1, direction }}>
      <PortalProvider>
        <BottomSheetModalProvider>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'slide_from_right',
            }}
          >
            {/* Protected takes the routes out of the tree entirely rather than
                redirecting after the fact, so there is no frame where a signed
                out person sees somebody's garage. */}
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="index" />
              <Stack.Screen name="garage" />
              <Stack.Screen name="settings" options={{ animation: 'slide_from_bottom' }} />
              {/* The garage-to-car transition fades under the ExpandingHero clone. */}
              <Stack.Screen name="car/[id]" options={{ animation: 'fade' }} />
            </Stack.Protected>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
            </Stack.Protected>
          </Stack>
          <SheetHost />
        </BottomSheetModalProvider>
      </PortalProvider>
    </GestureHandlerRootView>
  );
}
