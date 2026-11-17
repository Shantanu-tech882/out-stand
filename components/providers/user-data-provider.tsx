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
export type SubscriptionTier = "FREE" | "PRO" | "ULTRA";

export interface UserEntitlementStatus {
  tier: SubscriptionTier;
  monthlyCredits: number;
  extraCredits: number;
  creditsUsed: number;
  creditsRemaining: number;
  renewsAt: string | Date;
  isAdmin?: boolean;
}

export interface AIModelDefinition {
  id: string;
  provider: "NVIDIA_NIM" | "ANTHROPIC" | "GEMINI";
  displayName: string;
  description: string;
  capability: "FAST" | "ADVANCED" | "REASONING" | "PREMIUM";
  creditCost: number;
  available: boolean;
  requiredTier: SubscriptionTier;
  isAuthorized?: boolean;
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

async function fetchDeduplicated<T>(url: string, force = false): Promise<T | null> {
  const now = Date.now();
  if (!force) {
    const cached = dataCache.get(url);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      return cached.data as T;
    }
  }

  const existing = inFlightRequests.get(url);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Fetch ${url} failed with status ${res.status}`);
      const json = await res.json();
      dataCache.set(url, { data: json, timestamp: Date.now() });
      return json as T;
    })
    .catch((err) => {
      // Non-fatal fallback
      return null;
    })
    .finally(() => {
      inFlightRequests.delete(url);
    });

  inFlightRequests.set(url, promise);
  return promise as Promise<T>;
}

export function UserDataProvider({ children }: { children: ReactNode }) {
  const [subscription, setSubscription] = useState<UserEntitlementStatus | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [models, setModels] = useState<AIModelDefinition[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSubscriptionAndModels = useCallback(async (force = false) => {
    const data = await fetchDeduplicated<{
      subscription?: UserEntitlementStatus;
      models?: AIModelDefinition[];
    }>("/api/user/subscription", force);

    if (data?.subscription) setSubscription(data.subscription);
    if (Array.isArray(data?.models)) setModels(data.models);
  }, []);

  const fetchProfile = useCallback(async (force = false) => {
    const data = await fetchDeduplicated<{
      profile?: { name?: string | null; university?: string | null };
    }>("/api/onboarding", force);

    if (data?.profile) {
      setProfile({
        name: data.profile.name,
        university: data.profile.university,
      });
    }
  }, []);

  const fetchSubjects = useCallback(async (force = false) => {
    const data = await fetchDeduplicated<any[]>("/api/subjects", force);
    if (Array.isArray(data)) setSubjects(data);
  }, []);

  const hasFetchedRef = useRef(false);

  useEffect(() => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    let isMounted = true;
    Promise.all([
      fetchSubscriptionAndModels(false),
      fetchProfile(false),
      fetchSubjects(false),
    ]).finally(() => {
      if (isMounted) setIsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [fetchSubscriptionAndModels, fetchProfile, fetchSubjects]);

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
