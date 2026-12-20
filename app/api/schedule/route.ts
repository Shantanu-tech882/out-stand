import { NextResponse } from "next/server";
import { PreferredStudyPeriod } from "@prisma/client";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";

const DEFAULT_STUDY_PREFERENCE = {
  weekdayMinutes: 60,
  weekendMinutes: 120,
  preferredPeriod: PreferredStudyPeriod.FLEXIBLE,
};

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const preference = await prisma.studyPreference.findUnique({
      where: { userId: user.id },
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

    const updated = await prisma.studyPreference.upsert({
      where: { userId: user.id },
      update: {
        weekdayMinutes: parsedWeekday,
        weekendMinutes: parsedWeekend,
        preferredPeriod: period,
      },
      create: {
        userId: user.id,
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
