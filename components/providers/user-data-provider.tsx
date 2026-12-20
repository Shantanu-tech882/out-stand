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

export interface InitialUserData {
  userId?: string;
  subscription?: UserEntitlementStatus | null;
  profile?: UserProfile | null;
  subjects?: any[];
  models?: AIModelDefinition[];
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

export function UserDataProvider({
  children,
  initialData,
}: {
  children: ReactNode;
  initialData?: InitialUserData;
}) {
  const hasInitialSubscription = Boolean(initialData?.subscription);
  const hasInitialModels = Array.isArray(initialData?.models);
  const hasInitialProfile = Boolean(initialData?.profile);
  const hasInitialSubjects = Array.isArray(initialData?.subjects);
  const initialUserKey = initialData?.userId || "__default__";

  const [subscription, setSubscription] = useState<UserEntitlementStatus | null>(
    initialData?.subscription ?? null
  );
  const [profile, setProfile] = useState<UserProfile | null>(
    initialData?.profile ?? null
  );
  const [subjects, setSubjects] = useState<any[]>(
    initialData?.subjects ?? []
  );
  const [models, setModels] = useState<AIModelDefinition[]>(
    initialData?.models ?? []
  );
  const [isLoading, setIsLoading] = useState(
    !(hasInitialSubscription && hasInitialModels)
  );
  const [userKey, setUserKey] = useState<string>(initialUserKey);
  const activeUserKeyRef = useRef<string>(initialUserKey);
  const hydratedKeysRef = useRef<{
    userKey: string;
    subscriptionAndModels: boolean;
    profile: boolean;
    subjects: boolean;
  }>({
    userKey: initialUserKey,
    subscriptionAndModels: hasInitialSubscription && hasInitialModels,
    profile: hasInitialProfile,
    subjects: hasInitialSubjects,
  });

  // Keep client-side cache primed with server-hydrated data for immediate reuse
  useEffect(() => {
    if (!initialData?.userId) return;
    const now = Date.now();
    if (initialData.subscription && Array.isArray(initialData.models)) {
      dataCache.set(
        getScopedCacheKey(initialData.userId, "/api/user/subscription"),
        {
          data: {
            subscription: initialData.subscription,
            models: initialData.models,
          },
          timestamp: now,
        }
      );
    }
    if (initialData.profile) {
      dataCache.set(
        getScopedCacheKey(initialData.userId, "/api/onboarding"),
        {
          data: { profile: initialData.profile },
          timestamp: now,
        }
      );
    }
    if (Array.isArray(initialData.subjects)) {
      dataCache.set(
        getScopedCacheKey(initialData.userId, "/api/subjects"),
        {
          data: initialData.subjects,
          timestamp: now,
        }
      );
    }
  }, [initialData]);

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
        const resolveKey = (uid?: string | null) =>
          uid || initialData?.userId || "__anonymous__";
        const initialKey = resolveKey(auth.currentUser?.uid);
        if (initialKey !== activeUserKeyRef.current) {
          activeUserKeyRef.current = initialKey;
          setUserKey(initialKey);
        }

        unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
          // Avoid wiping server-hydrated state before Firebase client finishes session restore
          if (!fbUser && initialData?.userId) return;
          const nextKey = fbUser?.uid || "__anonymous__";
          if (nextKey !== activeUserKeyRef.current) {
            dataCache.clear();
            inFlightRequests.clear();
            activeUserKeyRef.current = nextKey;
            hydratedKeysRef.current = {
              userKey: nextKey,
              subscriptionAndModels: false,
              profile: false,
              subjects: false,
            };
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
  }, [initialData?.userId]);

  useEffect(() => {
    const hydrated =
      hydratedKeysRef.current.userKey === userKey
        ? hydratedKeysRef.current
        : {
            userKey,
            subscriptionAndModels: false,
            profile: false,
            subjects: false,
          };

    const tasks: Array<Promise<void>> = [];
    if (!hydrated.subscriptionAndModels) {
      tasks.push(fetchSubscriptionAndModels(false, userKey));
    }
    if (!hydrated.profile) {
      tasks.push(fetchProfile(false, userKey));
    }
    if (!hydrated.subjects) {
      tasks.push(fetchSubjects(false, userKey));
    }

    if (tasks.length === 0) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    Promise.all(tasks).finally(() => {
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
