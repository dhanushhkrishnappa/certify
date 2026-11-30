import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  AIProvider,
  sanitizeHistoryForGemini,
  sanitizeHistoryForMultiturn,
} from "./ai.provider.js";
import { config } from "../../config/index.js";

function createMockSseResponse(lines: string[], status = 200) {
  const encoder = new TextEncoder();
  const payload = lines.join("\n") + "\n";
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    body: {
      getReader() {
        let readOnce = false;
        return {
          async read() {
            if (!readOnce) {
              readOnce = true;
              return { done: false, value: encoder.encode(payload) };
            }
            return { done: true, value: undefined };
          },
        };
      },
    },
    text: async () => payload,
  };
}

describe("AIProvider Multi-Provider, Multi-Model & Multi-Key Auto-Fallback", () => {
  const originalAnthropicKey = config.anthropicApiKey;
  const originalGeminiKey = config.geminiApiKey;
  const originalGroqKey = config.groqApiKey;
  const originalGroqTutorModel = config.groqTutorModel;
  const originalOpenrouterKey = (config as any).openrouterApiKey;
  const originalOpenrouterTutorModel = (config as any).openrouterTutorModel;
  const originalOpenaiKey = config.openaiApiKey;
  const originalAutoFallback = config.geminiAutoFallback;
  const originalProvider = config.aiProvider;

  beforeEach(() => {
    AIProvider.resetCooldowns();
    config.aiProvider = "anthropic";
    config.anthropicApiKey = "sk-ant-test-key";
    config.geminiApiKey = "test-gemini-key";
    config.groqApiKey = "";
    config.groqTutorModel = "llama-3.3-70b-versatile";
    (config as any).openrouterApiKey = "";
    (config as any).openrouterTutorModel = "meta-llama/llama-3.3-70b-instruct";
    config.openaiApiKey = "";
    config.geminiAutoFallback = true;
  });

  afterEach(() => {
    AIProvider.resetCooldowns();
    config.anthropicApiKey = originalAnthropicKey;
    config.geminiApiKey = originalGeminiKey;
    config.groqApiKey = originalGroqKey;
    config.groqTutorModel = originalGroqTutorModel;
    (config as any).openrouterApiKey = originalOpenrouterKey;
    (config as any).openrouterTutorModel = originalOpenrouterTutorModel;
    config.openaiApiKey = originalOpenaiKey;
    config.geminiAutoFallback = originalAutoFallback;
    config.aiProvider = originalProvider;
    vi.restoreAllMocks();
  });

  it("automatically fails over to Gemini when Anthropic returns 429 rate/token limit", async () => {
    const streamGeminiSpy = vi.spyOn(AIProvider, "streamGeminiReply").mockResolvedValue({
      fullText: "Socratic response generated seamlessly via Gemini fallback",
      model: "gemini-2.5-flash",
      modelUsed: "gemini-2.5-flash",
      promptVersion: config.promptVersion,
      provider: "gemini",
    });

    const globalFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: { get: () => "10" },
      text: async () => JSON.stringify({ error: { message: "Rate limit / token quota exceeded" } }),
    });
    vi.stubGlobal("fetch", globalFetch);

    const chunks: string[] = [];
    const result = await AIProvider.streamTutorReply(
      {
        courseTitle: "Python Fundamentals",
        chapterTitle: "Variables and Memory",
        concepts: [{ id: "c1", slug: "c1", name: "Variables", description: "Memory" }],
        history: [],
        learnerMessage: "How does Python bind variables to memory?",
      },
      (chunk) => chunks.push(chunk)
    );

    expect(streamGeminiSpy).toHaveBeenCalledTimes(1);
    expect(result.provider).toBe("gemini");
    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(result.fullText).toContain("Gemini fallback");
  });

  it("rotates across Gemini models (gemini-3-flash-preview -> gemini-2.5-flash) and API keys on 429 rate limits", async () => {
    config.aiProvider = "gemini";
    config.geminiApiKey = "gem-key-1,gem-key-2";

    const calledUrls: string[] = [];
    const globalFetch = vi.fn().mockImplementation(async (url: string) => {
      calledUrls.push(url);
      if (url.includes("gemini-3-flash-preview")) {
        return {
          ok: false,
          status: 429,
          headers: { get: () => "5" },
          text: async () => "Rate limit exceeded on gemini-3-flash-preview",
        };
      }
      // Succeed on gemini-2.5-flash
      return createMockSseResponse([
        `data: ${JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: "Fresh response from gemini-2.5-flash backup model!" }],
              },
            },
          ],
        })}`,
      ]);
    });
    vi.stubGlobal("fetch", globalFetch);

    const chunks: string[] = [];
    const result = await AIProvider.streamTutorReply(
      {
        courseTitle: "Python Fundamentals",
        chapterTitle: "Inheritance, Composition & Special Methods",
        history: [],
        userMessage: "How does super().__init__() work in Python subclasses?",
      },
      (c) => chunks.push(c)
    );

    expect(result.provider).toBe("gemini");
    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(result.fullText).toContain("Fresh response from gemini-2.5-flash backup model!");
    expect(calledUrls.some((u) => u.includes("gemini-3-flash-preview") && u.includes("gem-key-1"))).toBe(true);
    expect(calledUrls.some((u) => u.includes("gemini-3-flash-preview") && u.includes("gem-key-2"))).toBe(true);
    expect(calledUrls.some((u) => u.includes("gemini-2.5-flash"))).toBe(true);
  });

  it("fails over from Gemini to Groq (llama-3.3-70b-versatile) when all Gemini models hit quota limits", async () => {
    config.aiProvider = "gemini";
    config.geminiApiKey = "gem-key-1";
    config.groqApiKey = "groq-key-1";

    const globalFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("generativelanguage.googleapis.com")) {
        return {
          ok: false,
          status: 429,
          headers: { get: () => "15" },
          text: async () => "Gemini quota exhausted",
        };
      }
      if (url.includes("api.groq.com")) {
        return createMockSseResponse([
          `data: ${JSON.stringify({
            choices: [{ delta: { content: "<think>internal reasoning</think>Here is your fresh Groq failover explanation on inheritance!" } }],
          })}`,
        ]);
      }
      throw new Error("Unexpected URL: " + url);
    });
    vi.stubGlobal("fetch", globalFetch);

    const chunks: string[] = [];
    const result = await AIProvider.streamTutorReply(
      {
        courseTitle: "Python Fundamentals",
        chapterTitle: "Inheritance, Composition & Special Methods",
        history: [],
        userMessage: "What is MRO in multiple inheritance?",
      },
      (c) => chunks.push(c)
    );

    expect(result.provider).toBe("groq");
    expect(result.modelUsed).toBe("llama-3.3-70b-versatile");
    expect(result.fullText).toBe("Here is your fresh Groq failover explanation on inheritance!");
    expect(result.fullText).not.toContain("<think>");
  });

  it("fails over from Groq to OpenRouter when Gemini and Groq hit rate limits or timeouts", async () => {
    config.aiProvider = "gemini";
    config.geminiApiKey = "gem-key-1";
    config.groqApiKey = "groq-key-1";
    (config as any).openrouterApiKey = "or-key-1";
    (config as any).openrouterTutorModel = "meta-llama/llama-3.3-70b-instruct";

    const globalFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("generativelanguage.googleapis.com")) {
        return {
          ok: false,
          status: 429,
          headers: { get: () => "15" },
          text: async () => "Gemini quota exhausted",
        };
      }
      if (url.includes("api.groq.com")) {
        return {
          ok: false,
          status: 429,
          headers: { get: () => "20" },
          text: async () => "Groq rate limit exceeded",
        };
      }
      if (url.includes("openrouter.ai")) {
        return createMockSseResponse([
          `data: ${JSON.stringify({
            choices: [{ delta: { content: "<think>deep reasoning</think>OpenRouter meta-llama fallback stream." } }],
          })}`,
        ]);
      }
      throw new Error("Unexpected URL: " + url);
    });
    vi.stubGlobal("fetch", globalFetch);

    const chunks: string[] = [];
    const result = await AIProvider.streamTutorReply(
      {
        courseTitle: "Python Fundamentals",
        chapterTitle: "Inheritance, Composition & Special Methods",
        history: [],
        userMessage: "Explain inheritance vs composition.",
      },
      (c) => chunks.push(c)
    );

    expect(result.provider).toBe("openrouter");
    expect(result.modelUsed).toBe("meta-llama/llama-3.3-70b-instruct");
    expect(result.fullText).toBe("OpenRouter meta-llama fallback stream.");
    expect(result.fullText).not.toContain("<think>");
  });

  it("sanitizes consecutive user turns and leading assistant welcome messages to prevent Gemini HTTP 400 errors", () => {
    const corruptedHistory = [
      { role: "assistant" as const, content: "Welcome to Inheritance, Composition & Special Methods!" },
      { role: "user" as const, content: "hi" },
      { role: "assistant" as const, content: "Let's explore how classes inherit behavior." },
      { role: "user" as const, content: "hello" }, // orphaned user turn from failed stream
      { role: "user" as const, content: "hello" }, // duplicate retry
    ];

    const geminiContents = sanitizeHistoryForGemini(
      corruptedHistory,
      "what in venv?",
      "Begin session on OOP."
    );

    // 1. Must start with role: "user"
    expect(geminiContents[0].role).toBe("user");
    // 2. Must end with role: "user"
    expect(geminiContents[geminiContents.length - 1].role).toBe("user");
    expect(geminiContents[geminiContents.length - 1].parts[0].text).toContain("what in venv?");
    // 3. Strictly alternating roles (zero consecutive identical roles)
    for (let i = 1; i < geminiContents.length; i++) {
      expect(geminiContents[i].role).not.toBe(geminiContents[i - 1].role);
    }

    const multiTurn = sanitizeHistoryForMultiturn(corruptedHistory, "what in venv?");
    for (let i = 1; i < multiTurn.length; i++) {
      expect(multiTurn[i].role).not.toBe(multiTurn[i - 1].role);
    }
  });

  it("allows direct Gemini provider mode when configured", async () => {
    config.aiProvider = "gemini";
    const streamGeminiSpy = vi.spyOn(AIProvider, "streamGeminiReply").mockResolvedValue({
      fullText: "Direct Gemini response",
      model: "gemini-2.5-flash",
      modelUsed: "gemini-2.5-flash",
      promptVersion: config.promptVersion,
      provider: "gemini",
    });

    const result = await AIProvider.streamTutorReply(
      {
        courseTitle: "Python Fundamentals",
        chapterTitle: "Control Flow",
        concepts: [{ id: "c2", slug: "c2", name: "Loops", description: "Iteration" }],
        history: [],
        learnerMessage: "What is an iterator?",
      },
      () => {}
    );

    expect(streamGeminiSpy).toHaveBeenCalledTimes(1);
    expect(result.provider).toBe("gemini");
  });
});
