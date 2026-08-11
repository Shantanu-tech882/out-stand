import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { FocusClient } from "./focus-client";

export default async function FocusPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const now = new Date();
  const startOfDay = new Date(now.toISOString().split("T")[0] + "T00:00:00.000Z");

  const todayTasks = user
    ? await prisma.studyTask.findMany({
        where: {
          plan: { userId: user.id },
          date: { gte: startOfDay },
        },
        orderBy: { date: "asc" },
      })
    : [];

  return <FocusClient todayTasks={todayTasks} />;
}
