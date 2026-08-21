import reasoningService from "../services/ReasoningService";
import type { ReasoningConfig } from "../services/BaseReasoningService";
import { appendLanguageInstruction } from "../config/prompts";
import { getSettings } from "../stores/settingsStore";

const TITLE_SYSTEM_PROMPT =
  "Generate a concise 3-8 word title for these notes. Return ONLY the title text, nothing else — no quotes, no prefix, no explanation.";

export async function generateNoteTitle(
  text: string,
  modelId: string,
  config?: Pick<ReasoningConfig, "provider" | "baseUrl" | "customApiKey" | "lanUrl">
): Promise<string> {
  try {
    const settings = getSettings();
    const preferredLanguage = settings.preferredLanguage || "auto";
    const raw = await reasoningService.processText(text.slice(0, 2000), modelId, null, {
      systemPrompt: appendLanguageInstruction(TITLE_SYSTEM_PROMPT, preferredLanguage),
      inferenceScope: "noteFormatting",
      temperature: 0.3,
      disableThinking: settings.noteFormattingDisableThinking,
      ...config,
      language: preferredLanguage,
    });
    const cleaned = raw.trim().replace(/^["']|["']$/g, "");
    return cleaned.length > 0 && cleaned.length < 100 ? cleaned : "";
  } catch {
    return "";
  }
}
