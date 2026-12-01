import Anthropic from "@anthropic-ai/sdk";
import { ExternalServiceError, ValidationError } from "../lib/errors.js";
import { AI_PROVIDERS, type AiProvider } from "../lib/ai-providers.js";

const MAX_OUTPUT_TOKENS = 8192;

export interface AiMessage {
  role: "user" | "assistant";
  content: string;
}

interface StreamCompletionOptions {
  provider: AiProvider;
  model: string;
  apiKey: string | null;
  baseUrl?: string;
  systemPrompt: string;
  messages: AiMessage[];
}

export async function streamCompletion(
  options: StreamCompletionOptions,
  onText: (text: string) => void,
): Promise<number | null> {
  switch (options.provider) {
    case "anthropic":
      return streamAnthropic(options, onText);
    case "openai":
      await streamOpenAi(options, onText);
      return null;
    case "google":
      await streamGemini(options, onText);
      return null;
    case "openai_compatible":
      await streamOpenAiCompatible(options, onText);
      return null;
  }
}

async function streamAnthropic(
  options: StreamCompletionOptions,
  onText: (text: string) => void,
): Promise<number> {
  if (!options.apiKey) {
    throw new ValidationError(
      "Anthropic API key is not configured in Settings.",
    );
  }

  const client = new Anthropic({ apiKey: options.apiKey });
  const stream = client.messages.stream({
    model: options.model,
    max_tokens: MAX_OUTPUT_TOKENS,
    system: options.systemPrompt,
    messages: options.messages,
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && "text" in event.delta) {
      onText(event.delta.text);
    }
  }

  const finalMessage = await stream.finalMessage();
  return finalMessage.usage.output_tokens;
}

async function streamOpenAi(
  options: StreamCompletionOptions,
  onText: (text: string) => void,
): Promise<void> {
  if (!options.apiKey) {
    throw new ValidationError("OpenAI API key is not configured in Settings.");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      model: options.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      stream: true,
      messages: [
        { role: "system", content: options.systemPrompt },
        ...options.messages,
      ],
    }),
  });

  await consumeOpenAiStream(response, "OpenAI", onText);
}

async function streamOpenAiCompatible(
  options: StreamCompletionOptions,
  onText: (text: string) => void,
): Promise<void> {
  if (!options.baseUrl) {
    throw new ValidationError(
      "OpenAI-compatible base URL is not configured in Settings.",
    );
  }

  let endpoint: URL;
  try {
    const base = new URL(options.baseUrl);
    if (base.protocol !== "http:" && base.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
    if (base.username || base.password) {
      throw new Error("Credentials must not be included in the URL");
    }
    base.pathname = `${base.pathname.replace(/\/+$/, "")}/chat/completions`;
    endpoint = base;
  } catch {
    throw new ValidationError(
      "OpenAI-compatible base URL must be a valid HTTP or HTTPS URL without embedded credentials.",
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  if (options.apiKey) {
    headers.Authorization = `Bearer ${options.apiKey}`;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: options.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      stream: true,
      messages: [
        { role: "system", content: options.systemPrompt },
        ...options.messages,
      ],
    }),
  });

  await consumeOpenAiStream(response, "OpenAI-compatible provider", onText);
}

async function streamGemini(
  options: StreamCompletionOptions,
  onText: (text: string) => void,
): Promise<void> {
  if (!options.apiKey) {
    throw new ValidationError(
      "Google AI API key is not configured in Settings.",
    );
  }

  const model = encodeURIComponent(options.model);
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": options.apiKey,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.systemPrompt }] },
        contents: options.messages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
        generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
      }),
    },
  );

  await assertSuccessfulResponse(response, AI_PROVIDERS.google.label);
  for await (const data of readSseData(response, AI_PROVIDERS.google.label)) {
    const payload = parseSseJson(data, AI_PROVIDERS.google.label);
    const text = extractGeminiText(payload);
    if (text) onText(text);
  }
}

async function consumeOpenAiStream(
  response: Response,
  providerLabel: string,
  onText: (text: string) => void,
): Promise<void> {
  await assertSuccessfulResponse(response, providerLabel);
  for await (const data of readSseData(response, providerLabel)) {
    const payload = parseSseJson(data, providerLabel);
    const text = extractOpenAiText(payload);
    if (text) onText(text);
  }
}

async function assertSuccessfulResponse(
  response: Response,
  providerLabel: string,
): Promise<void> {
  if (response.ok) return;

  const detail = (await response.text()).slice(0, 500);
  throw new ExternalServiceError(
    providerLabel,
    `HTTP ${response.status}${detail ? ` — ${detail}` : ""}`,
    { status: response.status },
  );
}

async function* readSseData(
  response: Response,
  providerLabel: string,
): AsyncGenerator<string> {
  if (!response.body) {
    throw new ExternalServiceError(
      providerLabel,
      "The provider returned no response body.",
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";

      for (const block of blocks) {
        const data = getSseData(block);
        if (!data) continue;
        if (data === "[DONE]") return;
        yield data;
      }

      if (done) break;
    }

    const finalData = getSseData(buffer);
    if (finalData && finalData !== "[DONE]") yield finalData;
  } finally {
    reader.releaseLock();
  }
}

function getSseData(block: string): string {
  return block
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
}

function parseSseJson(data: string, providerLabel: string): unknown {
  try {
    return JSON.parse(data) as unknown;
  } catch {
    throw new ExternalServiceError(
      providerLabel,
      "The provider returned invalid streaming data.",
    );
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function extractOpenAiText(payload: unknown): string {
  const choices = asRecord(payload)?.choices;
  if (!Array.isArray(choices)) return "";

  const delta = asRecord(asRecord(choices[0])?.delta);
  const content = delta?.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  return content
    .map((part) => asRecord(part)?.text)
    .filter((text): text is string => typeof text === "string")
    .join("");
}

function extractGeminiText(payload: unknown): string {
  const candidates = asRecord(payload)?.candidates;
  if (!Array.isArray(candidates)) return "";

  const parts = asRecord(asRecord(candidates[0])?.content)?.parts;
  if (!Array.isArray(parts)) return "";

  return parts
    .filter((part) => asRecord(part)?.thought !== true)
    .map((part) => asRecord(part)?.text)
    .filter((text): text is string => typeof text === "string")
    .join("");
}
