import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getUserSubscription } from "@/lib/ai/subscription-engine";

/**
 * Per-request memoized Subject + Topic loader shared across AppRouteLayout,
 * tab Server Components, and metrics/analytics/recommendation services.
 * Scoped strictly to a single RSC render tree via React.cache().
 */
export const getRequestSubjectsWithTopics = cache(async (userId: string) => {
  return prisma.subject.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      examDate: true,
      topics: {
        select: {
          id: true,
          subjectId: true,
          name: true,
          confidence: true,
          status: true,
          reviewStage: true,
          nextReviewAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { examDate: "asc" },
  });
});

export type RequestSubjectWithTopics = Awaited<
  ReturnType<typeof getRequestSubjectsWithTopics>
>[number];

/**
 * Per-request memoized subscription lookup shared across AppRouteLayout
 * and child pages (e.g. /dashboard, /tutor).
 */
export const getRequestUserSubscription = cache(
  async (
    userId: string,
    email: string | null,
    isEmailVerified: boolean
  ) => {
    return getUserSubscription(userId, email, { isEmailVerified });
  }
);
