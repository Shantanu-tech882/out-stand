import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { FlashcardsClient } from "./flashcards-client";

export default async function FlashcardsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const decks = user
    ? await prisma.flashcardDeck.findMany({
        where: { userId: user.id },
        include: {
          cards: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const subjects = user
    ? await prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      })
    : [];

  const notes = user
    ? await prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { title: "asc" },
      })
    : [];

  return <FlashcardsClient initialDecks={decks} subjects={subjects} notes={notes} />;
}
