import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function SubjectsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let subjects: Array<{
    id: string;
    name: string;
    examDate: Date;
    topics: Array<{ status: string; confidence: number }>;
  }> = [];

  try {
    subjects = await prisma.subject.findMany({
      where: { userId: user.id },
      include: { topics: true },
      orderBy: { examDate: "asc" },
    });
  } catch (error) {
    console.error("Database query error on Subjects page:", error);
  }

  return (
    <>
      <PageHeader
        title="My Subjects"
        description="Manage your curriculum and track progress."
      >
        <Link href="/onboarding">
          <Button rounded="full" className="hidden md:flex">
            <span className="material-symbols-outlined text-[18px]">add</span>
            Add / Edit Curriculum
          </Button>
        </Link>
      </PageHeader>

      {subjects.length === 0 ? (
        <Card className="p-12 text-center space-y-4 max-w-lg mx-auto">
          <span className="material-symbols-outlined text-muted-foreground text-5xl">
            book
          </span>
          <h3 className="text-headline-md font-semibold text-foreground">
            No subjects added yet
          </h3>
          <p className="text-body-sm text-muted-foreground">
            Add your subjects and syllabus topics to generate your study plan.
          </p>
          <Link href="/onboarding">
            <Button className="mt-2">Add Subjects</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter">
          {subjects.map((subject) => {
            const diffTime =
              new Date(subject.examDate).getTime() - new Date().getTime();
            const daysUntil = Math.max(
              0,
              Math.ceil(diffTime / (1000 * 60 * 60 * 24))
            );

            const totalTopics = subject.topics.length;
            const weakTopics = subject.topics.filter(
              (t) => t.status === "WEAK" || t.confidence <= 2
            ).length;

            return (
              <Link key={subject.id} href={`/subjects/${subject.id}`}>
                <Card className="p-lg flex flex-col transition-all duration-300 hover:bg-accent hover:border-primary cursor-pointer group relative overflow-hidden h-full">
                  <div className="flex justify-between items-start mb-6 z-10">
                    <div className="p-3 bg-accent border border-border rounded-lg">
                      <span className="material-symbols-outlined text-foreground">
                        book
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-muted-foreground group-hover:text-primary transition-colors">
                      arrow_forward
                    </span>
                  </div>

                  <h3 className="text-headline-md text-foreground mb-1 z-10">
                    {subject.name}
                  </h3>
                  <div className="flex items-center text-muted-foreground text-body-sm mb-6 z-10">
                    <span className="material-symbols-outlined text-[16px] mr-1">
                      event
                    </span>
                    Exam:{" "}
                    {new Date(subject.examDate).toLocaleDateString("en-US", {
                      day: "numeric",
                      month: "short",
                    })}
                    <span className="mx-2 opacity-50">•</span>
                    <span className="text-foreground font-medium">
                      {daysUntil} days
                    </span>
                  </div>

                  <div className="mt-auto z-10 space-y-3">
                    <div className="flex justify-between items-end text-body-sm">
                      <span className="text-muted-foreground">Topics</span>
                      <span className="text-foreground font-semibold">
                        {totalTopics} topics
                      </span>
                    </div>

                    <div className="flex items-center bg-accent border border-border px-3 py-2 rounded-md">
                      <span
                        className={`material-symbols-outlined text-[18px] mr-2 ${
                          weakTopics > 0 ? "text-warning" : "text-primary"
                        }`}
                      >
                        {weakTopics > 0 ? "warning" : "check_circle"}
                      </span>
                      <span className="text-body-sm text-foreground">
                        {weakTopics > 0
                          ? `${weakTopics} weak topics identified`
                          : "On track with study plan"}
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}

          {/* Add New Card */}
          <Link href="/onboarding">
            <div className="border-2 border-dashed border-border rounded-xl p-lg flex flex-col items-center justify-center text-center transition-all duration-300 hover:border-primary hover:bg-accent/50 cursor-pointer group min-h-[320px] h-full">
              <div className="w-16 h-16 rounded-full bg-accent border border-border flex items-center justify-center mb-4 group-hover:bg-primary transition-colors">
                <span className="material-symbols-outlined text-muted-foreground group-hover:text-primary-foreground text-3xl">
                  add
                </span>
              </div>
              <h3 className="text-headline-md text-foreground mb-2">
                Add New Subject
              </h3>
              <p className="text-body-sm text-muted-foreground max-w-[200px]">
                Add courses and topics to track progress.
              </p>
            </div>
          </Link>
        </div>
      )}
    </>
  );
}
