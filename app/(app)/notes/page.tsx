import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { NotesClient } from "./notes-client";

export default async function NotesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const notes = user
    ? await prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
      })
    : [];

  const subjects = user
    ? await prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      })
    : [];

  return <NotesClient initialNotes={notes} subjects={subjects} />;
}
