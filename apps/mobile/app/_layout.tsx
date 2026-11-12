/**
 * app/_layout.tsx
 *
 * Root layout with SafeAreaProvider, AuthProvider, auth-state routing guard,
 * and root Stack navigator.
 */

import React, { useEffect } from "react";
import { Stack, useRouter, useSegments, useRootNavigationState } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "../hooks/useAuth";
import { colors } from "../constants/theme";

/**
 * AuthRouteGuard
 *
 * Listens for auth state changes and performs necessary redirects.
 * Crucially, it waits until the root navigator is mounted (`rootNavigationState?.key`)
 * before dispatching any navigation actions, preventing state updates on unmounted navigators.
 */
function AuthRouteGuard() {
  const { user, isLoading, isPasswordRecovery } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  useEffect(() => {
    // 1. Do not navigate before the root navigation tree has mounted
    if (!rootNavigationState?.key) return;
    // 2. Do not navigate while the initial session is being determined
    if (isLoading) return;
    // 3. Do not redirect while a PASSWORD_RECOVERY session is active —
    //    the user must be on the reset-password screen to set their new password.
    if (isPasswordRecovery) return;

    const inAuthGroup = segments[0] === "(auth)";

    const timer = setTimeout(() => {
      if (!user && !inAuthGroup) {
        // Redirect unauthenticated users to login
        router.replace("/(auth)/login");
      } else if (user && inAuthGroup) {
        // Redirect authenticated users to the tab dashboard
        router.replace("/(tabs)");
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [user, isLoading, isPasswordRecovery, segments, router, rootNavigationState?.key]);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AuthRouteGuard />
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.textPrimary,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen
            name="index"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="(tabs)"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="(auth)"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="subjects/[id]"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="flashcards/index"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="flashcards/[id]"
            options={{
              headerShown: false,
            }}
          />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
