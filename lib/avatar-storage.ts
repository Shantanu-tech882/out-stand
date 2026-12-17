/**
 * lib/avatar-storage.ts
 *
 * Client-side avatar management with IndexedDB persistence and localStorage sync.
 * Supports curated avatar presets and custom image uploads up to 5MB.
 */

export interface AvatarPreset {
  id: string;
  name: string;
  category: "student" | "specialist" | "mascot";
  gradient: string;
  accentColor: string;
  svgIcon: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: "preset:scholar",
    name: "The Scholar",
    category: "student",
    gradient: "from-blue-600 via-indigo-600 to-violet-700",
    accentColor: "#4F46E5",
    svgIcon: "school",
  },
  {
    id: "preset:graduate",
    name: "The Graduate",
    category: "student",
    gradient: "from-emerald-500 via-teal-600 to-cyan-700",
    accentColor: "#0D9488",
    svgIcon: "history_edu",
  },
  {
    id: "preset:scientist",
    name: "The Scientist",
    category: "specialist",
    gradient: "from-cyan-500 via-blue-600 to-indigo-700",
    accentColor: "#0284C7",
    svgIcon: "science",
  },
  {
    id: "preset:coder",
    name: "The Coder",
    category: "specialist",
    gradient: "from-violet-600 via-purple-600 to-pink-600",
    accentColor: "#7C3AED",
    svgIcon: "terminal",
  },
  {
    id: "preset:mathematician",
    name: "The Mathematician",
    category: "specialist",
    gradient: "from-amber-500 via-orange-600 to-red-600",
    accentColor: "#EA580C",
    svgIcon: "calculate",
  },
  {
    id: "preset:artist",
    name: "The Creative",
    category: "specialist",
    gradient: "from-pink-500 via-rose-600 to-purple-700",
    accentColor: "#E11D48",
    svgIcon: "palette",
  },
  {
    id: "preset:bookworm",
    name: "The Bookworm",
    category: "student",
    gradient: "from-amber-600 via-amber-700 to-yellow-800",
    accentColor: "#D97706",
    svgIcon: "menu_book",
  },
  {
    id: "preset:owl",
    name: "Wise Owl",
    category: "mascot",
    gradient: "from-teal-600 via-emerald-700 to-green-800",
    accentColor: "#059669",
    svgIcon: "psychology",
  },
  {
    id: "preset:astronaut",
    name: "Astronaut",
    category: "mascot",
    gradient: "from-slate-700 via-indigo-900 to-black",
    accentColor: "#6366F1",
    svgIcon: "rocket_launch",
  },
  {
    id: "preset:champion",
    name: "Champion",
    category: "mascot",
    gradient: "from-yellow-400 via-amber-500 to-orange-600",
    accentColor: "#F59E0B",
    svgIcon: "emoji_events",
  },
  {
    id: "preset:innovator",
    name: "Innovator",
    category: "specialist",
    gradient: "from-orange-500 via-red-500 to-pink-600",
    accentColor: "#EF4444",
    svgIcon: "lightbulb",
  },
  {
    id: "preset:zen",
    name: "Zen Master",
    category: "mascot",
    gradient: "from-sky-400 via-teal-500 to-emerald-600",
    accentColor: "#14B8A6",
    svgIcon: "self_improvement",
  },
];

