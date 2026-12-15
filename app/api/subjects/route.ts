import { NextResponse } from "next/server";
import {
  createFirebaseSubjectForApi,
  getFirebaseSubjectsForApi,
  resolveSubjectApiBackend,
} from "@/lib/firebase/subject-data";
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

export async function GET(request: Request) {
  try {
    const backend = await resolveSubjectApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (backend.kind === "firebase") {
      return NextResponse.json(await getFirebaseSubjectsForApi(backend.context));
    }

    const subjects = await prisma.subject.findMany({
      where: { userId: backend.userId },
      include: { topics: true },
      orderBy: { examDate: "asc" },
    });

    return NextResponse.json(subjects);
  } catch (error) {
    console.error("Error fetching subjects:", error);
    return NextResponse.json(
      { error: "Failed to fetch subjects" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const backend = await resolveSubjectApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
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

    const parsedExamDate = parseValidDateInput(examDate);
    if (!parsedExamDate) {
      return NextResponse.json(
        { error: "Valid exam date is required" },
        { status: 400 }
      );
    }

    const subject = backend.kind === "firebase"
      ? await createFirebaseSubjectForApi(
          backend.context,
          name.trim(),
          parsedExamDate
        )
      : await prisma.subject.create({
          data: {
            userId: backend.userId,
            name: name.trim(),
            examDate: parsedExamDate,
          },
          include: { topics: true },
        });

    return NextResponse.json(subject);
  } catch (error) {
    console.error("Error creating subject:", error);
    return NextResponse.json(
      { error: "Failed to create subject" },
      { status: 500 }
    );
  }
}