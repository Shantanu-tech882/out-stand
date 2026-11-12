import type { PriorityLevel } from "@smartstudy/shared";

export interface MobileAuthUser {
  id: string; // Firebase UID (maps directly to Prisma userId String)
  uid: string; // Firebase UID
  email: string | null;
  displayName?: string | null;
  emailVerified?: boolean;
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

/**
 * Topic status mapping:
 * - PENDING   → In Progress
 * - WEAK      → Needs Review
 * - COMPLETED → Completed
 *
 * (Underlying Prisma and Firebase database enums remain unchanged).
 */
export interface TopicItem {
  id: string;
  subjectId?: string;
  name: string;
  confidence: number;
  /**
   * Topic status:
   * - PENDING   → In Progress
   * - WEAK      → Needs Review
   * - COMPLETED → Completed
   */
  status: "PENDING" | "WEAK" | "COMPLETED" | string;
  reviewStage?: number;
  lastReviewedAt?: string | null;
  nextReviewAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubjectItem {
  id: string;
  userId?: string;
  name: string;
  examDate: string;
  color?: string;
  topicsCount?: number;
  topics?: TopicItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface FlashcardItem {
  id: string;
  deckId: string;
  topicId?: string | null;
  front: string;
  back: string;
  reviewStage: number;
  lastReviewedAt?: string | null;
  nextReviewAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FlashcardDeckItem {
  id: string;
  userId: string;
  subjectId?: string | null;
  topicId?: string | null;
  title: string;
  createdAt: string;
  cards: FlashcardItem[];
}

export interface CreateDeckInput {
  title: string;
  subjectId?: string | null;
  topicId?: string | null;
}

export interface GenerateDeckInput {
  title?: string;
  subjectId?: string | null;
  topicId?: string | null;
  noteId?: string | null;
  count?: number;
  modelId?: string;
  deckId?: string;
}

export interface AddCardInput {
  deckId: string;
  front: string;
  back: string;
  topicId?: string | null;
}

export interface EditCardInput {
  front?: string;
  back?: string;
  topicId?: string | null;
}

export interface CardMutationResponse {
  success: boolean;
  card?: FlashcardItem;
}

export interface ReviewCardInput {
  cardId: string;
  rating: 1 | 2 | 3 | 4;
}

export interface ReviewCardResponse {
  success: boolean;
  card: FlashcardItem;
}

export interface AIModelItem {
  id: string;
  provider: string;
  displayName: string;
  description: string;
  capability: string;
  creditCost: number;
  available: boolean;
  requiredTier: string;
  isAuthorized: boolean;
}

export interface BillingUsageResponse {
  subscription: {
    creditsRemaining: number;
    creditsAllocated: number;
    tier: string;
    renewsAt?: string | null;
    pendingCredits?: number;
  };
}

export type { PriorityLevel };
