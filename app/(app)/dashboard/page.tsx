import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StudyTaskCard } from "@/components/study/study-task-card";
import {
  MOCK_STUDY_TASKS,
  MOCK_EXAM_READINESS,
  MOCK_STUDY_INSIGHT,
} from "@/lib/mock-data";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let profileName = user.email?.split("@")[0] || "Student";
  let daysUntilExam = 18;
  let onboardingCompleted = true;

  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    if (profile) {
      profileName = profile.name;
      onboardingCompleted = profile.onboardingCompleted;
    }

    const earliestSubject = await prisma.subject.findFirst({
      where: { userId: user.id },
      orderBy: { examDate: "asc" },
    });

    if (earliestSubject) {
      const diffTime =
        new Date(earliestSubject.examDate).getTime() - new Date().getTime();
      daysUntilExam = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    }
  } catch (error) {
    console.error("Database query error on Dashboard:", error);
  }

  if (!onboardingCompleted) {
    redirect("/onboarding");
  }

  return (
    <>
      {/* Hero Section */}
      <section className="mb-xl">
        <h2 className="text-[32px] md:text-display font-bold text-foreground mb-2 tracking-tight">
          Good morning, {profileName}.
        </h2>
        <div className="flex items-center gap-2 text-muted-foreground">
          <span
            className="material-symbols-outlined text-primary"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            event
          </span>
          <p className="text-body-lg">
            You have an exam in{" "}
            <span className="text-foreground font-semibold">
              {daysUntilExam} days
            </span>
            . Keep it up!
          </p>
        </div>
      </section>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Study Plan — spans 2 cols */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h3 className="text-headline-md text-foreground">
              Today&apos;s Study Plan
            </h3>
            <button className="text-primary text-label-md hover:underline">
              View All
            </button>
          </div>
          <Card className="overflow-hidden">
            {MOCK_STUDY_TASKS.map((task, index) => (
              <StudyTaskCard
                key={task.id}
                task={task}
                isLast={index === MOCK_STUDY_TASKS.length - 1}
              />
            ))}
          </Card>
        </div>

        {/* Right Panel */}
        <div className="flex flex-col gap-6">
          {/* Study Insights Card */}
          <Card className="p-6 relative overflow-hidden">
            <div className="absolute -right-12 -top-12 w-32 h-32 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
            <div className="flex items-center gap-3 mb-4">
              <span className="material-symbols-outlined text-primary text-headline-lg">
                auto_awesome
              </span>
              <h3 className="text-[18px] font-semibold text-foreground">
                Study Insights
              </h3>
            </div>
            <p className="text-body-sm text-muted-foreground mb-4">
              Based on your recent performance, dedicating 15 extra minutes to{" "}
              <strong className="text-foreground font-medium">
                {MOCK_STUDY_INSIGHT.highlightSubject}
              </strong>{" "}
              could improve your projected exam score.
            </p>
            <Button variant="secondary" className="w-full">
              Adjust Schedule
            </Button>
          </Card>

          {/* Exam Readiness Card */}
          <Card className="h-48 relative overflow-hidden flex items-center justify-center">
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage:
                  "radial-gradient(var(--primary) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />
            <div className="text-center z-10 p-4">
              <div className="text-[36px] font-bold text-primary mb-1">
                {MOCK_EXAM_READINESS}%
              </div>
              <div className="text-label-sm text-muted-foreground uppercase tracking-widest">
                Exam Readiness
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
