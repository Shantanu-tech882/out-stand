import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getFirebaseNotesForApi, resolveNotesApiBackend } from "@/lib/firebase/note-data";
import { getFirebaseSubjectsForApi, resolveSubjectApiBackend } from "@/lib/firebase/subject-data";
import { NotesClient } from "./notes-client";

export default async function NotesPage() {
  const [notesBackend, subjectsBackend] = await Promise.all([
    resolveNotesApiBackend(),
    resolveSubjectApiBackend(),
  ]);

  if (notesBackend.kind === "unauthorized") {
    redirect("/login");
  }

  let notes: any[] = [];
  let subjects: any[] = [];
  try {
    const notesRequest = notesBackend.kind === "firebase"
      ? getFirebaseNotesForApi(notesBackend.context)
      : prisma.note.findMany({
          where: { userId: notesBackend.userId },
          orderBy: { updatedAt: "desc" },
          take: 100,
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
    [notes, subjects] = await Promise.all([notesRequest, subjectsRequest]);
  } catch (err) {
    console.warn("NotesPage: Parallel query failed:", err);
  }
  return <NotesClient initialNotes={notes} subjects={subjects} />;
}
