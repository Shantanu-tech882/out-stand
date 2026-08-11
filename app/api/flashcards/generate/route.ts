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

    const { title, subjectId, topicId, noteId, count = 5 } = await request.json();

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

    const deckTitle =
      title ||
      (topicName ? `${topicName} Deck` : subjectName ? `${subjectName} Deck` : "Revision Deck");

    let cardsData: Array<{ front: string; back: string }> = [];

    const provider = getAIProvider();
    try {
      cardsData = await provider.generateFlashcards({
        subjectName,
        topicName,
        noteContent,
        count,
      });
    } catch (error) {
      if (error instanceof AIProviderError && error.code === "ANTHROPIC_API_KEY_MISSING") {
        return NextResponse.json(
          { error: error.message, code: error.code },
          { status: 503 }
        );
      }
      throw error;
    }

    const deck = await prisma.flashcardDeck.create({
      data: {
        userId: user.id,
        subjectId: subjectId || null,
        topicId: topicId || null,
        title: deckTitle,
        cards: {
          create: cardsData.map((c) => ({
            topicId: topicId || null,
            front: c.front,
            back: c.back,
            reviewStage: 0,
          })),
        },
      },
      include: {
        cards: true,
      },
    });

    return NextResponse.json(deck);
  } catch (error) {
    console.error("Error generating flashcard deck:", error);
    return NextResponse.json(
      { error: "Failed to generate flashcard deck." },
      { status: 500 }
    );
  }
}
