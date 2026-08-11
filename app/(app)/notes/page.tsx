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
      notes = await prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      });
    } catch (err) {
      console.warn("NotesPage: Note table query failed:", err);
    }

    try {
      subjects = await prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      });
    } catch (err) {
      console.warn("NotesPage: Subject table query failed:", err);
    }
  }

  return <NotesClient initialNotes={notes} subjects={subjects} />;
}
