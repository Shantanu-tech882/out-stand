"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import type { AIModelDefinition, SubscriptionTier } from "@smartstudy/shared";

export type { AIModelDefinition, SubscriptionTier };

export interface UserEntitlementStatus {
  tier: SubscriptionTier;
  monthlyCredits: number;
  extraCredits: number;
  creditsUsed: number;
  creditsRemaining: number;
  renewsAt: string | Date;
  isAdmin?: boolean;
}

interface UserProfile {
  name?: string | null;
  university?: string | null;
  email?: string | null;
}

interface UserDataContextType {
  subscription: UserEntitlementStatus | null;
  profile: UserProfile | null;
  subjects: any[];
  models: AIModelDefinition[];
  isLoading: boolean;
  refreshSubscription: () => Promise<void>;
  refreshSubjects: () => Promise<void>;
}

const UserDataContext = createContext<UserDataContextType>({
  subscription: null,
  profile: null,
  subjects: [],
  models: [],
  isLoading: true,
  refreshSubscription: async () => {},
  refreshSubjects: async () => {},
});

const inFlightRequests = new Map<string, Promise<any>>();
const dataCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL_MS = 30_000;
const USER_DATA_CACHE_CLEARED_EVENT = "smartstudy-user-data-cache-cleared";

function getScopedCacheKey(userKey: string, url: string): string {
  return `${userKey || "__default__"}:${url}`;
}

/**
 * Clears all cached client user data and notifies mounted providers.
 * Must be invoked on sign-out to prevent cross-account cache leakage.
 */
export function clearUserDataCache(): void {
  dataCache.clear();
  inFlightRequests.clear();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(USER_DATA_CACHE_CLEARED_EVENT));
  }
}

async function fetchDeduplicated<T>(
  userKey: string,
  url: string,
  force = false
): Promise<T | null> {
  const now = Date.now();
  const cacheKey = getScopedCacheKey(userKey, url);
  if (!force) {
    const cached = dataCache.get(cacheKey);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      return cached.data as T;
    }
  }

  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Fetch ${url} failed with status ${res.status}`);
      const json = await res.json();
      dataCache.set(cacheKey, { data: json, timestamp: Date.now() });
      return json as T;
    })
    .catch(() => {
      // Non-fatal fallback
      return null;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, promise);
  return promise as Promise<T>;
}

export function UserDataProvider({ children }: { children: ReactNode }) {
  const [subscription, setSubscription] = useState<UserEntitlementStatus | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [models, setModels] = useState<AIModelDefinition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userKey, setUserKey] = useState<string>("__default__");
  const activeUserKeyRef = useRef<string>("__default__");

  const fetchSubscriptionAndModels = useCallback(
    async (force = false, targetKey = activeUserKeyRef.current) => {
      const data = await fetchDeduplicated<{
        subscription?: UserEntitlementStatus;
        models?: AIModelDefinition[];
      }>(targetKey, "/api/user/subscription", force);

      if (activeUserKeyRef.current !== targetKey) return;
      if (data?.subscription) setSubscription(data.subscription);
      if (Array.isArray(data?.models)) setModels(data.models);
    },
    []
  );

  const fetchProfile = useCallback(
    async (force = false, targetKey = activeUserKeyRef.current) => {
      const data = await fetchDeduplicated<{
        profile?: { name?: string | null; university?: string | null };
      }>(targetKey, "/api/onboarding", force);

      if (activeUserKeyRef.current !== targetKey) return;
      if (data?.profile) {
        setProfile({
          name: data.profile.name,
          university: data.profile.university,
        });
      }
    },
    []
  );

  const fetchSubjects = useCallback(
    async (force = false, targetKey = activeUserKeyRef.current) => {
      const data = await fetchDeduplicated<any[]>(targetKey, "/api/subjects", force);
      if (activeUserKeyRef.current !== targetKey) return;
      if (Array.isArray(data)) setSubjects(data);
    },
    []
  );

  useEffect(() => {
    const handleCacheCleared = () => {
      setSubscription(null);
      setProfile(null);
      setSubjects([]);
      setModels([]);
    };

    window.addEventListener(USER_DATA_CACHE_CLEARED_EVENT, handleCacheCleared);

    let unsubscribeAuth: (() => void) | undefined;
    if (isFirebaseClientConfigured()) {
      try {
        const auth = getFirebaseAuth();
        const resolveKey = (uid?: string | null) => uid || "__anonymous__";
        const initialKey = resolveKey(auth.currentUser?.uid);
        activeUserKeyRef.current = initialKey;
        setUserKey(initialKey);

        unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
          const nextKey = resolveKey(fbUser?.uid);
          if (nextKey !== activeUserKeyRef.current) {
            dataCache.clear();
            inFlightRequests.clear();
            activeUserKeyRef.current = nextKey;
            setUserKey(nextKey);
            handleCacheCleared();
          }
        });
      } catch {
        // Ignore client auth bootstrap failure and keep default key
      }
    }

    return () => {
      window.removeEventListener(USER_DATA_CACHE_CLEARED_EVENT, handleCacheCleared);
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    Promise.all([
      fetchSubscriptionAndModels(false, userKey),
      fetchProfile(false, userKey),
      fetchSubjects(false, userKey),
    ]).finally(() => {
      if (isMounted) setIsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [fetchSubscriptionAndModels, fetchProfile, fetchSubjects, userKey]);

  return (
    <UserDataContext.Provider
      value={{
        subscription,
        profile,
        subjects,
        models,
        isLoading,
        refreshSubscription: () => fetchSubscriptionAndModels(true),
        refreshSubjects: () => fetchSubjects(true),
      }}
    >
      {children}
    </UserDataContext.Provider>
  );
}

export function useUserData() {
  return useContext(UserDataContext);
}
