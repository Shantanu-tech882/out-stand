"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface Topic {
  id: string;
  name: string;
}

interface Subject {
  id: string;
  name: string;
  topics: Topic[];
}

interface Message {
  sender: "user" | "tutor";
  text: string;
  time: string;
}

export function TutorClient({ initialSubjects }: { initialSubjects: Subject[] }) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");
  const [mode, setMode] = useState<"beginner" | "intermediate" | "advanced">("intermediate");

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: "tutor",
      text: "Hello! I'm your AI Study Tutor. Select a subject and topic, choose your preferred explanation depth, and ask me anything about your coursework!",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const activeSubject = initialSubjects.find((s) => s.id === selectedSubjectId);
  const activeTopics = activeSubject?.topics || [];
  const activeTopic = activeTopics.find((t) => t.id === selectedTopicId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput("");
    setErrorMsg(null);

    const newMsg: Message = {
      sender: "user",
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setLoading(true);

    const apiMessages = messages
      .concat(newMsg)
      .map((m) => ({ role: m.sender === "user" ? ("user" as const) : ("assistant" as const), content: m.text }));

    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          subjectName: activeSubject?.name,
          topicName: activeTopic?.name,
          mode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          setErrorMsg(data.error || "AI Tutor is currently offline (Missing ANTHROPIC_API_KEY).");
        } else {
          setErrorMsg(data.error || "Failed to communicate with AI Tutor.");
        }
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: "tutor",
          text: data.reply,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch {
      setErrorMsg("An unexpected network error occurred while reaching the AI Tutor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      <PageHeader
        title="AI Study Tutor"
        description="Interactive context-aware academic assistant tailored to your syllabus."
      />

      {/* Controls Bar */}
      <Card className="p-4 mb-4 flex flex-wrap gap-4 items-center justify-between bg-card border-border">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Subject Dropdown */}
          <div>
            <label className="text-label-sm text-muted-foreground block mb-1">Subject</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setSelectedTopicId("");
              }}
              className="bg-background border border-border rounded-lg px-3 py-1.5 text-label-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">All Subjects</option>
              {initialSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Topic Dropdown */}
          <div>
            <label className="text-label-sm text-muted-foreground block mb-1">Topic</label>
            <select
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              disabled={!selectedSubjectId}
              className="bg-background border border-border rounded-lg px-3 py-1.5 text-label-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            >
              <option value="">All Topics</option>
              {activeTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Explanation Mode Selector */}
        <div>
          <label className="text-label-sm text-muted-foreground block mb-1">Explanation Depth</label>
          <div className="flex bg-surface-1 p-1 rounded-lg border border-border">
            {(["beginner", "intermediate", "advanced"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors capitalize ${
                  mode === m
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Error / Notice Banner */}
      {errorMsg && (
        <Card className="p-3 mb-4 border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-lg">warning</span>
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-xs underline hover:no-underline">
            Dismiss
          </button>
        </Card>
      )}

      {/* Chat Messages Stream */}
      <Card className="flex-1 p-4 mb-4 overflow-y-auto flex flex-col gap-4 bg-background border-border">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex gap-3 max-w-[80%] ${
              m.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                m.sender === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-1 border border-border text-foreground"
              }`}
            >
              <span className="material-symbols-outlined text-sm">
                {m.sender === "user" ? "person" : "psychology"}
              </span>
            </div>

            <div>
              <div
                className={`p-3.5 rounded-2xl text-body-sm leading-relaxed whitespace-pre-wrap ${
                  m.sender === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-none"
                    : "bg-card border border-border text-foreground rounded-tl-none"
                }`}
              >
                {m.text}
              </div>
              <span className="text-[10px] text-muted-foreground mt-1 block px-1">
                {m.time}
              </span>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 max-w-[80%] mr-auto">
            <div className="w-8 h-8 rounded-full bg-surface-1 border border-border text-foreground flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-sm animate-pulse">psychology</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-card border border-border text-muted-foreground text-body-sm flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
              Tutor is formulating response...
            </div>
          </div>
        )}
      </Card>

      {/* Input Form */}
      <form onSubmit={handleSend} className="flex gap-2 shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your study question or request an explanation..."
          className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-body-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <Button type="submit" disabled={!input.trim() || loading} className="px-6 gap-2">
          <span>Send</span>
          <span className="material-symbols-outlined text-sm">send</span>
        </Button>
      </form>
    </div>
  );
}
