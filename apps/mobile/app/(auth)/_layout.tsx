/**
 * app/(auth)/_layout.tsx
 *
 * Stack navigator layout for authentication screens.
 */

import React from "react";
import { Stack } from "expo-router";
import { colors } from "../../constants/theme";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
