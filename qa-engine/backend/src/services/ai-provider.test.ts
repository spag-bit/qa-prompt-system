import { afterEach, describe, expect, it, vi } from "vitest";
import { streamCompletion } from "./ai-provider.js";

const commonOptions = {
  model: "example-model",
  systemPrompt: "You are a QA assistant.",
  messages: [
    { role: "user" as const, content: "Design a test." },
    { role: "assistant" as const, content: "What is the expected behavior?" },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("streamCompletion", () => {
  it("streams OpenAI Chat Completions and forwards conversation history", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          [
            'data: {"choices":[{"delta":{"content":"Test "}}]}',
            "",
            'data: {"choices":[{"delta":{"content":"plan"}}]}',
            "",
            "data: [DONE]",
            "",
          ].join("\n"),
          { headers: { "Content-Type": "text/event-stream" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const received: string[] = [];

    await streamCompletion(
      {
        ...commonOptions,
        provider: "openai",
        apiKey: "test-openai-key",
      },
      (text) => received.push(text),
    );

    expect(received.join("")).toBe("Test plan");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer test-openai-key",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      model: "example-model",
      max_tokens: 8192,
      stream: true,
      messages: [
        { role: "system", content: commonOptions.systemPrompt },
        ...commonOptions.messages,
      ],
    });
  });

  it("maps assistant history to Gemini's model role and reads streamed parts", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          [
            'data: {"candidates":[{"content":{"parts":[{"text":"Gemini response"}]}}]}',
            "",
          ].join("\n"),
          { headers: { "Content-Type": "text/event-stream" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const received: string[] = [];

    await streamCompletion(
      {
        ...commonOptions,
        provider: "google",
        apiKey: "test-google-key",
      },
      (text) => received.push(text),
    );

    expect(received.join("")).toBe("Gemini response");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain(
      "/models/example-model:streamGenerateContent?alt=sse",
    );
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(
      "test-google-key",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      systemInstruction: { parts: [{ text: commonOptions.systemPrompt }] },
      contents: [
        { role: "user", parts: [{ text: "Design a test." }] },
        { role: "model", parts: [{ text: "What is the expected behavior?" }] },
      ],
      generationConfig: { maxOutputTokens: 8192 },
    });
  });

  it("supports an OpenAI-compatible endpoint without an API key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        'data: {"choices":[{"delta":{"content":"Local model"}}]}\n\n',
        {
          headers: { "Content-Type": "text/event-stream" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const received: string[] = [];

    await streamCompletion(
      {
        ...commonOptions,
        provider: "openai_compatible",
        apiKey: null,
        baseUrl: "http://host.docker.internal:11434/v1/",
      },
      (text) => received.push(text),
    );

    expect(received.join("")).toBe("Local model");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(
      "http://host.docker.internal:11434/v1/chat/completions",
    );
    expect(new Headers(init?.headers).has("authorization")).toBe(false);
  });

  it("rejects an OpenAI-compatible URL with embedded credentials", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      streamCompletion(
        {
          ...commonOptions,
          provider: "openai_compatible",
          apiKey: null,
          baseUrl: "http://user:password@localhost:1234/v1",
        },
        () => undefined,
      ),
    ).rejects.toThrow("without embedded credentials");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
