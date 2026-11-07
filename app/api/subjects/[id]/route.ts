import { NextResponse } from "next/server";
import {
  deleteFirebaseSubjectForApi,
  resolveSubjectApiBackend,
  updateFirebaseSubjectForApi,
} from "@/lib/firebase/subject-data";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const backend = await resolveSubjectApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = params;
    const { name, examDate } = await request.json();

    const updateData: Record<string, unknown> = {};
    const firebaseUpdate: { name?: string; examDate?: Date } = {};
    if (name && typeof name === "string" && name.trim()) {
      const trimmedName = name.trim();
      updateData.name = trimmedName;
      firebaseUpdate.name = trimmedName;
    }
    if (examDate) {
      const parsedExamDate = new Date(examDate);
      updateData.examDate = parsedExamDate;
      firebaseUpdate.examDate = parsedExamDate;
    }

    if (backend.kind === "firebase") {
      const updated = await updateFirebaseSubjectForApi(
        backend.context,
        id,
        firebaseUpdate
      );
      if (!updated) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
      return NextResponse.json(updated);
    }

    const existing = await prisma.subject.findFirst({
      where: { id, userId: backend.userId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    const updated = await prisma.subject.update({
      where: { id },
      data: updateData,
      include: { topics: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating subject:", error);
    return NextResponse.json(
      { error: "Failed to update subject" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const backend = await resolveSubjectApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = params;

    if (backend.kind === "firebase") {
      const deleted = await deleteFirebaseSubjectForApi(backend.context, id);
      if (!deleted) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    const existing = await prisma.subject.findFirst({
      where: { id, userId: backend.userId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    await prisma.subject.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting subject:", error);
    return NextResponse.json(
      { error: "Failed to delete subject" },
      { status: 500 }
    );
  }
}