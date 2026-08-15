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
      const [dbDecks, dbSubjects, dbNotes] = await Promise.all([
        prisma.flashcardDeck.findMany({
          where: { userId: user.id },
          include: {
            cards: {
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.subject.findMany({
          where: { userId: user.id },
          include: { topics: true },
          orderBy: { name: "asc" },
        }),
        prisma.note.findMany({
          where: { userId: user.id },
          orderBy: { title: "asc" },
        }),
      ]);
      decks = dbDecks;
      subjects = dbSubjects;
      notes = dbNotes;
    } catch (err) {
      console.warn("FlashcardsPage: Parallel query failed:", err);
    }
  }

  return <FlashcardsClient initialDecks={decks} subjects={subjects} notes={notes} />;
}
