/**
 * @smartstudy/shared
 *
 * Client-safe, server-safe, framework-independent shared library
 * consumed by Web (Next.js), Mobile (React Native / Expo), and Backend services.
 */

// Types
export * from "./types";
export * from "./types/ai-models";

// Validation Schemas
export * from "./schemas/auth";
export * from "./schemas/onboarding";
export * from "./schemas/ai-plan";

// Constants
export * from "./constants";
export * from "./constants/gamification";

// Utilities
export * from "./utils/spaced-repetition";
export * from "./utils/greeting";
