import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { TutorClient } from "./tutor-client";

export default async function TutorPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const subjects = user
    ? await prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      })
    : [];

  const subscription = user ? await getUserSubscription(user.id) : null;

  return <TutorClient initialSubjects={subjects} initialSubscription={subscription} />;
}
