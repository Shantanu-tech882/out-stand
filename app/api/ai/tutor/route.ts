import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

    const { messages, subjectName, topicName, mode } = await request.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Messages array is required." },
        { status: 400 }
      );
    }

    const provider = getAIProvider();
    const reply = await provider.generateTutorResponse({
      messages,
      subjectName,
      topicName,
      mode,
    });

    return NextResponse.json({ reply });
  } catch (error) {
    if (error instanceof AIProviderError) {
      const status = error.code === "ANTHROPIC_API_KEY_MISSING" ? 503 : 500;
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
