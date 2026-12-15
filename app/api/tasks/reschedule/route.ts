import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import {
  parseJsonObject,
  parseValidDateInput,
} from "@/lib/validations/api-requests";

export async function PATCH(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { taskId, targetDate } = parsedBody.data;

    if (typeof taskId !== "string" || !taskId.trim() || !targetDate) {
      return NextResponse.json(
        { error: "Task ID and targetDate are required" },
        { status: 400 }
      );
    }
    const cleanTaskId = taskId.trim();

    // 1. Validate Target Date before DB lookup (reject calendar rollovers like "2026-02-31")
    const now = new Date();
    let newDate: Date | null = null;

    if (targetDate === "today") {
      newDate = new Date(now.toISOString().split("T")[0] + "T00:00:00.000Z");
    } else if (targetDate === "tomorrow") {
      const tmrw = new Date(now.getTime() + 86400000);
      newDate = new Date(tmrw.toISOString().split("T")[0] + "T00:00:00.000Z");
    } else if (typeof targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      newDate = parseValidDateInput(targetDate);
    }

    if (!newDate) {
      return NextResponse.json(
        { error: "Invalid target date format. Use 'today', 'tomorrow', or a valid 'YYYY-MM-DD'" },
        { status: 400 }
      );
    }

    // 2. Verify Task Ownership
    const task = await prisma.studyTask.findUnique({
      where: { id: cleanTaskId },
      include: { plan: true },
    });

    if (!task || task.plan.userId !== user.id) {
      return NextResponse.json(
        { error: "Task not found or access denied" },
        { status: 404 }
      );
    }

    // 3. Update Task Date
    const updatedTask = await prisma.studyTask.update({
      where: { id: cleanTaskId },
      data: { date: newDate },
    });

    return NextResponse.json({
      success: true,
      task: {
        id: updatedTask.id,
        date: updatedTask.date.toISOString().split("T")[0],
      },
    });
  } catch (error) {
    console.error("Error rescheduling study task:", error);
    return NextResponse.json(
      { error: "Failed to reschedule study task" },
      { status: 500 }
    );
  }
}
