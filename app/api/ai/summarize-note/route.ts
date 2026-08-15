import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";
import { validateAndReserveCredit, recordUsage } from "@/lib/ai/credit-engine";

export async function POST(request: Request) {
  let userId = "";
  let modelId = "smartstudy-fast";

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    userId = user.id;
    const body = await request.json();
    const { noteId, content, modelId: requestedModelId } = body;
    if (requestedModelId) modelId = requestedModelId;

    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json(
        { error: "Note content is required." },
        { status: 400 }
      );
    }

    // Entitlement & Credit Check
    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email);
    if (!creditCheck.allowed) {
      await recordUsage({
        userId,
        modelId: creditCheck.modelDef.id,
        feature: "SUMMARY",
        creditsUsed: 0,
        status: "INSUFFICIENT_CREDITS",
        errorMessage: creditCheck.errorMessage,
      });
      return NextResponse.json(
        { error: creditCheck.errorMessage, code: creditCheck.errorCode },
        { status: 403 }
      );
    }

    const provider = getAIProvider(modelId);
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

    // Record successful usage
    await recordUsage({
      userId,
      modelId: creditCheck.modelDef.id,
      feature: "SUMMARY",
      creditsUsed: creditCheck.modelDef.creditCost,
      status: "SUCCESS",
    });

    return NextResponse.json(result);
  } catch (error) {
    if (userId) {
      await recordUsage({
        userId,
        modelId,
        feature: "SUMMARY",
        creditsUsed: 0,
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Request failed",
      });
    }

    if (error instanceof AIProviderError) {
      const isMissingKey =
        error.code === "ANTHROPIC_API_KEY_MISSING" ||
        error.code === "NVIDIA_API_KEY_MISSING" ||
        error.code === "GEMINI_API_KEY_MISSING";
      const status = isMissingKey ? 503 : 500;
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
