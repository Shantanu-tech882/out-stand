"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AddSubjectModal } from "@/components/study/add-subject-modal";

interface TopicItem {
  id: string;
  status: string;
  confidence: number;
}

interface SubjectItem {
  id: string;
  name: string;
  examDate: string;
  topics: TopicItem[];
}

interface SubjectsClientProps {
  initialSubjects: SubjectItem[];
}

export function SubjectsClient({ initialSubjects }: SubjectsClientProps) {
  const router = useRouter();
  const [subjects, setSubjects] = useState<SubjectItem[]>(initialSubjects);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  useEffect(() => {
    setSubjects(initialSubjects);
  }, [initialSubjects]);

  const handleSubjectCreated = (createdSubject?: {
    id: string;
    name: string;
    examDate: string;
    topics?: TopicItem[];
  }) => {
    if (createdSubject?.id) {
      setSubjects((prev) => {
        if (prev.some((s) => s.id === createdSubject.id)) {
          return prev;
        }
        return [
          ...prev,
          {
            id: createdSubject.id,
            name: createdSubject.name,
            examDate: createdSubject.examDate,
            topics: Array.isArray(createdSubject.topics) ? createdSubject.topics : [],
          },
        ];
      });
    }
    router.refresh();
  };

  return (
    <>
      <PageHeader
        title="My Subjects"
        description="Manage your curriculum, track syllabus topics, and set exam dates."
      >
        <Button
          rounded="full"
          className="flex items-center gap-2"
          onClick={() => setIsAddModalOpen(true)}
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Add Subject
        </Button>
      </PageHeader>

      {subjects.length === 0 ? (
        <Card className="p-12 text-center space-y-4 max-w-lg mx-auto border-border bg-card">
          <div className="w-16 h-16 rounded-full bg-primary-muted flex items-center justify-center mx-auto text-primary mb-2">
            <span className="material-symbols-outlined text-4xl">book</span>
          </div>
          <h3 className="text-headline-md font-semibold text-foreground">
            No subjects added yet
          </h3>
          <p className="text-body-sm text-muted-foreground leading-relaxed">
            Add your active courses and syllabus topics to auto-generate your study plan and track exam readiness.
          </p>
          <Button
            className="mt-2"
            onClick={() => setIsAddModalOpen(true)}
          >
            <span className="material-symbols-outlined text-lg">add</span>
            Add Your First Subject
          </Button>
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
                <Card className="p-lg flex flex-col transition-all duration-300 hover:bg-accent hover:border-primary cursor-pointer group relative overflow-hidden h-full border-border bg-card">
                  <div className="flex justify-between items-start mb-6 z-10">
                    <div className="p-3 bg-accent border border-border rounded-lg group-hover:border-primary/50 transition-colors">
                      <span className="material-symbols-outlined text-foreground group-hover:text-primary transition-colors">
                        book
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-muted-foreground group-hover:text-primary transition-colors">
                      arrow_forward
                    </span>
                  </div>

                  <h3 className="text-headline-md font-bold text-foreground mb-1 z-10 group-hover:text-primary transition-colors">
                    {subject.name}
                  </h3>
                  <div suppressHydrationWarning className="flex items-center text-muted-foreground text-body-sm mb-6 z-10">
                    <span className="material-symbols-outlined text-[16px] mr-1">
                      event
                    </span>
                    Exam:{" "}
                    {new Date(subject.examDate).toLocaleDateString("en-US", {
                      day: "numeric",
                      month: "short",
                    })}
                    <span className="mx-2 opacity-50">•</span>
                    <span className="text-foreground font-semibold">
                      {daysUntil} {daysUntil === 1 ? "day" : "days"} remaining
                    </span>
                  </div>

                  <div className="mt-auto z-10 space-y-3">
                    <div className="flex justify-between items-end text-body-sm">
                      <span className="text-muted-foreground">Topics</span>
                      <span className="text-foreground font-semibold">
                        {totalTopics} {totalTopics === 1 ? "topic" : "topics"}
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
                          ? `${weakTopics} weak ${weakTopics === 1 ? "topic" : "topics"} identified`
                          : "On track with study plan"}
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}

          {/* Add New Subject Card */}
          <div
            onClick={() => setIsAddModalOpen(true)}
            className="border-2 border-dashed border-border rounded-xl p-lg flex flex-col items-center justify-center text-center transition-all duration-300 hover:border-primary hover:bg-accent/50 cursor-pointer group min-h-[320px] h-full"
          >
            <div className="w-16 h-16 rounded-full bg-accent border border-border flex items-center justify-center mb-4 group-hover:bg-primary transition-colors">
              <span className="material-symbols-outlined text-muted-foreground group-hover:text-primary-foreground text-3xl">
                add
              </span>
            </div>
            <h3 className="text-headline-md font-bold text-foreground mb-2">
              Add New Subject
            </h3>
            <p className="text-body-sm text-muted-foreground max-w-[200px]">
              Add courses and syllabus topics to track exam readiness.
            </p>
          </div>
        </div>
      )}

      {/* Add Subject Modal */}
      <AddSubjectModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSaved={handleSubjectCreated}
      />
    </>
  );
}
