import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  sanitizeFeedbackPagePath,
  validateFeedbackCategory,
  validateFeedbackMessage,
} from "@/lib/ratings/validation";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { logRouteError } from "@/lib/logging/safe-error";
import { parseJsonObject } from "@/lib/validations/api-requests";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:user_feedback`,
      RATE_LIMIT_POLICIES.USER_FEEDBACK
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const json = await parseJsonObject(request);
    if (!json.ok) {
      return json.response;
    }

    const categoryResult = validateFeedbackCategory(json.data.category);
    if (!categoryResult.ok) {
      return NextResponse.json({ error: categoryResult.error }, { status: 400 });
    }

    const messageResult = validateFeedbackMessage(json.data.message);
    if (!messageResult.ok) {
      return NextResponse.json({ error: messageResult.error }, { status: 400 });
    }

    const pagePath = sanitizeFeedbackPagePath(json.data.pagePath);

    // Written feedback is strictly private — never exposed on any public endpoint.
    const created = await prisma.userFeedback.create({
      data: {
        userId: user.id,
        category: categoryResult.value,
        message: messageResult.value,
        pagePath,
      },
      select: {
        id: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        id: created.id,
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    logRouteError("POST /api/feedback", error);
    return NextResponse.json(
      { error: "Unable to send feedback right now. Please try again." },
      { status: 500 }
    );
  }
}
