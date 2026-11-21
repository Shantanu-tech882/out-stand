import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { FocusClient } from "./focus-client";

interface FocusPageProps {
  searchParams?: {
    taskId?: string;
    [key: string]: string | string[] | undefined;
  };
}

export default async function FocusPage({ searchParams }: FocusPageProps) {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch incomplete study tasks for the user's study plan
  const tasks = await prisma.studyTask.findMany({
    where: {
      plan: { userId: user.id },
      completed: false,
    },
    orderBy: { date: "asc" },
    select: {
      id: true,
      title: true,
      subjectName: true,
      durationMinutes: true,
      completed: true,
      date: true,
    },
  });

  // If a specific taskId was passed in query params, include it even if already completed
  let allTasks = tasks;
  if (searchParams?.taskId && !tasks.some((t) => t.id === searchParams.taskId)) {
    const specificTask = await prisma.studyTask.findUnique({
      where: { id: searchParams.taskId },
      select: {
        id: true,
        title: true,
        subjectName: true,
        durationMinutes: true,
        completed: true,
        date: true,
      },
    });
    if (specificTask) {
      allTasks = [specificTask, ...tasks];
    }
  }

  const serializedTasks = allTasks.map((t) => ({
    id: t.id,
    title: t.title,
    subjectName: t.subjectName,
    durationMinutes: t.durationMinutes,
    completed: t.completed,
    scheduledDate: t.date.toISOString(),
  }));

  return (
    <FocusClient
      tasks={serializedTasks}
      todayTasks={serializedTasks}
      initialTaskId={searchParams?.taskId || ""}
    />
  );
}
