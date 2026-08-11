import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { title, subjectId, topicId, noteId, count = 5, difficulty = "MEDIUM" } =
      await request.json();

    let subjectName = "";
    let topicName = "";
    let noteContent = "";

    if (subjectId) {
      const s = await prisma.subject.findFirst({
        where: { id: subjectId, userId: user.id },
      });
      if (s) subjectName = s.name;
    }

    if (topicId) {
      const t = await prisma.topic.findFirst({
        where: { id: topicId, subject: { userId: user.id } },
      });
      if (t) topicName = t.name;
    }

    if (noteId) {
      const n = await prisma.note.findFirst({
        where: { id: noteId, userId: user.id },
      });
      if (n) noteContent = n.content;
    }

    const quizTitle =
      title ||
      (topicName ? `${topicName} Quiz` : subjectName ? `${subjectName} Quiz` : "Practice Quiz");

    let questionsData: Array<{
      question: string;
      type: string;
      options: string[];
      answer: string;
      explanation: string;
    }> = [];

    const provider = getAIProvider();
    try {
      const aiQuestions = await provider.generateQuiz({
        subjectName,
        topicName,
        noteContent,
        count,
        difficulty,
      });
      questionsData = aiQuestions;
    } catch (error) {
      if (error instanceof AIProviderError && error.code === "ANTHROPIC_API_KEY_MISSING") {
        return NextResponse.json(
          { error: error.message, code: error.code },
          { status: 503 }
        );
      }
      throw error;
    }

    const createdQuiz = await prisma.quiz.create({
      data: {
        userId: user.id,
        subjectId: subjectId || null,
        topicId: topicId || null,
        noteId: noteId || null,
        title: quizTitle,
        difficulty,
        questions: {
          create: questionsData.map((q) => ({
            question: q.question,
            type: q.type || "MCQ",
            options: JSON.stringify(q.options),
            answer: q.answer,
            explanation: q.explanation,
          })),
        },
      },
      include: {
        questions: true,
      },
    });

    return NextResponse.json(createdQuiz);
  } catch (error) {
    console.error("Error generating quiz:", error);
    return NextResponse.json(
      { error: "Failed to generate quiz." },
      { status: 500 }
    );
  }
}
