import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { FlashcardsClient } from "./flashcards-client";

export default async function FlashcardsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let decks: any[] = [];
  let subjects: any[] = [];
  let notes: any[] = [];

  if (user) {
    try {
      decks = await prisma.flashcardDeck.findMany({
        where: { userId: user.id },
        include: {
          cards: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    } catch (err) {
      console.warn("FlashcardsPage: FlashcardDeck table query failed:", err);
    }

    try {
      subjects = await prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      });
    } catch (err) {
      console.warn("FlashcardsPage: Subject table query failed:", err);
    }

    try {
      notes = await prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { title: "asc" },
      });
    } catch (err) {
      console.warn("FlashcardsPage: Note table query failed:", err);
    }
  }

  return <FlashcardsClient initialDecks={decks} subjects={subjects} notes={notes} />;
}
