import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { NotesClient } from "./notes-client";

export default async function NotesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let notes: any[] = [];
  let subjects: any[] = [];

  if (user) {
    try {
      const [dbNotes, dbSubjects] = await Promise.all([
        prisma.note.findMany({
          where: { userId: user.id },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.subject.findMany({
          where: { userId: user.id },
          include: { topics: true },
          orderBy: { name: "asc" },
        }),
      ]);
      notes = dbNotes;
      subjects = dbSubjects;
    } catch (err) {
      console.warn("NotesPage: Parallel query failed:", err);
    }
  }

  return <NotesClient initialNotes={notes} subjects={subjects} />;
}
