import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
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
    [decks, subjects, notes] = await Promise.all([
      prisma.flashcardDeck.findMany({
        where: { userId: user.id },
        include: {
          cards: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      }),
      prisma.note.findMany({
        where: { userId: user.id },
        select: { id: true, title: true },
        orderBy: { title: "asc" },
        take: 100,
      }),
    ]);
  } catch (err) {
    console.warn("FlashcardsPage: Parallel query failed:", err);
  }

  return <FlashcardsClient initialDecks={decks} subjects={subjects} notes={notes} />;
}
