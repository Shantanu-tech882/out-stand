"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "@/components/ui/brand-logo";
import { APP_NAME } from "@smartstudy/shared";

interface SubjectDraft {
  name: string;
  examDate: string;
}

interface TopicDraft {
  name: string;
  confidence: number;
}

const CONFIDENCE_DESCRIPTIONS: Record<number, string> = {
  1: "1 — Don't know this yet",
  2: "2 — Struggle with it",
  3: "3 — Understand the basics",
  4: "4 — Comfortable",
  5: "5 — Know it well",
};

export function OnboardingClient({
  isEditMode = false,
}: {
  isEditMode?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1 State
  const [name, setName] = useState("");
  const [university, setUniversity] = useState("");

  // Step 2 State
  const [subjects, setSubjects] = useState<SubjectDraft[]>([]);
  const [newSubjName, setNewSubjName] = useState("");
  const [newSubjExamDate, setNewSubjExamDate] = useState("");

  // Step 3 State: map of subjectName -> TopicDraft[]
  const [subjectTopics, setSubjectTopics] = useState<Record<string, TopicDraft[]>>({});
  const [topicInputs, setTopicInputs] = useState<Record<string, { name: string; confidence: number }>>({});

  // Step 4 State
  const [weekdayMinutes, setWeekdayMinutes] = useState(60);
  const [weekendMinutes, setWeekendMinutes] = useState(120);
  const [preferredPeriod, setPreferredPeriod] = useState<
    "MORNING" | "AFTERNOON" | "EVENING" | "NIGHT" | "FLEXIBLE"
  >("FLEXIBLE");

  // Prefill existing user data if available & guard already-onboarded users (unless edit mode)
  useEffect(() => {
    async function loadExistingData() {
      try {
        const res = await fetch("/api/onboarding");
        if (res.ok) {
          const data = await res.json();
          if (
            !isEditMode &&
            (data.onboardingCompleted === true || data.profile?.onboardingCompleted === true)
          ) {
            router.replace("/dashboard");
            return;
          }

          if (data.profile) {
            setName(data.profile.name || "");
            setUniversity(data.profile.university || "");
          }
          if (Array.isArray(data.subjects) && data.subjects.length > 0) {
            setSubjects(data.subjects);
          }
          if (data.topics && Object.keys(data.topics).length > 0) {
            setSubjectTopics(data.topics);
          }
          if (data.schedule) {
            setWeekdayMinutes(data.schedule.weekdayMinutes || 60);
            setWeekendMinutes(data.schedule.weekendMinutes || 120);
            setPreferredPeriod(data.schedule.preferredPeriod || "FLEXIBLE");
          }
        }
      } catch (err) {
        console.error("Failed to load existing onboarding data:", err);
      }
    }
    loadExistingData();
  }, [router, isEditMode]);

  // Step 2 Add Subject
  const handleAddSubject = () => {
    if (!newSubjName.trim() || !newSubjExamDate) return;
    setSubjects([...subjects, { name: newSubjName.trim(), examDate: newSubjExamDate }]);
    setNewSubjName("");
    setNewSubjExamDate("");
  };

  const handleRemoveSubject = (index: number) => {
    setSubjects(subjects.filter((_, i) => i !== index));
  };

  // Step 3 Add Topic
  const handleAddTopic = (subjName: string) => {
    const input = topicInputs[subjName];
    if (!input || !input.name.trim()) return;
    const current = subjectTopics[subjName] || [];
    setSubjectTopics({
      ...subjectTopics,
      [subjName]: [...current, { name: input.name.trim(), confidence: input.confidence || 3 }],
    });
    setTopicInputs({
      ...topicInputs,
      [subjName]: { name: "", confidence: 3 },
    });
  };

  const handleRemoveTopic = (subjName: string, index: number) => {
    const current = subjectTopics[subjName] || [];
    setSubjectTopics({
      ...subjectTopics,
      [subjName]: current.filter((_, i) => i !== index),
    });
  };

  // Submit complete onboarding
  const handleFinishOnboarding = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: { name, university },
          subjects,
          topics: subjectTopics,
          schedule: { weekdayMinutes, weekendMinutes, preferredPeriod },
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error || "Failed to save onboarding data.");
        setLoading(false);
        return;
      }

      router.replace(isEditMode ? "/settings" : "/dashboard");
      router.refresh();
    } catch {
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-margin-mobile py-xl flex flex-col items-center justify-center">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center justify-center gap-2.5">
          <BrandLogo size={20} boxed />
          <span className="text-base font-bold tracking-wide text-foreground">
            {APP_NAME}
          </span>
        </div>

        {/* Progress Header */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-label-sm text-muted-foreground">
            <span>{isEditMode ? "Edit Profile & Courses" : "Student Onboarding"}</span>
            <span>Step {step} of 4</span>
          </div>
          <div className="w-full bg-surface-0 rounded-full h-2 overflow-hidden border border-border">
            <div
              className="bg-primary h-full rounded-full transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-destructive-container/20 border border-destructive/30 text-destructive text-body-sm">
            {error}
          </div>
        )}

        {/* Step 1: Profile */}
        {step === 1 && (
          <Card className="p-8 space-y-6">
            <div>
              <h2 className="text-headline-md font-bold text-foreground mb-1">
                Tell us about yourself
              </h2>
              <p className="text-body-sm text-muted-foreground">
                We&apos;ll use this to personalize your study dashboard.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-label-md text-foreground">
                  Your full name
                </label>
                <input
                  type="text"
                  placeholder="Alex Johnson"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-label-md text-foreground">
                  College / University
                </label>
                <input
                  type="text"
                  placeholder="Stanford University"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>

            <Button
              disabled={!name.trim() || !university.trim()}
              onClick={() => setStep(2)}
              className="w-full h-12 text-label-md"
            >
              Continue to Subjects
            </Button>
          </Card>
        )}

        {/* Step 2: Subjects */}
        {step === 2 && (
          <Card className="p-8 space-y-6">
            <div>
              <h2 className="text-headline-md font-bold text-foreground mb-1">
                Add your subjects
              </h2>
              <p className="text-body-sm text-muted-foreground">
                Add the courses you&apos;re currently taking and their exam dates.
              </p>
            </div>

            {/* Added Subjects List */}
            {subjects.length > 0 && (
              <div className="space-y-3">
                <label className="block text-label-sm text-muted-foreground uppercase tracking-wider">
                  Added Subjects ({subjects.length})
                </label>
                {subjects.map((subj, i) => (
                  <div
                    key={i}
                    className="flex justify-between items-center p-4 rounded-lg bg-accent border border-border"
                  >
                    <div>
                      <h4 className="text-label-md font-semibold text-foreground">
                        {subj.name}
                      </h4>
                      <p className="text-body-sm text-muted-foreground">
                        Exam: {subj.examDate}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveSubject(i)}
                      className="text-destructive hover:text-destructive"
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Add Subject Input */}
            <div className="p-4 rounded-lg border border-border bg-input space-y-3">
              <h4 className="text-label-md font-semibold text-foreground">
                New Subject
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Data Structures"
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  className="px-4 py-2.5 rounded-lg bg-background border border-border text-foreground text-body-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <input
                  type="date"
                  value={newSubjExamDate}
                  onChange={(e) => setNewSubjExamDate(e.target.value)}
                  className="px-4 py-2.5 rounded-lg bg-background border border-border text-foreground text-body-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAddSubject}
                disabled={!newSubjName.trim() || !newSubjExamDate}
                className="w-full"
              >
                Add Subject
              </Button>
            </div>

            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() => setStep(1)}
                className="flex-1 h-12 text-label-md"
              >
                Back
              </Button>
              <Button
                disabled={subjects.length === 0}
                onClick={() => setStep(3)}
                className="flex-1 h-12 text-label-md"
              >
                Continue to Topics
              </Button>
            </div>
          </Card>
        )}

        {/* Step 3: Confidence & Topics */}
        {step === 3 && (
          <Card className="p-8 space-y-6">
            <div>
              <h2 className="text-headline-md font-bold text-foreground mb-1">
                Rate your topic confidence
              </h2>
              <p className="text-body-sm text-muted-foreground">
                Add syllabus topics for each subject and rate your confidence from 1 to 5.
              </p>
            </div>

            {subjects.map((subj) => {
              const topics = subjectTopics[subj.name] || [];
              const input = topicInputs[subj.name] || { name: "", confidence: 3 };

              return (
                <div
                  key={subj.name}
                  className="p-5 rounded-xl border border-border bg-accent space-y-4"
                >
                  <h3 className="text-label-md font-bold text-foreground">
                    {subj.name}
                  </h3>

                  {/* Topic list */}
                  {topics.length > 0 && (
                    <div className="space-y-2">
                      {topics.map((t, i) => (
                        <div
                          key={i}
                          className="flex justify-between items-center p-3 rounded-lg bg-card border border-border"
                        >
                          <div>
                            <span className="text-body-sm text-foreground font-medium">
                              {t.name}
                            </span>
                            <p className="text-label-sm text-muted-foreground">
                              {CONFIDENCE_DESCRIPTIONS[t.confidence]}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={t.confidence <= 2 ? "high" : "review"}>
                              Level {t.confidence}/5
                            </Badge>
                            <button
                              onClick={() => handleRemoveTopic(subj.name, i)}
                              className="text-destructive hover:text-destructive p-1"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                close
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Topic form */}
                  <div className="space-y-3 pt-2">
                    <input
                      type="text"
                      placeholder="e.g. Linked Lists, Binary Trees"
                      value={input.name}
                      onChange={(e) =>
                        setTopicInputs({
                          ...topicInputs,
                          [subj.name]: { ...input, name: e.target.value },
                        })
                      }
                      className="w-full px-4 py-2.5 rounded-lg bg-input border border-border text-foreground text-body-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />

                    <div>
                      <label className="block text-label-sm text-muted-foreground mb-1">
                        Confidence Rating (1-5): {input.confidence}/5
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="5"
                        value={input.confidence}
                        onChange={(e) =>
                          setTopicInputs({
                            ...topicInputs,
                            [subj.name]: {
                              ...input,
                              confidence: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-primary"
                      />
                      <p className="text-label-sm text-primary">
                        {CONFIDENCE_DESCRIPTIONS[input.confidence]}
                      </p>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleAddTopic(subj.name)}
                      disabled={!input.name.trim()}
                      className="w-full"
                    >
                      Add Topic to {subj.name}
                    </Button>
                  </div>
                </div>
              );
            })}

            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() => setStep(2)}
                className="flex-1 h-12 text-label-md"
              >
                Back
              </Button>
              <Button
                onClick={() => setStep(4)}
                className="flex-1 h-12 text-label-md"
              >
                Continue to Schedule
              </Button>
            </div>
          </Card>
        )}

        {/* Step 4: Schedule */}
        {step === 4 && (
          <Card className="p-8 space-y-6">
            <div>
              <h2 className="text-headline-md font-bold text-foreground mb-1">
                Study Availability & Schedule
              </h2>
              <p className="text-body-sm text-muted-foreground">
                Set how much time you can dedicate to studying each day.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-label-md text-foreground">
                  Weekday Study Time: {weekdayMinutes} minutes / day
                </label>
                <input
                  type="range"
                  min="15"
                  max="360"
                  step="15"
                  value={weekdayMinutes}
                  onChange={(e) => setWeekdayMinutes(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-label-md text-foreground">
                  Weekend Study Time: {weekendMinutes} minutes / day
                </label>
                <input
                  type="range"
                  min="15"
                  max="480"
                  step="15"
                  value={weekendMinutes}
                  onChange={(e) => setWeekendMinutes(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-label-md text-foreground mb-2">
                  Preferred Study Time of Day
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { key: "MORNING", label: "Morning" },
                      { key: "AFTERNOON", label: "Afternoon" },
                      { key: "EVENING", label: "Evening" },
                      { key: "NIGHT", label: "Night" },
                      { key: "FLEXIBLE", label: "Flexible" },
                    ] as const
                  ).map((p) => (
                    <Button
                      key={p.key}
                      variant={preferredPeriod === p.key ? "primary" : "secondary"}
                      size="sm"
                      onClick={() => setPreferredPeriod(p.key)}
                    >
                      {p.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() => setStep(3)}
                className="flex-1 h-12 text-label-md"
              >
                Back
              </Button>
              <Button
                disabled={loading}
                onClick={handleFinishOnboarding}
                className="flex-1 h-12 text-label-md"
              >
                {loading
                  ? "Saving Changes..."
                  : isEditMode
                  ? "Save Changes"
                  : "Complete Onboarding"}
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

