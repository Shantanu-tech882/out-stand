import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  TutorSessionValidationError,
  deleteUserTutorSession,
  getUserTutorSessionWithMessages,
  renameUserTutorSession,
  sanitizeTutorSessionTitle,
} from "@/lib/ai/tutor-sessions";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";
import { logRouteError } from "@/lib/logging/safe-error";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const sessionId = id?.trim();
    if (!sessionId) {
      return NextResponse.json({ error: "Invalid session ID." }, { status: 400 });
    }

    const session = await getUserTutorSessionWithMessages(
      prisma,
      sessionId,
      user.id
    );
    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    return NextResponse.json({ session });
  } catch (error) {
    logRouteError("GET /api/ai/tutor/sessions/[id]", error);
    return NextResponse.json(
      { error: "Failed to load tutor session." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const { id } = await params;
    const sessionId = id?.trim();
    if (!sessionId) {
      return NextResponse.json({ error: "Invalid session ID." }, { status: 400 });
    }

    const deleted = await deleteUserTutorSession(prisma, sessionId, user.id);
    if (!deleted) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logRouteError("DELETE /api/ai/tutor/sessions/[id]", error);
    return NextResponse.json(
      { error: "Failed to delete tutor session." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const { id } = await params;
    const sessionId = id?.trim();
    if (!sessionId) {
      return NextResponse.json({ error: "Invalid session ID." }, { status: 400 });
    }

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const rawTitle = parsedBody.data.title;
    const validated = sanitizeTutorSessionTitle(rawTitle);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const session = await renameUserTutorSession(
      user.id,
      sessionId,
      validated.title
    );
    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    return NextResponse.json({ session });
  } catch (error) {
    if (error instanceof TutorSessionValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    logRouteError("PATCH /api/ai/tutor/sessions/[id]", error);
    return NextResponse.json(
      { error: "Unable to rename chat right now. Please try again." },
      { status: 500 }
    );
  }
}
