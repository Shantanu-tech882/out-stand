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
    console.error("Error fetching tutor session:", error);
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
    console.error("Error deleting tutor session:", error);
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

    const { id } = await params;
    const sessionId = id?.trim();
    if (!sessionId) {
      return NextResponse.json({ error: "Invalid session ID." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const rawTitle =
      body && typeof body === "object"
        ? (body as { title?: unknown }).title
        : undefined;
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
    console.error("Error renaming tutor session:", error);
    return NextResponse.json(
      { error: "Unable to rename chat right now. Please try again." },
      { status: 500 }
    );
  }
}
