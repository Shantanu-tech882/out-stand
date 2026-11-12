/**
 * app/(tabs)/_layout.tsx
 *
 * Bottom Tab Navigation layout for SmartStudy Mobile.
 * Configured using Expo Router v57 js-tabs API with dynamic safe-area insets
 * and Obsidian Deep theme tokens.
 */

import React from "react";
import { Platform, Text } from "react-native";
import { Tabs } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, typography } from "../../constants/theme";

interface TabIconProps {
  icon: string;
  focused: boolean;
}

function TabIcon({ icon, focused }: TabIconProps) {
  return (
    <Text
      style={{
        fontSize: 20,
        opacity: focused ? 1 : 0.6,
      }}
    >
      {icon}
    </Text>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;
  // Dynamic tab bar height & padding based on device navigation bar (3-button vs gesture)
  const tabBottomPadding = Math.max(bottomInset, Platform.OS === "ios" ? 28 : 10);
  const tabHeight = 52 + tabBottomPadding;

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: {
          ...typography.heading3,
          color: colors.textPrimary,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: tabHeight,
          paddingBottom: tabBottomPadding,
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          headerTitle: "SmartStudy AI",
          headerShown: true,
          tabBarLabel: "Home",
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="⚡" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="subjects"
        options={{
          title: "Subjects",
          headerTitle: "Subjects & Topics",
          headerShown: true,
          tabBarLabel: "Subjects",
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="📚" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: "Study Plan",
          headerTitle: "Study Plan",
          headerShown: true,
          tabBarLabel: "Plan",
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="📅" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: "More",
          headerTitle: "More",
          headerShown: true,
          tabBarLabel: "More",
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="⋯" focused={focused} />
          ),
        }}
      />
      {/* Hidden destinations accessible via More menu with full back navigation */}
      <Tabs.Screen
        name="tools"
        options={{
          href: null,
          title: "Study Tools",
          headerTitle: "Study Tools",
          headerShown: true,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          href: null,
          title: "Profile",
          headerTitle: "Student Profile",
          headerShown: true,
        }}
      />
    </Tabs>
  );
}
