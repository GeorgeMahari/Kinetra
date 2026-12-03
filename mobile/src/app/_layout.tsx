import '@/i18n';

import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { clearPersistedQueries, persistQueryCache, restoreQueryCache } from '@/api/queryPersistence';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { LogoMark } from '@/components/brand/Logo';
import { ThemeProvider, useTheme } from '@/design-system/ThemeProvider';

/** Same mark, size and place as the native splash (app.json: imageWidth 160), so the hand-over is invisible. */
const SPLASH_MARK = 160;

function Splash() {
  const { colors, spacing } = useTheme();
  return (
    <View testID="splash" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <LogoMark size={SPLASH_MARK} />
      <ActivityIndicator
        color={colors.textMuted}
        style={{ position: 'absolute', top: '50%', marginTop: SPLASH_MARK / 2 + spacing.xl }}
      />
    </View>
  );
}

function RootNavigator({ cacheRestored }: { cacheRestored: boolean }) {
  const { colors, scheme } = useTheme();
  const { status, user } = useAuth();
  // The brand face; if it fails to load the app still runs on the system font.
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    // Russian (Cyrillic) text uses Manrope.
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (status === 'loading' || !cacheRestored || (!fontsLoaded && !fontError)) return <Splash />;

  const signedIn = status === 'signedIn';
  // Ages 14-15 before a parent agrees: only the waiting screen exists (the API refuses the rest too).
  const awaitingParent = signedIn && user?.parental_consent === 'pending';
  // Before the email is confirmed with its code (D58): only the code screen exists.
  const awaitingEmail = signedIn && !awaitingParent && user?.email_verification_required === true;
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        {/* Unguarded entry point: redirects to /today or /welcome for the current session. */}
        <Stack.Screen name="index" />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !awaitingParent && !awaitingEmail}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={awaitingParent}>
          <Stack.Screen name="parental-consent" />
        </Stack.Protected>
        <Stack.Protected guard={awaitingEmail}>
          <Stack.Screen name="confirm-email" />
        </Stack.Protected>
        {/* Design-system reference; never registered in production builds. */}
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="dev-gallery" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }),
  );
  // The last server data, restored before the first screen so Today opens on it at once.
  const [cacheRestored, setCacheRestored] = useState(false);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let alive = true;
    void restoreQueryCache(queryClient).finally(() => {
      if (!alive) return;
      stop = persistQueryCache(queryClient);
      setCacheRestored(true);
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [queryClient]);
  const forgetData = useCallback(() => void clearPersistedQueries(queryClient), [queryClient]);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AuthProvider onSessionCleared={forgetData}>
              <RootNavigator cacheRestored={cacheRestored} />
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
