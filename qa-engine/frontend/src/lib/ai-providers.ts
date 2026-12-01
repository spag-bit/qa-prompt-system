export const AI_PROVIDER_OPTIONS = [
  {
    id: "anthropic",
    label: "Anthropic",
    apiKeySetting: "anthropic_api_key",
    defaultModel: "claude-sonnet-4-20250514",
    keyLabel: "Anthropic API key",
  },
  {
    id: "openai",
    label: "OpenAI",
    apiKeySetting: "openai_api_key",
    defaultModel: "gpt-4o-mini",
    keyLabel: "OpenAI API key",
  },
  {
    id: "google",
    label: "Google Gemini",
    apiKeySetting: "google_api_key",
    defaultModel: "gemini-2.5-flash",
    keyLabel: "Google AI API key",
  },
  {
    id: "openai_compatible",
    label: "OpenAI-compatible endpoint",
    apiKeySetting: "openai_compatible_api_key",
    defaultModel: "",
    keyLabel: "Endpoint API key (optional for local models)",
  },
] as const;

export type AiProvider = (typeof AI_PROVIDER_OPTIONS)[number]["id"];

export function isAiProvider(value: string): value is AiProvider {
  return AI_PROVIDER_OPTIONS.some((provider) => provider.id === value);
}
