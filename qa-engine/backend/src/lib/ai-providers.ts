export const AI_PROVIDER_CODES = [
  "anthropic",
  "openai",
  "google",
  "openai_compatible",
] as const;

export type AiProvider = (typeof AI_PROVIDER_CODES)[number];

export const AI_PROVIDERS: Record<
  AiProvider,
  {
    label: string;
    apiKeySetting: string | null;
    requiresApiKey: boolean;
    defaultModel: string;
  }
> = {
  anthropic: {
    label: "Anthropic",
    apiKeySetting: "anthropic_api_key",
    requiresApiKey: true,
    defaultModel: "claude-sonnet-4-20250514",
  },
  openai: {
    label: "OpenAI",
    apiKeySetting: "openai_api_key",
    requiresApiKey: true,
    defaultModel: "gpt-4o-mini",
  },
  google: {
    label: "Google Gemini",
    apiKeySetting: "google_api_key",
    requiresApiKey: true,
    defaultModel: "gemini-2.5-flash",
  },
  openai_compatible: {
    label: "OpenAI-compatible",
    apiKeySetting: "openai_compatible_api_key",
    requiresApiKey: false,
    defaultModel: "",
  },
};

export function isAiProvider(value: string): value is AiProvider {
  return (AI_PROVIDER_CODES as readonly string[]).includes(value);
}
