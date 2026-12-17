import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { listUserTutorSessions } from "@/lib/ai/tutor-sessions";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:read:tutor_sessions`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const sessions = await listUserTutorSessions(prisma, user.id, 30);
    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("Error listing tutor sessions:", error);
    return NextResponse.json(
      { error: "Failed to load tutor chat history." },
      { status: 500 }
    );
  }
}
