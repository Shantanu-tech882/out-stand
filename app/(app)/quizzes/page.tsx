import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  getFirebaseQuizzesForApi,
  resolveQuizApiBackend,
} from "@/lib/firebase/quiz-data";
import {
  getFirebaseSubjectsForApi,
  resolveSubjectApiBackend,
} from "@/lib/firebase/subject-data";
import {
  getFirebaseNotesForApi,
  resolveNotesApiBackend,
} from "@/lib/firebase/note-data";
import { QuizzesClient } from "./quizzes-client";

export default async function QuizzesPage() {
  const [quizzesBackend, subjectsBackend, notesBackend] = await Promise.all([
    resolveQuizApiBackend(),
    resolveSubjectApiBackend(),
    resolveNotesApiBackend(),
  ]);

  if (quizzesBackend.kind === "unauthorized") {
    redirect("/login");
  }

  let quizzes: any[] = [];
  let subjects: any[] = [];
  let notes: any[] = [];

  try {
    const quizzesRequest = quizzesBackend.kind === "firebase"
      ? getFirebaseQuizzesForApi(quizzesBackend.context)
      : prisma.quiz.findMany({
          where: { userId: quizzesBackend.userId },
          include: {
            questions: true,
            attempts: {
              orderBy: { createdAt: "desc" },
              take: 1,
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

    [quizzes, subjects, notes] = await Promise.all([
      quizzesRequest,
      subjectsRequest,
      notesRequest,
    ]);
  } catch (err) {
    console.warn("QuizzesPage: Parallel query failed:", err);
  }

  return <QuizzesClient initialQuizzes={quizzes} subjects={subjects} notes={notes} />;
}
