import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { FocusClient } from "./focus-client";

export default async function FocusPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const now = new Date();
  const startOfDay = new Date(now.toISOString().split("T")[0] + "T00:00:00.000Z");

  const todayTasks = await prisma.studyTask.findMany({
    where: {
      plan: { userId: user.id },
      date: { gte: startOfDay },
    },
    orderBy: { date: "asc" },
  });

  return <FocusClient todayTasks={todayTasks} />;
}
