import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  profileStepSchema,
  subjectsStepSchema,
  confidenceStepSchema,
  scheduleStepSchema,
} from "@smartstudy/shared";
import {
  getFirebaseStudyPreferenceForApi,
  isFirebaseSqlConnectScheduleEnabled,
  updateFirebaseStudyPreferenceForApi,
  PreferredStudyPeriod,
} from "@/lib/firebase/schedule-data";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
import { cleanupReplacedSubjectsDependentsInTx } from "@/lib/study/study-task-cleanup";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:read:onboarding`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const [profile, subjects, initialSchedule] = await Promise.all([
      prisma.profile.findUnique({
        where: { userId: user.id },
      }),
      prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.studyPreference.findUnique({
        where: { userId: user.id },
      }),
    ]);

    let schedule = initialSchedule;

    if (isFirebaseSqlConnectScheduleEnabled()) {
      const scheduleContext = await getFirebaseDataConnectContext(request);
      if (scheduleContext) {
        const fbPref = await getFirebaseStudyPreferenceForApi(scheduleContext);
        if (fbPref) {
          schedule = {
            id: fbPref.id ?? "",
            userId: user.id,
            weekdayMinutes: fbPref.weekdayMinutes,
            weekendMinutes: fbPref.weekendMinutes,
            preferredPeriod: fbPref.preferredPeriod,
            createdAt: fbPref.createdAt ? new Date(fbPref.createdAt) : new Date(),
            updatedAt: fbPref.updatedAt ? new Date(fbPref.updatedAt) : new Date(),
          };
        }
      }
    }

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
      onboardingCompleted: profile?.onboardingCompleted ?? false,
      profile: profile
        ? {
            name: profile.name,
            university: profile.university,
            onboardingCompleted: profile.onboardingCompleted,
          }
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

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const { profile, subjects, topics, schedule } = body || {};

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

      // 2. Replace Subjects and Topics (cascade-clean tasks & unlink dependent records first)
      if (Array.isArray(subjects) && subjects.length > 0) {
        const existingSubjects = await tx.subject.findMany({
          where: { userId: user.id },
          select: {
            id: true,
            name: true,
            topics: { select: { id: true } },
          },
        });

        if (existingSubjects.length > 0) {
          await cleanupReplacedSubjectsDependentsInTx(tx, {
            userId: user.id,
            subjects: existingSubjects,
          });

          // Remove existing subjects (cascades to topics via schema onDelete: Cascade)
          await tx.subject.deleteMany({
            where: { userId: user.id },
          });
        }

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

    if (isFirebaseSqlConnectScheduleEnabled() && schedule) {
      const scheduleContext = await getFirebaseDataConnectContext(request);
      if (scheduleContext) {
        const validPeriods = ["MORNING", "AFTERNOON", "EVENING", "NIGHT", "FLEXIBLE"];
        const period = validPeriods.includes(schedule.preferredPeriod)
          ? (schedule.preferredPeriod as PreferredStudyPeriod)
          : PreferredStudyPeriod.FLEXIBLE;

        await updateFirebaseStudyPreferenceForApi(scheduleContext, {
          weekdayMinutes: Number(schedule.weekdayMinutes) || 60,
          weekendMinutes: Number(schedule.weekendMinutes) || 120,
          preferredPeriod: period,
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving onboarding data:", error);
    return NextResponse.json(
      { error: "Failed to save onboarding data." },
      { status: 500 }
    );
  }
}
