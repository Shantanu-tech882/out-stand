import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth-helper";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const preference = await prisma.studyPreference.findUnique({
      where: { userId: user.id },
    });

    return NextResponse.json(
      preference || {
        weekdayMinutes: 60,
        weekendMinutes: 120,
        preferredPeriod: "FLEXIBLE",
      }
    );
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

    const { weekdayMinutes, weekendMinutes, preferredPeriod } =
      await request.json();

    const validPeriods = ["MORNING", "AFTERNOON", "EVENING", "NIGHT", "FLEXIBLE"];
    const period = validPeriods.includes(preferredPeriod)
      ? preferredPeriod
      : "FLEXIBLE";

    const updated = await prisma.studyPreference.upsert({
      where: { userId: user.id },
      update: {
        weekdayMinutes: Number(weekdayMinutes) || 60,
        weekendMinutes: Number(weekendMinutes) || 120,
        preferredPeriod: period,
      },
      create: {
        userId: user.id,
        weekdayMinutes: Number(weekdayMinutes) || 60,
        weekendMinutes: Number(weekendMinutes) || 120,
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
