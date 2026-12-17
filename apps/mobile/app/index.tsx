/**
 * app/index.tsx
 *
 * Root entry redirect.
 * Preserves the root '/' entry point as a redirect to the (tabs) dashboard.
 */

import React from "react";
import { Redirect } from "expo-router";

export default function RootIndex() {
  return <Redirect href="/(tabs)" />;
}