const DB_NAME = "SmartStudyAvatarDB";
const STORE_NAME = "avatars";
const DB_VERSION = 1;
const STORAGE_PREFIX = "smartstudy_avatar_";
const AVATAR_EVENT = "smartstudy-avatar-updated";
const ALLOWED_RASTER_DATA_URI_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[a-z0-9+/=]+$/i;
const BLOCKED_IMAGE_EXTENSION_RE = /\.(svgz?|html?)([?#].*)?$/i;

/**
 * Validates that an avatar reference is a preset, a safe relative/HTTPS raster URL,
 * or a raster base64 data URI (explicitly blocking SVG, HTML, and script schemes).
 */
export function isSafeAvatarImageSource(value: string | null | undefined): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 7_000_000) return false;

  if (/^preset:[a-z0-9_-]+$/i.test(trimmed)) {
    return true;
  }

  if (trimmed.startsWith("data:")) {
    return ALLOWED_RASTER_DATA_URI_RE.test(trimmed);
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return !BLOCKED_IMAGE_EXTENSION_RE.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    const isAllowedProtocol =
      parsed.protocol === "https:" ||
      (parsed.protocol === "http:" &&
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"));
    if (!isAllowedProtocol) return false;
    return !BLOCKED_IMAGE_EXTENSION_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

function openDB(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "userId" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function resolveKey(userId?: string | null): string {
  return userId && userId.trim() ? userId.trim() : "default_user";
}

/**
 * Synchronous initial avatar lookup from localStorage for zero-flicker SSR hydration.
 */
export function getStoredAvatarSync(userId?: string | null): string | null {
  if (typeof window === "undefined") return null;
  try {
    const key = STORAGE_PREFIX + resolveKey(userId);
    const stored = localStorage.getItem(key);
    return stored && isSafeAvatarImageSource(stored) ? stored : null;
  } catch {
    return null;
  }
}

/**
 * Asynchronously retrieves stored avatar from IndexedDB (with localStorage fallback).
 */
export async function getStoredAvatar(userId?: string | null): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const key = resolveKey(userId);
  try {
    const db = await openDB();
    if (db) {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);

      const result = await new Promise<{ avatar: string } | null>((resolve) => {
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });

      if (result?.avatar && isSafeAvatarImageSource(result.avatar)) {
        // Keep localStorage in sync if small enough
        if (result.avatar.length < 500_000) {
          try {
            localStorage.setItem(STORAGE_PREFIX + key, result.avatar);
          } catch {}
        }
        return result.avatar;
      }
    }
  } catch {
    // Fall back to localStorage
  }

  return getStoredAvatarSync(userId);
}

/**
 * Saves avatar in both IndexedDB (supporting full 5MB data URIs) and localStorage.
 */
export async function saveStoredAvatar(
  avatarData: string,
  userId?: string | null
): Promise<void> {
  if (typeof window === "undefined") return;
  if (!isSafeAvatarImageSource(avatarData)) {
    throw new Error("Unsupported or unsafe avatar image format.");
  }

  const key = resolveKey(userId);

  // 1. Save in IndexedDB
  try {
    const db = await openDB();
    if (db) {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({ userId: key, avatar: avatarData, updatedAt: Date.now() });
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  } catch (err) {
    console.warn("Failed to write avatar to IndexedDB, fallback to localStorage:", err);
  }

  // 2. Save in localStorage (if size fits safe storage quota)
  try {
    if (avatarData.length < 2_000_000) {
      localStorage.setItem(STORAGE_PREFIX + key, avatarData);
    }
  } catch {
    // Quota reached, IndexedDB remains source of truth
  }

  // 3. Broadcast update to all components and tabs
  try {
    window.dispatchEvent(
      new CustomEvent(AVATAR_EVENT, { detail: { userId: key, avatar: avatarData } })
    );
  } catch {}
}

/**
 * Removes user avatar from storage.
 */
export async function removeStoredAvatar(userId?: string | null): Promise<void> {
  if (typeof window === "undefined") return;

  const key = resolveKey(userId);

  try {
    const db = await openDB();
    if (db) {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
    }
  } catch {}

  try {
    localStorage.removeItem(STORAGE_PREFIX + key);
  } catch {}

  try {
    window.dispatchEvent(
      new CustomEvent(AVATAR_EVENT, { detail: { userId: key, avatar: null } })
    );
  } catch {}
}

/**
 * Custom React hook to subscribe to avatar changes.
 */
export function subscribeToAvatarUpdates(
  callback: (avatar: string | null) => void,
  userId?: string | null
): () => void {
  if (typeof window === "undefined") return () => {};

  const targetKey = resolveKey(userId);
  const handler = (event: Event) => {
    const customEvent = event as CustomEvent<{ userId: string; avatar: string | null }>;
    if (!customEvent.detail || customEvent.detail.userId === targetKey) {
      callback(customEvent.detail?.avatar || null);
    }
  };

  window.addEventListener(AVATAR_EVENT, handler);
  return () => window.removeEventListener(AVATAR_EVENT, handler);
}

