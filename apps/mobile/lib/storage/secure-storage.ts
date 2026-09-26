/**
 * lib/storage/secure-storage.ts
 *
 * Secure storage adapter for Supabase mobile session management using expo-secure-store.
 *
 * Provides persistent, encrypted-at-rest storage for authentication credentials
 * on native platforms (iOS Keychain / Android EncryptedSharedPreferences where available),
 * avoiding plain unencrypted AsyncStorage.
 */

import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const SecureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    try {
      if (Platform.OS === "web") {
        if (typeof window !== "undefined" && window.localStorage) {
          return window.localStorage.getItem(key);
        }
        return null;
      }
      return await SecureStore.getItemAsync(key);
    } catch (error) {
      console.warn(`[SecureStorage] Error reading key "${key}":`, error);
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      if (Platform.OS === "web") {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(key, value);
        }
        return;
      }
      await SecureStore.setItemAsync(key, value);
    } catch (error) {
      console.warn(`[SecureStorage] Error setting key "${key}":`, error);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      if (Platform.OS === "web") {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.removeItem(key);
        }
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      console.warn(`[SecureStorage] Error removing key "${key}":`, error);
    }
  },
};
