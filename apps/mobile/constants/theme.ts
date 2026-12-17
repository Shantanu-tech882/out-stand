/**
 * Obsidian Deep Theme Tokens for SmartStudy Mobile
 * Harmonized with the web design system while optimized for mobile-first viewports.
 */

export const colors = {
  background: "#09090b",       // Zinc 950
  surface: "#121215",          // Zinc 900 tint
  surfaceCard: "#18181b",      // Zinc 900
  surfaceCardHover: "#27272a", // Zinc 800
  border: "#27272a",           // Zinc 800
  borderSubtle: "#1f1f23",     // Zinc 850

  // Primary brand palette (Indigo / Violet)
  primary: "#6366f1",          // Indigo 500
  primaryHover: "#4f46e5",     // Indigo 600
  primarySubtle: "rgba(99, 102, 241, 0.12)",

  // Secondary accents
  accent: "#8b5cf6",           // Violet 500
  accentSubtle: "rgba(139, 92, 246, 0.12)",

  // Functional colors
  success: "#10b981",          // Emerald 500
  warning: "#f59e0b",          // Amber 500
  error: "#ef4444",            // Red 500
  errorSubtle: "rgba(239, 68, 68, 0.12)",
  info: "#0ea5e9",             // Sky 500

  // Text hierarchy
  textPrimary: "#fafafa",      // Zinc 50
  textSecondary: "#a1a1aa",    // Zinc 400
  textMuted: "#71717a",        // Zinc 500
  textDisabled: "#52525b",     // Zinc 600

  // Input fields
  inputBackground: "#18181b",
  inputBorder: "#27272a",
  inputPlaceholder: "#71717a",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 36,
};

export const borderRadius = {
  sm: 6,
  md: 10,
  lg: 14,
  full: 9999,
};

export const typography = {
  heading1: {
    fontSize: 24,
    fontWeight: "700" as const,
    lineHeight: 30,
    color: colors.textPrimary,
  },
  heading2: {
    fontSize: 19,
    fontWeight: "600" as const,
    lineHeight: 25,
    color: colors.textPrimary,
  },
  heading3: {
    fontSize: 16,
    fontWeight: "600" as const,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  body: {
    fontSize: 14,
    fontWeight: "400" as const,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  bodySmall: {
    fontSize: 12,
    fontWeight: "400" as const,
    lineHeight: 16,
    color: colors.textMuted,
  },
  caption: {
    fontSize: 11,
    fontWeight: "500" as const,
    lineHeight: 14,
    color: colors.textMuted,
  },
  button: {
    fontSize: 14,
    fontWeight: "600" as const,
    lineHeight: 18,
    color: colors.textPrimary,
  },
};

export const layout = {
  screenPadding: spacing.md,
  cardPadding: spacing.md,
  cardMarginBottom: spacing.md,
  minTouchTarget: 44,
};
