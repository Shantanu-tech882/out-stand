import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import {
  parseJsonObject,
  parseValidDateInput,
} from "@/lib/validations/api-requests";
import { logRouteError } from "@/lib/logging/safe-error";

const MAX_SUBJECT_NAME_CHARS = 200;

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const subjects = await prisma.subject.findMany({
      where: { userId: user.id },
      include: { topics: true },
      orderBy: { examDate: "asc" },
    });

    return NextResponse.json(subjects);
  } catch (error) {
    logRouteError("GET /api/subjects", error);
    return NextResponse.json(
      { error: "Failed to fetch subjects" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { name, examDate } = parsedBody.data;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Subject name is required" },
        { status: 400 }
      );
    }
    const trimmedName = name.trim();
    if (trimmedName.length > MAX_SUBJECT_NAME_CHARS) {
      return NextResponse.json(
        { error: `Subject name must be at most ${MAX_SUBJECT_NAME_CHARS} characters` },
        { status: 400 }
      );
    }

    const parsedExamDate = parseValidDateInput(examDate);
    if (!parsedExamDate) {
      return NextResponse.json(
        { error: "Valid exam date is required" },
        { status: 400 }
      );
    }

    const subject = await prisma.subject.create({
      data: {
        userId: user.id,
        name: trimmedName,
        examDate: parsedExamDate,
      },
      include: { topics: true },
    });

    return NextResponse.json(subject);
  } catch (error) {
    logRouteError("POST /api/subjects", error);
    return NextResponse.json(
      { error: "Failed to create subject" },
      { status: 500 }
    );
  }
}