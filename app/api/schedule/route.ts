import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_STUDY_PREFERENCE,
  getFirebaseStudyPreferenceForApi,
  resolveScheduleApiBackend,
  updateFirebaseStudyPreferenceForApi,
  PreferredStudyPeriod,
} from "@/lib/firebase/schedule-data";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";

export async function GET(request: Request) {
  try {
    const backend = await resolveScheduleApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (backend.kind === "firebase") {
      const preference = await getFirebaseStudyPreferenceForApi(backend.context);
      return NextResponse.json(preference || DEFAULT_STUDY_PREFERENCE);
    }

    const preference = await prisma.studyPreference.findUnique({
      where: { userId: backend.userId },
    });

    return NextResponse.json(preference || DEFAULT_STUDY_PREFERENCE);
  } catch (error) {
    console.error("Error fetching schedule preferences:", error);
    return NextResponse.json(
      { error: "Failed to fetch preferences" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const backend = await resolveScheduleApiBackend(request);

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

    const { weekdayMinutes, weekendMinutes, preferredPeriod } = parsedBody.data;

    const validPeriods = ["MORNING", "AFTERNOON", "EVENING", "NIGHT", "FLEXIBLE"];
    const period =
      typeof preferredPeriod === "string" && validPeriods.includes(preferredPeriod)
        ? (preferredPeriod as PreferredStudyPeriod)
        : PreferredStudyPeriod.FLEXIBLE;

    const parseMinutes = (raw: unknown, fallback: number): number | null => {
      if (raw === undefined || raw === null) return fallback;
      if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0 || raw > 720) {
        return null;
      }
      return Math.round(raw);
    };

    const parsedWeekday = parseMinutes(weekdayMinutes, 60);
    const parsedWeekend = parseMinutes(weekendMinutes, 120);
    if (parsedWeekday === null || parsedWeekend === null) {
      return NextResponse.json(
        { error: "Study minutes must be between 0 and 720." },
        { status: 400 }
      );
    }

    if (backend.kind === "firebase") {
      const updated = await updateFirebaseStudyPreferenceForApi(backend.context, {
        weekdayMinutes: parsedWeekday,
        weekendMinutes: parsedWeekend,
        preferredPeriod: period,
      });

      return NextResponse.json(updated);
    }

    const updated = await prisma.studyPreference.upsert({
      where: { userId: backend.userId },
      update: {
        weekdayMinutes: parsedWeekday,
        weekendMinutes: parsedWeekend,
        preferredPeriod: period,
      },
      create: {
        userId: backend.userId,
        weekdayMinutes: parsedWeekday,
        weekendMinutes: parsedWeekend,
        preferredPeriod: period,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating schedule preferences:", error);
    return NextResponse.json(
      { error: "Failed to update preferences" },
      { status: 500 }
    );
  }
}
