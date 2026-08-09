import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { taskId, targetDate } = await request.json();

    if (!taskId || !targetDate) {
      return NextResponse.json(
        { error: "Task ID and targetDate are required" },
        { status: 400 }
      );
    }

    // 1. Verify Task Ownership
    const task = await prisma.studyTask.findUnique({
      where: { id: taskId },
      include: { plan: true },
    });

    if (!task || task.plan.userId !== user.id) {
      return NextResponse.json(
        { error: "Task not found or access denied" },
        { status: 404 }
      );
    }

    // 2. Compute Target Date
    const now = new Date();
    let newDate: Date;

    if (targetDate === "today") {
      newDate = new Date(now.toISOString().split("T")[0] + "T00:00:00.000Z");
    } else if (targetDate === "tomorrow") {
      const tmrw = new Date(now.getTime() + 86400000);
      newDate = new Date(tmrw.toISOString().split("T")[0] + "T00:00:00.000Z");
    } else if (typeof targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      newDate = new Date(targetDate + "T00:00:00.000Z");
    } else {
      return NextResponse.json(
        { error: "Invalid target date format. Use 'today', 'tomorrow', or 'YYYY-MM-DD'" },
        { status: 400 }
      );
    }

    // 3. Update Task Date
    const updatedTask = await prisma.studyTask.update({
      where: { id: taskId },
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
