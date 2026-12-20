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

interface Flashcard {
  id: string;
  front: string;
  back: string;
  reviewStage: number;
  nextReviewAt: Date | string | null;
}

interface Deck {
  id: string;
  title: string;
  cards: Flashcard[];
}

interface Subject {
  id: string;
  name: string;
  topics: Array<{ id: string; name: string }>;
}

interface Note {
  id: string;
  title: string;
}

export function FlashcardsClient({
  initialDecks,
  subjects,
  notes,
}: {
  initialDecks: Deck[];
  subjects: Subject[];
  notes: Note[];
}) {
  const router = useRouter();
  const { refreshSubscription } = useUserData();
  const [decks, setDecks] = useState<Deck[]>(initialDecks);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);

  // Generator form
  const [deckTitle, setDeckTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [noteId, setNoteId] = useState("");
  const [count, setCount] = useState(5);
  const [modelId, setModelId] = useState("fast");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Study Deck State
  const [activeDeck, setActiveDeck] = useState<Deck | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  // Delete & Status Feedback State
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "deck"; deck: Deck }
    | { kind: "card"; deckId: string; card: Flashcard }
    | null
  >(null);
  const [deletingItem, setDeletingItem] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const activeTopics = subjects.find((s) => s.id === subjectId)?.topics || [];

  const handleGenerateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setGenError(null);

    try {
      const res = await fetch("/api/flashcards/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: deckTitle,
          subjectId,
          topicId,
          noteId,
          count,
          modelId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error || "Failed to generate flashcard deck.");
        return;
      }

      setDecks((prev) => [data, ...prev]);
      refreshSubscription();
      setIsGeneratorOpen(false);
      startDeckStudy(data);
    } catch {
      setGenError("Network error generating flashcard deck.");
    } finally {
      setGenerating(false);
    }
  };

  const startDeckStudy = (deck: Deck) => {
    setActiveDeck(deck);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleRating = async (rating: number) => {
    if (!activeDeck || reviewing) return;

    const currentCard = activeDeck.cards?.[currentIndex];
    if (!currentCard) return;
    setReviewing(true);

    try {
      const res = await fetch("/api/flashcards/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId: currentCard.id, rating }),
      });

      if (!res.ok) {
        setStatusMessage({
          type: "error",
          text: "Unable to save your flashcard review right now. Please try again.",
        });
        return;
      }

      if (currentIndex < (activeDeck.cards?.length ?? 0) - 1) {
        setCurrentIndex((prev) => prev + 1);
        setIsFlipped(false);
      } else {
        // Deck complete
        setActiveDeck(null);
        setStatusMessage({
          type: "success",
          text: "Deck review completed! Spaced repetition review dates scheduled.",
        });
      }
    } catch (e) {
      console.error(e);
      setStatusMessage({
        type: "error",
        text: "Network error saving your flashcard review. Please try again.",
      });
    } finally {
      setReviewing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingItem) return;

    const target = deleteTarget;
    setDeletingItem(true);
    setStatusMessage(null);

    try {
      if (target.kind === "deck") {
        const res = await fetch(
          `/api/flashcards/${encodeURIComponent(target.deck.id)}`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          setStatusMessage({
            type: "error",
            text: "Unable to delete flashcard deck right now. Please try again.",
          });
          setDeleteTarget(null);
          return;
        }

        setDecks((prev) => prev.filter((d) => d.id !== target.deck.id));
        if (activeDeck?.id === target.deck.id) {
          setActiveDeck(null);
          setCurrentIndex(0);
          setIsFlipped(false);
        }
        setDeleteTarget(null);
        router.refresh();
      } else {
        const res = await fetch(
          `/api/flashcards/cards/${encodeURIComponent(target.card.id)}`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          setStatusMessage({
            type: "error",
            text: "Unable to delete flashcard right now. Please try again.",
          });
          setDeleteTarget(null);
          return;
        }

        const removeCardFromDeck = (deck: Deck): Deck => ({
          ...deck,
          cards: (deck.cards || []).filter((c) => c.id !== target.card.id),
        });

        setDecks((prev) =>
          prev.map((d) => (d.id === target.deckId ? removeCardFromDeck(d) : d))
        );

        if (activeDeck?.id === target.deckId) {
          const updatedDeck = removeCardFromDeck(activeDeck);
          setActiveDeck(updatedDeck);
          const remainingCount = updatedDeck.cards.length;
          setCurrentIndex((prev) =>
            remainingCount === 0 ? 0 : Math.min(prev, remainingCount - 1)
          );
          setIsFlipped(false);
        }

        setDeleteTarget(null);
        router.refresh();
      }
    } catch {
      setStatusMessage({
        type: "error",
        text:
          target.kind === "deck"
            ? "Unable to delete flashcard deck right now. Please try again."
            : "Unable to delete flashcard right now. Please try again.",
      });
      setDeleteTarget(null);
    } finally {
      setDeletingItem(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="AI Flashcards & Spaced Repetition"
        description="Review flashcard decks using SuperMemo-2 exponential memory scheduling."
      >
        <Button onClick={() => setIsGeneratorOpen(true)} className="gap-2">
          <span className="material-symbols-outlined text-sm">auto_awesome</span>
          Generate Deck
        </Button>
      </PageHeader>

      {statusMessage && (
        <Card
          className={`p-3 mb-6 text-body-sm flex flex-wrap justify-between items-center gap-3 ${
            statusMessage.type === "error"
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-base shrink-0">
              {statusMessage.type === "error" ? "warning" : "check_circle"}
            </span>
            <span className="break-words">{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs underline hover:no-underline shrink-0"
          >
            Dismiss
          </button>
        </Card>
      )}

      {/* Active Deck Study View */}
      {activeDeck && (
        <Card className="p-6 mb-8 bg-card border-primary/30 shadow-xl max-w-xl mx-auto">
          <div className="flex flex-wrap justify-between items-center gap-2 pb-3 border-b border-border mb-4">
            <div className="min-w-0">
              <span className="text-label-sm text-primary font-bold uppercase tracking-wider block">
                {activeDeck.cards?.length
                  ? `Flashcard Review (${currentIndex + 1}/${activeDeck.cards.length})`
                  : "Empty Deck"}
              </span>
              <h2 className="text-lg font-bold text-foreground truncate">
                {activeDeck.title}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeDeck.cards?.[currentIndex] && (
                <button
                  type="button"
                  aria-label="Delete card"
                  onClick={() => {
                    const card = activeDeck.cards?.[currentIndex];
                    if (card) {
                      setStatusMessage(null);
                      setDeleteTarget({
                        kind: "card",
                        deckId: activeDeck.id,
                        card,
                      });
                    }
                  }}
                  className="text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg p-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setActiveDeck(null)}>
                Exit Study
              </Button>
            </div>
          </div>

          {(activeDeck.cards?.length ?? 0) === 0 ? (
            <div className="py-10 text-center space-y-3">
              <span className="material-symbols-outlined text-3xl text-muted-foreground">
                style
              </span>
              <p className="text-body-sm text-muted-foreground">
                This deck has no remaining flashcards.
              </p>
              <div className="flex justify-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveDeck(null)}
                >
                  Back to Decks
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() =>
                    setDeleteTarget({ kind: "deck", deck: activeDeck })
                  }
                >
                  Delete Deck
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* 3D Flip Card */}
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className="cursor-pointer my-6 min-h-[220px] bg-surface-1 border border-border rounded-2xl p-6 flex flex-col justify-center items-center text-center transition-all duration-300 hover:border-primary/50 relative shadow-inner"
              >
                <span className="text-xs text-muted-foreground uppercase font-semibold absolute top-4 left-4">
                  {isFlipped ? "Answer (Back)" : "Prompt (Front)"}
                </span>

                <p className="text-label-lg font-bold text-foreground leading-relaxed px-4">
                  {isFlipped
                    ? activeDeck.cards?.[currentIndex]?.back
                    : activeDeck.cards?.[currentIndex]?.front}
                </p>

                <span className="text-xs text-primary font-medium absolute bottom-4 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">touch_app</span>
                  Click card to flip
                </span>
              </div>

              {/* SM-2 Rating Controls (Shown when card flipped) */}
              {isFlipped ? (
                <div className="space-y-2 pt-2 border-t border-border">
                  <span className="text-xs text-muted-foreground font-semibold block text-center mb-1">
                    Rate Recall Ease (SuperMemo-2 Spacing):
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <Button
                      onClick={() => handleRating(1)}
                      disabled={reviewing}
                      className="bg-destructive/20 text-destructive border border-destructive/40 hover:bg-destructive/30 text-xs py-2 h-auto flex flex-col gap-0.5"
                    >
                      <span className="font-bold">Again</span>
                      <span className="text-[9px] opacity-80">Reset 1d</span>
                    </Button>

                    <Button
                      onClick={() => handleRating(2)}
                      disabled={reviewing}
                      className="bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:bg-amber-500/30 text-xs py-2 h-auto flex flex-col gap-0.5"
                    >
                      <span className="font-bold">Hard</span>
                      <span className="text-[9px] opacity-80">Repeat</span>
                    </Button>

                    <Button
                      onClick={() => handleRating(3)}
                      disabled={reviewing}
                      className="bg-primary/20 text-primary border border-primary/40 hover:bg-primary/30 text-xs py-2 h-auto flex flex-col gap-0.5"
                    >
                      <span className="font-bold">Good</span>
                      <span className="text-[9px] opacity-80">+Stage</span>
                    </Button>

                    <Button
                      onClick={() => handleRating(4)}
                      disabled={reviewing}
                      className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30 text-xs py-2 h-auto flex flex-col gap-0.5"
                    >
                      <span className="font-bold">Easy</span>
                      <span className="text-[9px] opacity-80">++Stage</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center pt-2 text-xs text-muted-foreground">
                  Flip card to rate recall quality.
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {/* Decks Grid */}
      <h3 className="text-label-lg font-bold mb-4">Your Revision Decks</h3>
      {decks.length === 0 ? (
        <Card className="p-12 text-center bg-card border-border">
          <span className="material-symbols-outlined text-4xl text-muted-foreground mb-2">style</span>
          <h3 className="text-label-lg font-bold mb-1">No flashcard decks</h3>
          <p className="text-body-sm text-muted-foreground max-w-sm mx-auto mb-4">
            Generate flashcard decks from your subjects or study notes.
          </p>
          <Button onClick={() => setIsGeneratorOpen(true)} variant="secondary">
            Generate First Deck
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks.map((deck) => (
            <Card key={deck.id} className="p-4 bg-card border-border flex flex-col justify-between hover:border-primary/40 transition-colors">
              <div>
                <div className="flex justify-between items-start gap-2 mb-1">
                  <h4 className="text-label-md font-bold text-foreground break-words">
                    {deck.title}
                  </h4>
                  <button
                    type="button"
                    aria-label="Delete deck"
                    onClick={() => {
                      setStatusMessage(null);
                      setDeleteTarget({ kind: "deck", deck });
                    }}
                    className="text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg p-1.5 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-body-sm text-muted-foreground mb-4">
                  {deck.cards?.length ?? 0} flashcards
                </p>
              </div>

              <div className="pt-3 border-t border-border flex flex-wrap justify-between items-center gap-2">
                <span className="text-xs text-muted-foreground">SuperMemo-2 Spaced</span>
                <Button size="sm" onClick={() => startDeckStudy(deck)}>
                  Study Deck
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Generator Modal */}
      {isGeneratorOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 bg-card border-border shadow-2xl space-y-4">
            <h2 className="text-label-lg font-bold">Generate Flashcard Deck</h2>

            {genError && (
              <Card className="p-3 border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-base">warning</span>
                <span>{genError}</span>
              </Card>
            )}

            <form onSubmit={handleGenerateDeck} className="space-y-4 text-body-sm">
              <AIModelSelector
                selectedModelId={modelId}
                onModelChange={setModelId}
              />

              <div>
                <label className="text-label-sm text-muted-foreground block mb-1">Deck Title (Optional)</label>
                <input
                  type="text"
                  value={deckTitle}
                  onChange={(e) => setDeckTitle(e.target.value)}
                  placeholder="e.g. Organic Chemistry Reactions"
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

              <div>
                <label className="text-label-sm text-muted-foreground block mb-1">Card Count</label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value={5}>5 Cards</option>
                  <option value={10}>10 Cards</option>
                  <option value={15}>15 Cards</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setIsGeneratorOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={generating}>
                  {generating ? "Generating..." : "Generate Deck"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={deleteTarget !== null}
        title={
          deleteTarget?.kind === "deck"
            ? `Delete deck '${deleteTarget.deck.title}'?`
            : deleteTarget?.kind === "card"
            ? "Delete this flashcard?"
            : "Delete?"
        }
        description={
          deleteTarget?.kind === "deck"
            ? "This permanently removes the flashcard deck and all of its cards."
            : deleteTarget?.kind === "card"
            ? `This permanently deletes "${deleteTarget.card.front}".`
            : ""
        }
        confirmText="Delete"
        loading={deletingItem}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
