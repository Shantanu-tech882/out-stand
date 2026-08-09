import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import {
  profileStepSchema,
  subjectsStepSchema,
  confidenceStepSchema,
  scheduleStepSchema,
} from "@/lib/validations/onboarding";

export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    const subjects = await prisma.subject.findMany({
      where: { userId: user.id },
      include: { topics: true },
      orderBy: { createdAt: "asc" },
    });

    const schedule = await prisma.studyPreference.findUnique({
      where: { userId: user.id },
    });

    const formattedSubjects = subjects.map((s) => ({
      name: s.name,
      examDate: s.examDate ? new Date(s.examDate).toISOString().split("T")[0] : "",
    }));

    const formattedTopics = subjects.reduce<
      Record<string, Array<{ name: string; confidence: number }>>
    >((acc, s) => {
      acc[s.name] = s.topics.map((t) => ({
        name: t.name,
        confidence: t.confidence,
      }));
      return acc;
    }, {});

    return NextResponse.json({
      profile: profile
        ? { name: profile.name, university: profile.university }
        : null,
      subjects: formattedSubjects,
      topics: formattedTopics,
      schedule: schedule
        ? {
            weekdayMinutes: schedule.weekdayMinutes,
            weekendMinutes: schedule.weekendMinutes,
            preferredPeriod: schedule.preferredPeriod,
          }
        : null,
    });
  } catch (error) {
    console.error("Error fetching onboarding data:", error);
    return NextResponse.json(
      { error: "Failed to fetch onboarding data." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { profile, subjects, topics, schedule } = body;

    // Validate payloads against the shared onboarding schemas
    const profileResult = profileStepSchema.safeParse(profile);
    if (!profileResult.success) {
      return NextResponse.json(
        { error: "Invalid profile data.", details: profileResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    if (Array.isArray(subjects) && subjects.length > 0) {
      const subjectsResult = subjectsStepSchema.safeParse({ subjects });
      if (!subjectsResult.success) {
        return NextResponse.json(
          { error: "Invalid subjects data.", details: subjectsResult.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
    }

    if (
      topics &&
      typeof topics === "object" &&
      !Array.isArray(topics) &&
      Object.keys(topics).length > 0
    ) {
      // topics is a Record<subjectName, TopicDraft[]>; validate each entry
      const subjectTopicsArray = Object.entries(topics).map(
        ([subjectName, topicList]) => ({ subjectName, topics: topicList })
      );
      const topicsResult = confidenceStepSchema.safeParse({
        subjectTopics: subjectTopicsArray,
      });
      if (!topicsResult.success) {
        return NextResponse.json(
          { error: "Invalid topics data.", details: topicsResult.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
    }

    if (schedule) {
      const scheduleResult = scheduleStepSchema.safeParse(schedule);
      if (!scheduleResult.success) {
        return NextResponse.json(
          { error: "Invalid schedule data.", details: scheduleResult.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
    }

    // Use a transaction to ensure atomicity of the entire onboarding save
    await prisma.$transaction(async (tx) => {
      // 1. Upsert Profile
      await tx.profile.upsert({
        where: { userId: user.id },
        update: {
          name: profile.name,
          university: profile.university,
          onboardingCompleted: true,
        },
        create: {
          userId: user.id,
          name: profile.name,
          university: profile.university,
          onboardingCompleted: true,
        },
      });

      // 2. Replace Subjects and Topics (delete old ones first to prevent duplicates)
      if (Array.isArray(subjects) && subjects.length > 0) {
        // Remove existing subjects (cascades to topics via schema onDelete: Cascade)
        await tx.subject.deleteMany({
          where: { userId: user.id },
        });

        for (const subj of subjects) {
          const createdSubject = await tx.subject.create({
            data: {
              userId: user.id,
              name: subj.name,
              examDate: new Date(subj.examDate),
            },
          });

          // Find topics associated with this subject name
          const subjTopics = topics?.[subj.name];
          if (Array.isArray(subjTopics) && subjTopics.length > 0) {
            await tx.topic.createMany({
              data: subjTopics.map((t: { name: string; confidence: number }) => ({
                subjectId: createdSubject.id,
                name: t.name,
                confidence: t.confidence || 3,
                status: (t.confidence || 3) <= 2 ? "WEAK" : "PENDING",
              })),
            });
          }
        }
      }

      // 3. Upsert Study Preferences
      if (schedule) {
        await tx.studyPreference.upsert({
          where: { userId: user.id },
          update: {
            weekdayMinutes: schedule.weekdayMinutes || 60,
            weekendMinutes: schedule.weekendMinutes || 120,
            preferredPeriod: schedule.preferredPeriod || "FLEXIBLE",
          },
          create: {
            userId: user.id,
            weekdayMinutes: schedule.weekdayMinutes || 60,
            weekendMinutes: schedule.weekendMinutes || 120,
            preferredPeriod: schedule.preferredPeriod || "FLEXIBLE",
          },
        });
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving onboarding data:", error);
    return NextResponse.json(
      { error: "Failed to save onboarding data." },
      { status: 500 }
    );
  }
}
