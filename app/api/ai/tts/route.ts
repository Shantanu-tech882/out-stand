import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";
import { formatTextForSpeech } from "@/lib/ai/tts-sanitizer";
import {
  ALLOWED_TTS_VOICES,
  GeminiTtsError,
  isAllowedTtsVoice,
  synthesizeGeminiSpeech,
} from "@/lib/ai/gemini-tts";
import { logRouteError } from "@/lib/logging/safe-error";

const MAX_RAW_TTS_INPUT_CHARS = 24_000;

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:ai_tts`,
      RATE_LIMIT_POLICIES.AI_TTS
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { text, voice } = parsedBody.data;

    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json(
        { error: "Text is required for narration.", code: "INVALID_TEXT" },
        { status: 400 }
      );
    }
    if (text.length > MAX_RAW_TTS_INPUT_CHARS) {
      return NextResponse.json(
        {
          error: `Text must be at most ${MAX_RAW_TTS_INPUT_CHARS.toLocaleString()} characters.`,
          code: "TEXT_TOO_LONG",
        },
        { status: 400 }
      );
    }

    let selectedVoice: string | undefined;
    if (voice !== undefined && voice !== null && voice !== "") {
      if (typeof voice !== "string" || !isAllowedTtsVoice(voice.trim())) {
        return NextResponse.json(
          {
            error: `Unsupported voice. Choose one of: ${ALLOWED_TTS_VOICES.join(", ")}.`,
            code: "INVALID_VOICE",
          },
          { status: 400 }
        );
      }
      selectedVoice = voice.trim();
    }

    const sanitized = formatTextForSpeech(text);
    if (!sanitized.text) {
      return NextResponse.json(
        { error: "No speakable text found in this message.", code: "EMPTY_TEXT" },
        { status: 400 }
      );
    }

    const synthesized = await synthesizeGeminiSpeech({
      text: sanitized.text,
      voice: selectedVoice,
    });

    return new NextResponse(new Uint8Array(synthesized.wavBytes), {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "private, max-age=3600",
        "X-TTS-Truncated": String(sanitized.truncated),
      },
    });
  } catch (err: unknown) {
    if (err instanceof GeminiTtsError) {
      const status =
        err.status === 400 || err.status === 429 || err.status === 503
          ? err.status
          : 503;
      return NextResponse.json(
        {
          error:
            status === 429
              ? "Voice narration limit reached temporarily."
              : "Cloud voice narration is temporarily unavailable.",
          code: err.code,
        },
        { status }
      );
    }
    logRouteError("POST /api/ai/tts", err);
    return NextResponse.json(
      {
        error: "Cloud voice narration is temporarily unavailable.",
        code: "TTS_UNAVAILABLE",
      },
      { status: 503 }
    );
  }
}
