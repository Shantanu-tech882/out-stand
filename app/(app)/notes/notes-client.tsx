"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AIModelSelector } from "@/components/study/ai-model-selector";
import { ConfirmDeleteModal } from "@/components/study/confirm-delete-modal";
import { useUserData } from "@/components/providers/user-data-provider";

const TECHNICAL_ERROR_PATTERN =
  /(?:prisma|postgres|supabase|upstash|redis|firebase|gemini|anthropic|claude|nvidia|openai|database|sql|stack|http\s*5\d\d)/i;

function sanitizeNoteClientError(raw: unknown, fallback: string): string {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  return TECHNICAL_ERROR_PATTERN.test(raw) ? fallback : raw.trim();
}

interface Note {
  id: string;
  title: string;
  content: string;
  subjectId: string | null;
  topicId: string | null;
  summary: string | null;
  keyConcepts: string | null;
  updatedAt: Date | string;
}

interface Subject {
  id: string;
  name: string;
  topics: Array<{ id: string; name: string }>;
}

export function NotesClient({
  initialNotes,
  subjects,
}: {
  initialNotes: Note[];
  subjects: Subject[];
}) {
  const { refreshSubscription } = useUserData();
  const [notes, setNotes] = useState<Note[]>(initialNotes);
  const [search, setSearch] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [loading, setLoading] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState(false);

  // AI Summary State
  const [summaryNote, setSummaryNote] = useState<Note | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryResult, setSummaryResult] = useState<{
    summary: string;
    keyConcepts: string[];
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const filteredNotes = notes.filter((n) => {
    const matchesSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase());
    const matchesSubject = !selectedSubjectId || n.subjectId === selectedSubjectId;
    return matchesSearch && matchesSubject;
  });

  const openCreateModal = () => {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setSubjectId("");
    setTopicId("");
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (note: Note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setSubjectId(note.subjectId || "");
    setTopicId(note.topicId || "");
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || loading) return;

    setLoading(true);
    setModalError(null);
    setNoteError(null);
    try {
      if (editingNote) {
        const res = await fetch(`/api/notes/${editingNote.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, content, subjectId, topicId }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          setNotes((prev) => prev.map((n) => (n.id === data.id ? data : n)));
          setIsModalOpen(false);
        } else {
          setModalError(
            sanitizeNoteClientError(
              data?.error,
              "Unable to update note right now. Please try again."
            )
          );
        }
      } else {
        const res = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, content, subjectId, topicId }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          setNotes((prev) => [data, ...prev]);
          setIsModalOpen(false);
        } else {
          setModalError(
            sanitizeNoteClientError(
              data?.error,
              "Unable to create note right now. Please try again."
            )
          );
        }
      }
    } catch {
      setModalError("Network error while saving note. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteNote = async () => {
    if (!noteToDelete || deletingNote) return;

    const target = noteToDelete;
    setDeletingNote(true);
    setNoteError(null);
    try {
      const res = await fetch(`/api/notes/${encodeURIComponent(target.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setNoteError("Unable to delete note right now. Please try again.");
        setNoteToDelete(null);
        return;
      }

      setNotes((prev) => prev.filter((n) => n.id !== target.id));
      if (summaryNote?.id === target.id) {
        setSummaryNote(null);
      }
      setNoteToDelete(null);
    } catch {
      setNoteError("Unable to delete note right now. Please try again.");
      setNoteToDelete(null);
    } finally {
      setDeletingNote(false);
    }
  };

  const [modelId, setModelId] = useState("fast");

  const handleSummarize = async (note: Note, customModelId?: string) => {
    const activeModelId = customModelId || modelId;
    setSummaryNote(note);
    setSummaryResult(null);
    setAiError(null);
    setSummarizing(true);

    try {
      const res = await fetch("/api/ai/summarize-note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId: note.id,
          content: note.content,
          modelId: activeModelId,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setAiError(
          res.status === 403 && data?.error
            ? sanitizeNoteClientError(
                data.error,
                "Unable to summarize note right now. Please try again."
              )
            : "Unable to summarize note right now. Please try again."
        );
        return;
      }

      setSummaryResult(data);
      // Synchronize updated summary and keyConcepts into local notes list state
      setNotes((prev) =>
        prev.map((n) =>
          n.id === note.id
            ? {
                ...n,
                summary: data.summary || n.summary,
                keyConcepts: Array.isArray(data.keyConcepts)
                  ? JSON.stringify(data.keyConcepts)
                  : n.keyConcepts,
              }
            : n
        )
      );
      refreshSubscription?.();
    } catch {
      setAiError("Network error generating note summary.");
    } finally {
      setSummarizing(false);
    }
  };

  const activeSubjectTopics =
    subjects.find((s) => s.id === subjectId)?.topics || [];

  return (
    <div>
      <PageHeader
        title="Study Notes"
        description="Organize coursework notes, generate AI summaries, and extract key exam concepts."
      >
        <Button onClick={openCreateModal} className="gap-2">
          <span className="material-symbols-outlined text-sm">add</span>
          New Note
        </Button>
      </PageHeader>

      {/* Filter & Search Bar */}
      {noteError && (
        <Card className="p-3 mb-4 border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex justify-between items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">warning</span>
            <span>{noteError}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoteError(null)}
            className="text-xs underline hover:no-underline"
          >
            Dismiss
          </button>
        </Card>
      )}

      <div className="flex flex-wrap gap-4 mb-6 items-center justify-between">
        <div className="flex flex-wrap gap-3 items-center flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes..."
            className="bg-card border border-border rounded-lg px-3.5 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary min-w-0 w-full sm:w-auto sm:min-w-[240px]"
          />

          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <Card className="p-12 text-center bg-card border-border">
          <span className="material-symbols-outlined text-4xl text-muted-foreground mb-2">
            edit_note
          </span>
          <h3 className="text-label-lg font-bold mb-1">No notes found</h3>
          <p className="text-body-sm text-muted-foreground max-w-sm mx-auto mb-4">
            Create your first study note to organize concepts and generate AI summaries.
          </p>
          <Button onClick={openCreateModal} variant="secondary" size="sm">
            Create Note
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((note) => {
            const subject = subjects.find((s) => s.id === note.subjectId);
            return (
              <Card
                key={note.id}
                className="p-4 bg-card border-border flex flex-col justify-between hover:border-primary/40 transition-colors"
              >
                <div>
                  <div className="flex justify-between items-start mb-2 gap-2">
                    <h3 className="text-label-md font-bold text-foreground line-clamp-1">
                      {note.title}
                    </h3>
                    {subject && (
                      <span className="text-[10px] bg-surface-1 border border-border px-2 py-0.5 rounded text-muted-foreground shrink-0">
                        {subject.name}
                      </span>
                    )}
                  </div>
                  <p className="text-body-sm text-muted-foreground line-clamp-4 whitespace-pre-wrap mb-4">
                    {note.content || "Empty note content..."}
                  </p>
                </div>

                <div className="pt-3 border-t border-border flex justify-between items-center text-xs">
                  <button
                    onClick={() => handleSummarize(note)}
                    className="text-primary font-medium hover:underline flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-sm">auto_awesome</span>
                    Summarize
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditModal(note)}
                      className="text-muted-foreground hover:text-foreground p-1"
                    >
                      <span className="material-symbols-outlined text-sm">edit</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete note"
                      onClick={() => {
                        setNoteError(null);
                        setNoteToDelete(note);
                      }}
                      className="text-muted-foreground hover:text-destructive p-1"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Note Editor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-xl p-6 bg-card border-border shadow-2xl">
            <h2 className="text-label-lg font-bold mb-4">
              {editingNote ? "Edit Note" : "Create New Note"}
            </h2>

            {modalError && (
              <div className="mb-4 p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-base">warning</span>
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-label-sm text-muted-foreground block mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Note title..."
                  className="w-full bg-background border border-border rounded-lg px-3.5 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-label-sm text-muted-foreground block mb-1">Subject</label>
                  <select
                    value={subjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setTopicId("");
                    }}
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">None</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-label-sm text-muted-foreground block mb-1">Topic</label>
                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    disabled={!subjectId}
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                  >
                    <option value="">None</option>
                    {activeSubjectTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-label-sm text-muted-foreground block mb-1">Content</label>
                <textarea
                  rows={8}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your note content here..."
                  className="w-full bg-background border border-border rounded-lg p-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? "Saving..." : "Save Note"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* AI Summary Drawer / Modal */}
      {summaryNote && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-lg p-6 bg-card border-border shadow-2xl space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-border">
              <h2 className="text-label-lg font-bold flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">auto_awesome</span>
                AI Note Summary
              </h2>
              <button
                onClick={() => setSummaryNote(null)}
                className="text-muted-foreground hover:text-foreground text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-label-sm text-muted-foreground font-semibold">
              Note: &quot;{summaryNote.title}&quot;
            </p>

            <AIModelSelector
              selectedModelId={modelId}
              onModelChange={(newModelId) => {
                setModelId(newModelId);
                if (summaryNote) {
                  handleSummarize(summaryNote, newModelId);
                }
              }}
            />

            {summarizing && (
              <div className="py-8 text-center text-body-sm text-muted-foreground flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                Analyzing note text and extracting concepts...
              </div>
            )}

            {aiError && (
              <Card className="p-3 border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-base">warning</span>
                <span>{aiError}</span>
              </Card>
            )}

            {summaryResult && (
              <div className="space-y-4 text-body-sm">
                <div>
                  <h4 className="font-bold text-foreground mb-1 text-label-sm">Summary</h4>
                  <p className="text-muted-foreground leading-relaxed">{summaryResult.summary}</p>
                </div>

                {Array.isArray(summaryResult.keyConcepts) && summaryResult.keyConcepts.length > 0 && (
                  <div>
                    <h4 className="font-bold text-foreground mb-1 text-label-sm">Key Concepts</h4>
                    <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                      {summaryResult.keyConcepts.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 flex justify-between items-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => summaryNote && handleSummarize(summaryNote)}
                disabled={summarizing}
                className="gap-1.5 text-xs"
              >
                <span className="material-symbols-outlined text-sm">refresh</span>
                Regenerate
              </Button>
              <Button variant="secondary" onClick={() => setSummaryNote(null)}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(noteToDelete)}
        title={noteToDelete ? `Delete note '${noteToDelete.title}'?` : "Delete note?"}
        description="This will permanently delete this study note and its AI summary."
        loading={deletingNote}
        onClose={() => {
          if (!deletingNote) setNoteToDelete(null);
        }}
        onConfirm={confirmDeleteNote}
      />
    </div>
  );
}
