import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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
    const { messages, subjectName, topicName, mode, modelId: requestedModelId } = body;
    if (requestedModelId) modelId = requestedModelId;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Messages array is required." },
        { status: 400 }
      );
    }

    // Entitlement & Credit Check
    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email);
    if (!creditCheck.allowed) {
      await recordUsage({
        userId,
        modelId: creditCheck.modelDef.id,
        feature: "TUTOR",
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
    const reply = await provider.generateTutorResponse({
      messages,
      subjectName,
      topicName,
      mode,
    });

    // Record successful usage
    await recordUsage({
      userId,
      modelId: creditCheck.modelDef.id,
      feature: "TUTOR",
      creditsUsed: creditCheck.modelDef.creditCost,
      status: "SUCCESS",
    });

    return NextResponse.json({ reply });
  } catch (error) {
    if (userId) {
      await recordUsage({
        userId,
        modelId,
        feature: "TUTOR",
        creditsUsed: 0, // Failed request does not consume credits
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
      { error: "Failed to generate AI tutor response." },
      { status: 500 }
    );
  }
}
