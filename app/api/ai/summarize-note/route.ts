import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { noteId, content } = await request.json();

    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json(
        { error: "Note content is required." },
        { status: 400 }
      );
    }

    const provider = getAIProvider();
    const result = await provider.generateNoteSummary(content);

    // If noteId provided, update Note model
    if (noteId) {
      const existing = await prisma.note.findFirst({
        where: { id: noteId, userId: user.id },
      });
      if (existing) {
        await prisma.note.update({
          where: { id: noteId },
          data: {
            summary: result.summary,
            keyConcepts: JSON.stringify(result.keyConcepts),
          },
        });
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AIProviderError) {
      const status = error.code === "ANTHROPIC_API_KEY_MISSING" ? 503 : 500;
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status }
      );
    }
    return NextResponse.json(
      { error: "Failed to summarize note." },
      { status: 500 }
    );
  }
}
