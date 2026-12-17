/**
 * lib/storage/secure-storage.ts
 *
 * Secure storage adapter for mobile session management using expo-secure-store.
 *
 * Provides persistent, encrypted-at-rest storage for authentication credentials
 * on native platforms (iOS Keychain / Android EncryptedSharedPreferences where available),
 * avoiding plain unencrypted AsyncStorage.
 *
 * KEY COMPATIBILITY:
 * Expo SecureStore enforces keys matching ^[a-zA-Z0-9.\-_]+$.
 * Arbitrary Firebase Auth keys (e.g. "firebase:authUser:...:[DEFAULT]") are
 * deterministically sanitized into valid SecureStore keys via sanitizeSecureStoreKey().
 */

let SecureStore: typeof import("expo-secure-store") | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  SecureStore = require("expo-secure-store");
} catch {
  // Graceful fallback for non-native or test environments where native modules are absent
}

const memoryFallback = new Map<string, string>();

function isWebEnvironment(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

/**
 * Deterministically transforms arbitrary storage keys into valid SecureStore keys.
 * Expo SecureStore enforces: alphanumeric characters, '.', '-', and '_'.
 * Keys must not be empty.
 *
 * All non-alphanumeric and non-[.-] characters (including ':', '[', ']', and '_')
 * are replaced with a deterministic hex escape sequence: `_${hex}_`.
 *
 * By also escaping `_` as `_5f_`, this transformation is guaranteed to be
 * bijective (collision-free) for all inputs while strictly adhering to SecureStore syntax.
 */
export function sanitizeSecureStoreKey(key: string): string {
  if (!key || typeof key !== "string" || key.trim() === "") {
    return "default_secure_store_key";
  }

  return key.replace(/[^a-zA-Z0-9.-]/g, (char) => {
    return `_${char.charCodeAt(0).toString(16).toLowerCase()}_`;
  });
}

export const SecureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    const safeKey = sanitizeSecureStoreKey(key);
    try {
      if (isWebEnvironment()) {
        return window.localStorage.getItem(safeKey);
      }
      if (SecureStore) {
        return await SecureStore.getItemAsync(safeKey);
      }
      return memoryFallback.get(safeKey) || null;
    } catch (error) {
      console.warn(
        `[SecureStorage] Error reading key "${safeKey}":`,
        error instanceof Error ? error.message : "Unknown error"
      );
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const safeKey = sanitizeSecureStoreKey(key);
    try {
      if (isWebEnvironment()) {
        window.localStorage.setItem(safeKey, value);
        return;
      }
      if (SecureStore) {
        await SecureStore.setItemAsync(safeKey, value);
      } else {
        memoryFallback.set(safeKey, value);
      }
    } catch (error) {
      console.warn(
        `[SecureStorage] Error setting key "${safeKey}":`,
        error instanceof Error ? error.message : "Unknown error"
      );
    }
  },

  async removeItem(key: string): Promise<void> {
    const safeKey = sanitizeSecureStoreKey(key);
    try {
      if (isWebEnvironment()) {
        window.localStorage.removeItem(safeKey);
        return;
      }
      if (SecureStore) {
        await SecureStore.deleteItemAsync(safeKey);
      } else {
        memoryFallback.delete(safeKey);
      }
    } catch (error) {
      console.warn(
        `[SecureStorage] Error removing key "${safeKey}":`,
        error instanceof Error ? error.message : "Unknown error"
      );
    }
  },
};
