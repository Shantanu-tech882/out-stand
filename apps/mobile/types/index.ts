import type { User, Session } from "@supabase/supabase-js";
import type { PriorityLevel } from "@smartstudy/shared";

export interface MobileAuthState {
  user: User | null;
  session: Session | null;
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
