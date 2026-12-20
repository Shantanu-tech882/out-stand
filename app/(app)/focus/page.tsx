import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  buildActiveSubjectTaskIndex,
  isStudyTaskLinkedToActiveSubject,
} from "@/lib/study/study-task-cleanup";
import { FocusClient } from "./focus-client";

interface FocusPageProps {
  searchParams?: Promise<{
    taskId?: string;
    [key: string]: string | string[] | undefined;
  }>;
}

export default async function FocusPage({ searchParams }: FocusPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch active subjects and incomplete study tasks in parallel
  const [subjects, rawTasks] = await Promise.all([
    prisma.subject.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        name: true,
        topics: { select: { id: true } },
      },
    }),
    prisma.studyTask.findMany({
      where: {
        plan: { userId: user.id, isActive: true },
        completed: false,
      },
      orderBy: { date: "asc" },
      select: {
        id: true,
        subjectId: true,
        topicId: true,
        title: true,
        subjectName: true,
        durationMinutes: true,
        completed: true,
        date: true,
      },
    }),
  ]);

  const activeSubjectIndex = buildActiveSubjectTaskIndex(subjects);
  const tasks = rawTasks.filter((t) =>
    isStudyTaskLinkedToActiveSubject(t, activeSubjectIndex)
  );

  // If a specific taskId was passed in query params, include it if owned and still linked to an active subject
  let allTasks = tasks;
  if (resolvedSearchParams?.taskId && !tasks.some((t) => t.id === resolvedSearchParams.taskId)) {
    const specificTask = await prisma.studyTask.findFirst({
      where: {
        id: resolvedSearchParams.taskId,
        plan: { userId: user.id },
      },
      select: {
        id: true,
        subjectId: true,
        topicId: true,
        title: true,
        subjectName: true,
        durationMinutes: true,
        completed: true,
        date: true,
      },
    });
    if (
      specificTask &&
      isStudyTaskLinkedToActiveSubject(specificTask, activeSubjectIndex)
    ) {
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
      initialTaskId={resolvedSearchParams?.taskId || ""}
    />
  );
}
