import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getRequestSubjectsWithTopics } from "@/lib/services/request-cache";
import { NotesClient } from "./notes-client";

export default async function NotesPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  let notes: any[] = [];
  let subjects: any[] = [];
  let rawSubjects: any[] = [];
  try {
    [notes, rawSubjects] = await Promise.all([
      prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      getRequestSubjectsWithTopics(user.id),
    ]);
    subjects = [...rawSubjects].sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.warn("NotesPage: Parallel query failed:", err);
  }
  return <NotesClient initialNotes={notes} subjects={subjects} />;
}
