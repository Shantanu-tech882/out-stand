import type { PriorityLevel } from "@smartstudy/shared";

export interface MobileAuthUser {
  id: string; // Firebase UID (maps directly to Prisma userId String)
  uid: string; // Firebase UID
  email: string | null;
  displayName?: string | null;
}

export interface MobileAuthSession {
  access_token: string; // Firebase ID Token
  user: MobileAuthUser;
}

export interface MobileAuthState {
  user: MobileAuthUser | null;
  session: MobileAuthSession | null;
  isLoading: boolean;
  error: string | null;
}

export interface ApiRequestOptions extends RequestInit {
  requiresAuth?: boolean;
  params?: Record<string, string | number | boolean | undefined>;
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  status: number;
}

export interface SubjectItem {
  id: string;
  name: string;
  examDate: string;
  color?: string;
  topicsCount?: number;
  topics?: Array<{
    id: string;
    name: string;
    confidence: number;
    status: string;
    reviewStage?: number;
    nextReviewAt?: string | null;
  }>;
}

export type { PriorityLevel };
