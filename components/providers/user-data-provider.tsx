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

export function UserDataProvider({ children }: { children: ReactNode }) {
  const [subscription, setSubscription] = useState<UserEntitlementStatus | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [models, setModels] = useState<AIModelDefinition[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSubscriptionAndModels = useCallback(async () => {
    try {
      const res = await fetch("/api/user/subscription");
      if (res.ok) {
        const data = await res.json();
        if (data.subscription) setSubscription(data.subscription);
        if (Array.isArray(data.models)) setModels(data.models);
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/onboarding");
      if (res.ok) {
        const data = await res.json();
        if (data.profile) {
          setProfile({
            name: data.profile.name,
            university: data.profile.university,
          });
        }
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await fetch("/api/subjects");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setSubjects(data);
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  const hasFetchedRef = useRef(false);

  useEffect(() => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    let isMounted = true;
    Promise.all([
      fetchSubscriptionAndModels(),
      fetchProfile(),
      fetchSubjects(),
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
        refreshSubscription: fetchSubscriptionAndModels,
        refreshSubjects: fetchSubjects,
      }}
    >
      {children}
    </UserDataContext.Provider>
  );
}

export function useUserData() {
  return useContext(UserDataContext);
}
