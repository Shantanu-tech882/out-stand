import { AIProvider } from "./types";
import { AnthropicProvider } from "./anthropic-provider";

export function getAIProvider(): AIProvider {
  return new AnthropicProvider();
}
