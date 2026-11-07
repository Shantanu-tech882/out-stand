import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_STUDY_PREFERENCE,
  getFirebaseStudyPreferenceForApi,
  resolveScheduleApiBackend,
  updateFirebaseStudyPreferenceForApi,
  PreferredStudyPeriod,
} from "@/lib/firebase/schedule-data";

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

    const { weekdayMinutes, weekendMinutes, preferredPeriod } =
      await request.json();

    const validPeriods = ["MORNING", "AFTERNOON", "EVENING", "NIGHT", "FLEXIBLE"];
    const period = validPeriods.includes(preferredPeriod)
      ? (preferredPeriod as PreferredStudyPeriod)
      : PreferredStudyPeriod.FLEXIBLE;

    const parsedWeekday = Number(weekdayMinutes) || 60;
    const parsedWeekend = Number(weekendMinutes) || 120;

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
