"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AIModelSelector } from "@/components/study/ai-model-selector";
import { ConfirmDeleteModal } from "@/components/study/confirm-delete-modal";
import { useUserData } from "@/components/providers/user-data-provider";

interface Question {
  id: string;
  question: string;
  type: string;
  options: string;
  answer: string;
  explanation: string;
}

interface Attempt {
  id: string;
  score: number;
  totalQuestions: number;
  createdAt: Date | string;
}

interface Quiz {
  id: string;
  title: string;
  difficulty: string;
  questions: Question[];
  attempts: Attempt[];
}

interface Subject {
  id: string;
  name: string;
  topics: Array<{ id: string; name: string }>;
}

interface Note {
  id: string;
  title: string;
  subject: { name: string };
}

export function QuizzesClient({
  initialQuizzes,
  subjects,
  notes,
}: {
  initialQuizzes: Quiz[];
  subjects: Subject[];
  notes: Note[];
}) {
  const router = useRouter();
  const { refreshSubscription } = useUserData();
  const [quizzes, setQuizzes] = useState<Quiz[]>(initialQuizzes);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);

  // Delete State
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);
  const [deletingQuiz, setDeletingQuiz] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Generator form
  const [quizTitle, setQuizTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [noteId, setNoteId] = useState("");
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [count, setCount] = useState(5);
  const [modelId, setModelId] = useState("fast");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Active Quiz Attempt State
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submittingAttempt, setSubmittingAttempt] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [attemptError, setAttemptError] = useState<string | null>(null);

  const activeTopics = subjects.find((s) => s.id === subjectId)?.topics || [];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setGenError(null);

    try {
      const res = await fetch("/api/quizzes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quizTitle,
          subjectId,
          topicId,
          noteId,
          difficulty,
          count,
          modelId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error || "Failed to generate quiz.");
        return;
      }

      setQuizzes((prev) => [data, ...prev]);
      refreshSubscription();
      setIsGeneratorOpen(false);
      startQuiz(data);
    } catch {
      setGenError("Network error generating quiz.");
    } finally {
      setGenerating(false);
    }
  };

  const startQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setCurrentIndex(0);
    setSelectedAnswers({});
    setSubmitted(false);
    setFinalScore(null);
    setAttemptError(null);
  };

  const handleSelectOption = (option: string) => {
    if (submitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentIndex]: option,
    }));
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz || submitted) return;

    let score = 0;
    activeQuiz.questions?.forEach((q, idx) => {
      const chosen = selectedAnswers[idx];
      if (chosen && chosen.trim().toLowerCase() === q.answer.trim().toLowerCase()) {
        score += 1;
      }
    });

    setSubmitted(true);
    setFinalScore(score);
    setSubmittingAttempt(true);
    setAttemptError(null);

    try {
      const res = await fetch(`/api/quizzes/${activeQuiz.id}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: selectedAnswers,
          score,
        }),
      });
      if (res.ok) {
        const attemptData = await res.json();
        if (typeof attemptData.score === "number") {
          setFinalScore(attemptData.score);
        }
        // Update local quiz repository state so the card immediately reflects the latest attempt
        setQuizzes((prev) =>
          prev.map((q) => {
            if (q.id === activeQuiz.id) {
              const currentAttempts = Array.isArray(q.attempts) ? q.attempts : [];
              return {
                ...q,
                attempts: [attemptData, ...currentAttempts],
              };
            }
            return q;
          })
        );
      } else {
        setAttemptError(
          "Quiz score checked locally, but we couldn't save your attempt history. Please try again."
        );
      }
    } catch (e) {
      console.error(e);
      setAttemptError(
        "Network error saving quiz attempt. Your score was checked locally."
      );
    } finally {
      setSubmittingAttempt(false);
    }
  };

  const handleDeleteQuiz = async () => {
    if (!quizToDelete || deletingQuiz) return;

    const target = quizToDelete;
    setDeletingQuiz(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/quizzes/${encodeURIComponent(target.id)}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        setDeleteError("Unable to delete quiz right now. Please try again.");
        setQuizToDelete(null);
        return;
      }

      setQuizzes((prev) => prev.filter((q) => q.id !== target.id));
      if (activeQuiz?.id === target.id) {
        setActiveQuiz(null);
      }
      setQuizToDelete(null);
      router.refresh();
    } catch {
      setDeleteError("Unable to delete quiz right now. Please try again.");
      setQuizToDelete(null);
    } finally {
      setDeletingQuiz(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Quiz Generator & Practice Engine"
        description="Generate custom practice tests and evaluate subject mastery."
      >
        <Button onClick={() => setIsGeneratorOpen(true)} className="gap-2">
          <span className="material-symbols-outlined text-sm">auto_awesome</span>
          Generate Quiz
        </Button>
      </PageHeader>

      {deleteError && (
        <Card className="p-3 mb-6 border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-base shrink-0">warning</span>
            <span className="break-words">{deleteError}</span>
          </div>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            className="text-xs underline hover:no-underline shrink-0"
          >
            Dismiss
          </button>
        </Card>
      )}

      {/* Active Quiz Taking Modal */}
      {activeQuiz && (
        <Card className="p-6 mb-8 bg-card border-primary/30 shadow-xl">
          <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-border mb-6">
            <div className="min-w-0">
              <span className="text-label-sm text-primary font-bold uppercase tracking-wider block">
                Practice Session
              </span>
              <h2 className="text-xl font-bold text-foreground break-words">{activeQuiz.title}</h2>
            </div>

            <Button variant="secondary" size="sm" onClick={() => setActiveQuiz(null)} className="shrink-0">
              Exit Quiz
            </Button>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-surface-1 h-2 rounded-full mb-6 overflow-hidden border border-border">
            <div
              className="bg-primary h-full transition-all duration-300"
              style={{
                width: `${((currentIndex + 1) / (activeQuiz.questions?.length || 1)) * 100}%`,
              }}
            />
          </div>

          {/* Question View */}
          {(activeQuiz.questions?.length ?? 0) > 0 && (
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-label-sm text-muted-foreground mb-2">
                  <span>
                    Question {currentIndex + 1} of {activeQuiz.questions?.length ?? 0}
                  </span>
                  <span className="capitalize">Type: {activeQuiz.questions?.[currentIndex]?.type || "MCQ"}</span>
                </div>
                <h3 className="text-label-lg font-bold text-foreground leading-snug">
                  {activeQuiz.questions?.[currentIndex]?.question}
                </h3>
              </div>

              {/* Options */}
              {(() => {
                const currentQ = activeQuiz.questions?.[currentIndex];
                if (!currentQ) return null;
                let optionsList: string[] = [];
                try {
                  optionsList = JSON.parse(currentQ.options);
                } catch {
                  optionsList = [];
                }

                return (
                  <div className="space-y-2">
                    {optionsList.map((opt, oIdx) => {
                      const isSelected = selectedAnswers[currentIndex] === opt;
                      const isCorrect = opt.trim().toLowerCase() === currentQ.answer.trim().toLowerCase();

                      let btnStyle = "bg-background border-border text-foreground hover:bg-accent";
                      if (submitted) {
                        if (isCorrect) {
                          btnStyle = "bg-emerald-500/10 border-emerald-500 text-emerald-400 font-semibold";
                        } else if (isSelected && !isCorrect) {
                          btnStyle = "bg-destructive/10 border-destructive text-destructive";
                        }
                      } else if (isSelected) {
                        btnStyle = "bg-primary-container border-primary text-primary-container-foreground font-semibold";
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => handleSelectOption(opt)}
                          disabled={submitted}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all text-body-sm flex justify-between items-center gap-3 ${btnStyle}`}
                        >
                          <span className="min-w-0 break-words">{opt}</span>
                          {submitted && isCorrect && (
                            <span className="material-symbols-outlined text-emerald-400 text-lg shrink-0">check_circle</span>
                          )}
                          {submitted && isSelected && !isCorrect && (
                            <span className="material-symbols-outlined text-destructive text-lg shrink-0">cancel</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Explanation (Shown when submitted) */}
              {attemptError && (
                <Card className="p-3 border-amber-500/30 bg-amber-500/10 text-amber-300 text-body-sm flex flex-wrap justify-between items-center gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="material-symbols-outlined text-base shrink-0">warning</span>
                    <span className="break-words">{attemptError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttemptError(null)}
                    className="text-xs underline hover:no-underline shrink-0"
                  >
                    Dismiss
                  </button>
                </Card>
              )}

              {submitted && (
                <Card className="p-4 bg-surface-1 border-border text-body-sm space-y-1">
                  <span className="font-bold text-foreground block text-label-sm">Explanation:</span>
                  <p className="text-muted-foreground">{activeQuiz.questions?.[currentIndex]?.explanation}</p>
                </Card>
              )}

              {/* Navigation Controls */}
              <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((prev) => prev - 1)}
                >
                  Previous
                </Button>

                {currentIndex < (activeQuiz.questions?.length ?? 0) - 1 ? (
                  <Button
                    type="button"
                    onClick={() => setCurrentIndex((prev) => prev + 1)}
                  >
                    Next Question
                  </Button>
                ) : !submitted ? (
                  <Button type="button" onClick={handleSubmitQuiz} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                    Submit Test
                  </Button>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-label-md font-bold text-emerald-400">
                      Score: {finalScore} / {activeQuiz.questions?.length ?? 0}
                    </span>
                    <Button type="button" onClick={() => startQuiz(activeQuiz)}>
                      Retry Quiz
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Quizzes List Grid */}
      <h3 className="text-label-lg font-bold mb-4">Your Quiz Repository</h3>
      {quizzes.length === 0 ? (
        <Card className="p-12 text-center bg-card border-border">
          <span className="material-symbols-outlined text-4xl text-muted-foreground mb-2">quiz</span>
          <h3 className="text-label-lg font-bold mb-1">No quizzes generated</h3>
          <p className="text-body-sm text-muted-foreground max-w-sm mx-auto mb-4">
            Generate an AI quiz from your subjects, topics, or notes to test your mastery.
          </p>
          <Button onClick={() => setIsGeneratorOpen(true)} variant="secondary">
            Generate First Quiz
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.map((q) => {
            const lastAttempt = q.attempts?.[0];
            return (
              <Card key={q.id} className="p-4 bg-card border-border flex flex-col justify-between hover:border-primary/40 transition-colors">
                <div>
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <h4 className="text-label-md font-bold text-foreground break-words">
                      {q.title}
                    </h4>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] bg-surface-1 border border-border px-2 py-0.5 rounded text-muted-foreground uppercase">
                        {q.difficulty}
                      </span>
                      <button
                        type="button"
                        aria-label="Delete quiz"
                        onClick={() => {
                          setDeleteError(null);
                          setQuizToDelete(q);
                        }}
                        className="text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg p-1.5 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-body-sm text-muted-foreground mb-4">
                    {q.questions?.length ?? 0} questions
                  </p>
                </div>

                <div className="pt-3 border-t border-border flex flex-wrap justify-between items-center gap-2 text-xs">
                  {lastAttempt ? (
                    <span className="text-emerald-400 font-semibold">
                      Best: {lastAttempt.score}/{lastAttempt.totalQuestions}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Unattempted</span>
                  )}

                  <Button size="sm" onClick={() => startQuiz(q)}>
                    Start Quiz
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Generator Modal */}
      {isGeneratorOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 bg-card border-border shadow-2xl space-y-4">
            <h2 className="text-label-lg font-bold">Generate Practice Quiz</h2>

            {genError && (
              <Card className="p-3 border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-base">warning</span>
                <span>{genError}</span>
              </Card>
            )}

            <form onSubmit={handleGenerate} className="space-y-4 text-body-sm">
              <AIModelSelector
                selectedModelId={modelId}
                onModelChange={setModelId}
              />

              <div>
                <label className="text-label-sm text-muted-foreground block mb-1">Quiz Title (Optional)</label>
                <input
                  type="text"
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="e.g. Data Structures Midterm Quiz"
                  className="w-full bg-background border border-border rounded-lg px-3.5 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-label-sm text-muted-foreground block mb-1">Subject</label>
                <select
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setTopicId("");
                  }}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">Select Subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {subjectId && (
                <div>
                  <label className="text-label-sm text-muted-foreground block mb-1">Topic</label>
                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">All Topics</option>
                    {activeTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-label-sm text-muted-foreground block mb-1">Source Note (Optional)</label>
                <select
                  value={noteId}
                  onChange={(e) => setNoteId(e.target.value)}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">None</option>
                  {notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-label-sm text-muted-foreground block mb-1">Questions</label>
                  <select
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value={3}>3 Questions</option>
                    <option value={5}>5 Questions</option>
                    <option value={10}>10 Questions</option>
                  </select>
                </div>

                <div>
                  <label className="text-label-sm text-muted-foreground block mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setIsGeneratorOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={generating}>
                  {generating ? "Generating..." : "Generate Quiz"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={quizToDelete !== null}
        title={quizToDelete ? `Delete quiz '${quizToDelete.title}'?` : "Delete quiz?"}
        description="This permanently removes the quiz along with its questions and attempt history."
        confirmText="Delete"
        loading={deletingQuiz}
        onClose={() => setQuizToDelete(null)}
        onConfirm={handleDeleteQuiz}
      />
    </div>
  );
}
