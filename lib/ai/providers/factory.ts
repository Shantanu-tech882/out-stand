import { AIProvider } from "./types";
import { AnthropicProvider } from "./anthropic-provider";
import { NvidiaNimProvider } from "./nvidia-provider";
import { GeminiProvider } from "./gemini-provider";
import { getModelDefinition } from "../model-registry";

export function getAIProvider(modelId?: string): AIProvider {
  const modelDef = getModelDefinition(modelId);

  if (modelDef.provider === "NVIDIA_NIM") {
    const nimModel = modelDef.id === "smartstudy-fast"
      ? "meta/llama-3.1-8b-instruct"
      : "meta/llama-3.1-70b-instruct";
    return new NvidiaNimProvider(nimModel);
  }

  if (modelDef.provider === "GEMINI") {
    return new GeminiProvider();
  }

  return new AnthropicProvider();
}
