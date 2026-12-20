import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { NotesClient } from "./notes-client";

export default async function NotesPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  let notes: any[] = [];
  let subjects: any[] = [];
  try {
    [notes, subjects] = await Promise.all([
      prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      }),
    ]);
  } catch (err) {
    console.warn("NotesPage: Parallel query failed:", err);
  }
  return <NotesClient initialNotes={notes} subjects={subjects} />;
}
