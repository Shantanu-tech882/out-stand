export interface TutorChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type TutorAttachmentInput =
  | {
      name: string;
      mimeType: string;
      kind: "image" | "pdf";
      base64Data: string;
    }
  | {
      name: string;
      mimeType: string;
      kind: "docx" | "text";
      extractedText: string;
    };

export interface NoteSummaryResult {
  summary: string;
  keyConcepts: string[];
  definitions: Array<{ term: string; definition: string }>;
  examTips: string[];
}

export interface GeneratedQuizQuestion {
  question: string;
  type: "MCQ" | "TRUE_FALSE" | "SHORT_ANSWER";
  options: string[];
  answer: string;
  explanation: string;
}

export interface GeneratedFlashcard {
  front: string;
  back: string;
}

export class AIProviderError extends Error {
  public status?: number;

  constructor(
    message: string,
    public code:
      | "ANTHROPIC_API_KEY_MISSING"
      | "NVIDIA_API_KEY_MISSING"
      | "GEMINI_API_KEY_MISSING"
      | "API_REQUEST_FAILED"
      | "JSON_PARSE_ERROR"
      | "SCHEMA_VALIDATION_FAILED"
      | "INVALID_MODEL"
      | "MODEL_DISABLED",
    status?: number
  ) {
    super(message);
    this.name = "AIProviderError";
    this.status = status;
  }
}

import type { PlanningContextInput } from "../prompts";
import type { AIPlanResponse } from "../../validations/ai-plan";
import type { AIModelDefinition } from "@smartstudy/shared";

export interface AIProvider {
  generateTutorResponse(params: {
    messages: TutorChatMessage[];
    attachments?: TutorAttachmentInput[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string>;

  generateNoteSummary(noteContent: string): Promise<NoteSummaryResult>;

  generateQuiz(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
    difficulty?: string;
  }): Promise<GeneratedQuizQuestion[]>;

  generateFlashcards(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
  }): Promise<GeneratedFlashcard[]>;

  generateStudyPlan(context: PlanningContextInput): Promise<AIPlanResponse>;

  getActualModelDefinition?(): AIModelDefinition;
  getActualProviderName?(): "GEMINI" | "NVIDIA_NIM" | "ANTHROPIC";
}
