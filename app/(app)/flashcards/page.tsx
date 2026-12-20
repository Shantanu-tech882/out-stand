import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getRequestSubjectsWithTopics } from "@/lib/services/request-cache";
import { FlashcardsClient } from "./flashcards-client";

export default async function FlashcardsPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  let decks: any[] = [];
  let subjects: any[] = [];
  let notes: any[] = [];

  try {
    const [loadedDecks, loadedSubjects, loadedNotes] = await Promise.all([
      prisma.flashcardDeck.findMany({
        where: { userId: user.id },
        include: {
          cards: {
            select: {
              id: true,
              front: true,
              back: true,
              reviewStage: true,
              nextReviewAt: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      getRequestSubjectsWithTopics(user.id),
      prisma.note.findMany({
        where: { userId: user.id },
        select: { id: true, title: true },
        orderBy: { title: "asc" },
        take: 100,
      }),
    ]);
    decks = loadedDecks;
    subjects = [...loadedSubjects].sort((a, b) => a.name.localeCompare(b.name));
    notes = loadedNotes;
  } catch (err) {
    console.warn("FlashcardsPage: Parallel query failed:", err);
  }

  return <FlashcardsClient initialDecks={decks} subjects={subjects} notes={notes} />;
}
