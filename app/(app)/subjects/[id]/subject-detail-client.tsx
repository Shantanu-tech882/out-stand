"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface TopicItem {
  id: string;
  name: string;
  confidence: number;
  status: "PENDING" | "WEAK" | "COMPLETED";
}

interface SubjectDetailClientProps {
  subjectId: string;
  initialTopics: TopicItem[];
}

const CONFIDENCE_DESCRIPTIONS: Record<number, string> = {
  1: "1 — Don't know this yet",
  2: "2 — Struggle with it",
  3: "3 — Understand the basics",
  4: "4 — Comfortable",
  5: "5 — Know it well",
};

export function SubjectDetailClient({
  subjectId,
  initialTopics,
}: SubjectDetailClientProps) {
  const [topics, setTopics] = useState<TopicItem[]>(initialTopics);
  const [newTopicName, setNewTopicName] = useState("");
  const [newConfidence, setNewConfidence] = useState(3);
  const [loading, setLoading] = useState(false);

  // Add topic
  const handleAddTopic = async () => {
    if (!newTopicName.trim()) return;
    setLoading(true);

    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          name: newTopicName.trim(),
          confidence: newConfidence,
        }),
      });

      if (res.ok) {
        const created = await res.json();
        setTopics([...topics, created]);
        setNewTopicName("");
        setNewConfidence(3);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Update confidence rating
  const handleConfidenceChange = async (id: string, confidence: number) => {
    try {
      const res = await fetch("/api/topics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, confidence }),
      });

      if (res.ok) {
        const updated = await res.json();
        setTopics(
          topics.map((t) =>
            t.id === id
              ? {
                  ...t,
                  confidence: updated.confidence,
                  status: updated.status,
                }
              : t
          )
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Toggle status
  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const topic = topics.find((t) => t.id === id);
    const nextStatus =
      currentStatus === "COMPLETED"
        ? topic && topic.confidence <= 2
          ? "WEAK"
          : "PENDING"
        : "COMPLETED";

    try {
      const res = await fetch("/api/topics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });

      if (res.ok) {
        setTopics(
          topics.map((t) => (t.id === id ? { ...t, status: nextStatus } : t))
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Delete topic
  const handleDeleteTopic = async (id: string) => {
    try {
      const res = await fetch(`/api/topics?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setTopics(topics.filter((t) => t.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Topic Card */}
      <Card className="p-6">
        <h3 className="text-headline-md font-semibold text-foreground mb-4">
          Add Syllabus Topic
        </h3>
        <div className="space-y-4">
          <input
            type="text"
            placeholder="e.g. Binary Search Trees, Matrix Multiplication"
            value={newTopicName}
            onChange={(e) => setNewTopicName(e.target.value)}
            className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />

          <div>
            <label className="block text-label-sm text-muted-foreground mb-1">
              Confidence Rating: {newConfidence}/5
            </label>
            <input
              type="range"
              min="1"
              max="5"
              value={newConfidence}
              onChange={(e) => setNewConfidence(Number(e.target.value))}
              className="w-full accent-primary"
            />
            <p className="text-label-sm text-primary">
              {CONFIDENCE_DESCRIPTIONS[newConfidence]}
            </p>
          </div>

          <Button
            onClick={handleAddTopic}
            disabled={!newTopicName.trim() || loading}
          >
            {loading ? "Adding..." : "Add Topic"}
          </Button>
        </div>
      </Card>

      {/* Topics List */}
      <div className="space-y-4">
        <h3 className="text-headline-md font-semibold text-foreground">
          Syllabus Topics ({topics.length})
        </h3>

        {topics.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">
            No topics added to this subject yet. Add a topic above to begin tracking confidence.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {topics.map((topic) => (
              <Card
                key={topic.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  topic.status === "COMPLETED" ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleToggleStatus(topic.id, topic.status)}
                    className="cursor-pointer"
                  >
                    <span
                      className={`material-symbols-outlined text-2xl ${
                        topic.status === "COMPLETED"
                          ? "text-primary"
                          : "text-muted-foreground"
                      }`}
                      style={{
                        fontVariationSettings:
                          topic.status === "COMPLETED"
                            ? "'FILL' 1"
                            : undefined,
                      }}
                    >
                      {topic.status === "COMPLETED"
                        ? "check_circle"
                        : "radio_button_unchecked"}
                    </span>
                  </button>
                  <div>
                    <h4
                      className={`text-body-md font-semibold ${
                        topic.status === "COMPLETED"
                          ? "line-through text-muted-foreground"
                          : "text-foreground"
                      }`}
                    >
                      {topic.name}
                    </h4>
                    <p className="text-label-sm text-muted-foreground">
                      {CONFIDENCE_DESCRIPTIONS[topic.confidence]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="text-label-sm text-muted-foreground mr-1">
                      Confidence:
                    </span>
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => handleConfidenceChange(topic.id, lvl)}
                        className={`w-7 h-7 rounded text-xs font-bold transition-all ${
                          topic.confidence === lvl
                            ? "bg-primary text-primary-foreground"
                            : "bg-surface-0 border border-border text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>

                  <Badge
                    variant={
                      topic.status === "COMPLETED"
                        ? "success"
                        : topic.confidence <= 2
                        ? "high"
                        : "review"
                    }
                  >
                    {topic.status}
                  </Badge>

                  <button
                    onClick={() => handleDeleteTopic(topic.id)}
                    className="text-muted-foreground hover:text-destructive transition-colors p-1"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      delete
                    </span>
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
