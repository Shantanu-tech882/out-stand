import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  getFirebaseFlashcardDecksForApi,
  resolveFlashcardApiBackend,
} from "@/lib/firebase/flashcard-data";
import {
  getFirebaseSubjectsForApi,
  resolveSubjectApiBackend,
} from "@/lib/firebase/subject-data";
import {
  getFirebaseNotesForApi,
  resolveNotesApiBackend,
} from "@/lib/firebase/note-data";
import { FlashcardsClient } from "./flashcards-client";

export default async function FlashcardsPage() {
  const [flashcardsBackend, subjectsBackend, notesBackend] = await Promise.all([
    resolveFlashcardApiBackend(),
    resolveSubjectApiBackend(),
    resolveNotesApiBackend(),
  ]);

  if (flashcardsBackend.kind === "unauthorized") {
    redirect("/login");
  }

  let decks: any[] = [];
  let subjects: any[] = [];
  let notes: any[] = [];

  try {
    const decksRequest = flashcardsBackend.kind === "firebase"
      ? getFirebaseFlashcardDecksForApi(flashcardsBackend.context)
      : prisma.flashcardDeck.findMany({
          where: { userId: flashcardsBackend.userId },
          include: {
            cards: {
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        });

    const subjectsRequest = subjectsBackend.kind === "firebase"
      ? getFirebaseSubjectsForApi(subjectsBackend.context)
      : subjectsBackend.kind === "prisma"
        ? prisma.subject.findMany({
            where: { userId: subjectsBackend.userId },
            include: { topics: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]);

    const notesRequest = notesBackend.kind === "firebase"
      ? getFirebaseNotesForApi(notesBackend.context)
      : notesBackend.kind === "prisma"
        ? prisma.note.findMany({
            where: { userId: notesBackend.userId },
            select: { id: true, title: true },
            orderBy: { title: "asc" },
            take: 100,
          })
        : Promise.resolve([]);

    [decks, subjects, notes] = await Promise.all([
      decksRequest,
      subjectsRequest,
      notesRequest,
    ]);
  } catch (err) {
    console.warn("FlashcardsPage: Parallel query failed:", err);
  }

  return <FlashcardsClient initialDecks={decks} subjects={subjects} notes={notes} />;
}
