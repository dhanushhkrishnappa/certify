import { z } from "zod";
import {
  config,
  normalizeGeminiModel as configNormalizeGeminiModel,
  normalizeGroqModel as configNormalizeGroqModel,
  SUPPORTED_GEMINI_MODELS,
  SUPPORTED_GROQ_MODELS,
  SUPPORTED_ANTHROPIC_MODELS,
  SUPPORTED_OPENAI_MODELS,
} from "../../config/index.js";
import { RubricEvaluatorService, type RubricCriterionInput } from "./rubric.evaluator.js";

const VALID_GEMINI_MODELS = new Set<string>(SUPPORTED_GEMINI_MODELS);

export function normalizeGeminiModel(
  rawModel: string | undefined,
  fallback = "gemini-3-flash-preview"
): string {
  if (typeof configNormalizeGeminiModel === "function" && rawModel) {
    const res = configNormalizeGeminiModel(rawModel, fallback);
    if (VALID_GEMINI_MODELS.has(res)) return res;
  }
  if (!rawModel) return fallback;
  const trimmed = rawModel.trim();
  if (VALID_GEMINI_MODELS.has(trimmed)) return trimmed;
  if (trimmed.includes("3-flash") || trimmed.includes("preview")) return "gemini-3-flash-preview";
  if (trimmed.includes("2.5-flash-lite") || trimmed.includes("flash-lite")) return "gemini-2.5-flash-lite";
  if (trimmed.includes("2.5-pro") || trimmed.includes("pro")) return "gemini-2.5-pro";
  if (trimmed.includes("2.5-flash") || trimmed.includes("3.8") || trimmed.includes("3.5")) {
    return "gemini-2.5-flash";
  }
  if (trimmed.includes("2.0-flash")) return "gemini-2.0-flash";
  return fallback;
}

export function normalizeGroqModel(
  rawModel: string | undefined,
  fallback = "llama-3.3-70b-versatile"
): string {
  if (typeof configNormalizeGroqModel === "function" && rawModel) {
    return configNormalizeGroqModel(rawModel, fallback);
  }
  if (!rawModel || !rawModel.trim()) return fallback;
  const trimmed = rawModel.trim();
  const validSet = new Set<string>(SUPPORTED_GROQ_MODELS);
  if (validSet.has(trimmed)) return trimmed;
  if (trimmed.includes("qwen")) return "qwen/qwen3-32b";
  if (trimmed.includes("70b")) return "llama-3.3-70b-versatile";
  if (trimmed.includes("120b")) return "openai/gpt-oss-120b";
  if (trimmed.includes("20b")) return "openai/gpt-oss-20b";
  if (trimmed.includes("8b")) return "llama-3.1-8b-instant";
  return fallback;
}

/**
 * Multi-API Key Support & Rotation Pool:
 * Extracts individual API keys from comma-separated string (e.g. "key1,key2,key3").
 * Used to automatically rotate keys on HTTP 429 rate limits or 403 quota exhaustion.
 */
export function parseApiKeyPool(rawKeys: string | undefined): string[] {
  if (!rawKeys) return [];
  return rawKeys
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k.length > 0 && !k.startsWith("#") && k !== "mock-or-dev-key");
}

/**
 * Rate-Limit & Model Cooldown Circuit Breaker Registry
 * Tracks transient HTTP 429/503/404 status per (provider, model, key) so subsequent requests
 * fail over instantaneously without blocking on known rate-limited or retired endpoints.
 */
class CooldownCircuitBreaker {
  private cooldowns = new Map<string, number>();

  private buildKey(provider: string, model: string, apiKey = "*"): string {
    const keySuffix = apiKey === "*" ? "*" : apiKey.slice(-6);
    return `${provider}:${model}:${keySuffix}`;
  }

  public markFailure(
    provider: string,
    model: string,
    apiKey: string,
    statusCode: number,
    retryAfterHeader?: string | null
  ): void {
    const now = Date.now();
    if (statusCode === 404 || statusCode === 400) {
      // Model retired or unsupported: cool down model across all keys for 5 minutes
      this.cooldowns.set(this.buildKey(provider, model, "*"), now + 5 * 60 * 1000);
      return;
    }

    let durationMs = 15_000; // default 15s cooldown for 429/503
    if (retryAfterHeader) {
      const parsedSec = parseFloat(retryAfterHeader);
      if (!Number.isNaN(parsedSec) && parsedSec > 0) {
        durationMs = Math.min(45_000, Math.max(2_000, parsedSec * 1000));
      }
    }
    this.cooldowns.set(this.buildKey(provider, model, apiKey), now + durationMs);
  }

  public isCooledDown(provider: string, model: string, apiKey: string): boolean {
    const now = Date.now();
    const modelWideExpiry = this.cooldowns.get(this.buildKey(provider, model, "*"));
    if (modelWideExpiry && modelWideExpiry > now) return true;

    const keySpecificExpiry = this.cooldowns.get(this.buildKey(provider, model, apiKey));
    if (keySpecificExpiry && keySpecificExpiry > now) return true;

    return false;
  }

  public reset(): void {
    this.cooldowns.clear();
  }

  public markSuccess(provider: string, model: string, apiKey: string): void {
    this.cooldowns.delete(this.buildKey(provider, model, apiKey));
  }
}

export const modelCooldownBreaker = new CooldownCircuitBreaker();

export class AIProviderError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = "AIProviderError";
    this.statusCode = statusCode;
  }
}

export const RubricEvaluationOutputSchema = z.object({
  evaluations: z.array(
    z.object({
      criterionId: z.string(),
      isDemonstrated: z.boolean(),
      confidence: z.number().min(0).max(1),
      evidenceQuote: z.string(),
      reasoning: z.string(),
    })
  ),
  overallScore: z.number().min(0).max(1),
  overallPassed: z.boolean(),
  summaryFeedback: z.string(),
  modelUsed: z.string(),
  promptVersion: z.string(),
});

const NEGATION_PATTERNS = [
  /\bvariables?\s+are\s+not\s+(references?|pointers?|bound)\b/i,
  /\bnever\s+(binds?|references?|mutates?|yields?)\b/i,
  /\blists?\s+are\s+immutable\b/i,
  /\btuples?\s+are\s+mutable\b/i,
  /\bgenerators?\s+eagerly\s+evaluate\b/i,
  /\bnot\s+stored\s+in\s+heap\b/i,
];

export function hasNegationOrConfusion(text: string): boolean {
  return NEGATION_PATTERNS.some((re) => re.test(text));
}

export function isKeywordStuffing(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length < 6) return true;
  const uniqueRatio = new Set(words).size / words.length;
  return uniqueRatio < 0.42;
}

export interface ProgressionTransitionNotice {
  type: "SECTION_ADVANCED" | "CHECKPOINT_UNLOCKED" | "PRACTICAL_UNLOCKED" | "CHAPTER_COMPLETED";
  fromSectionTitle?: string;
  toSectionTitle?: string;
  toSectionObjective?: string;
  message: string;
}

export interface TutorStreamContext {
  courseTitle: string;
  moduleTitle?: string;
  moduleOrder?: number;
  chapterTitle: string;
  sectionTitle?: string;
  sectionType?: string;
  sectionObjective?: string;
  sectionOrder?: number;
  totalSections?: number;
  conceptName?: string;
  concepts?: Array<{ id: string; slug: string; name: string; description: string }>;
  teachingContent?: string;
  ragContextChunks?: string[];
  currentMastery?: number;
  tier?: string;
  turnNumber?: number;
  lastTutorQuestion?: string | null;
  previousTutorQuestions?: string[];
  previousUserQueries?: string[];
  targetCriterion?: {
    code: string | null;
    statement: string;
    cognitiveLevel: string;
  } | null;
  justDemonstratedCriteria?: string[];
  unmetCriteria?: string[];
  demonstratedCriteria?: string[];
  knownMisconceptions?: string[];
  detectedMisconception?: string | null;
  progressionTransition?: ProgressionTransitionNotice | null;
  guardrailDirective?: string;
  driftWarning?: {
    driftType: string;
    targetModuleTitle?: string | null;
    message: string;
  } | null;
  userMessage?: string;
  learnerMessage?: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}

/**
 * Sanitizes multi-turn chat history for OpenAI / Groq / Anthropic messages arrays:
 * - Strips empty or corrupted turns
 * - Collapses consecutive turns of the same role (e.g. orphaned user messages from aborted streams)
 * - Appends or merges the active `currentUserMessage` without duplicating if already present at tail
 */
export function sanitizeHistoryForMultiturn(
  history: Array<{ role: "user" | "assistant" | "model" | "system"; content: string }>,
  currentUserMessage?: string
): Array<{ role: "user" | "assistant"; content: string }> {
  const sanitized: Array<{ role: "user" | "assistant"; content: string }> = [];

  for (const msg of history || []) {
    if (!msg || typeof msg.content !== "string") continue;
    const text = msg.content.trim();
    if (!text || msg.role === "system") continue;

    const normalizedRole: "user" | "assistant" =
      msg.role === "assistant" || msg.role === "model" ? "assistant" : "user";

    if (sanitized.length > 0 && sanitized[sanitized.length - 1].role === normalizedRole) {
      const prevText = sanitized[sanitized.length - 1].content;
      if (prevText !== text && !prevText.endsWith(text)) {
        sanitized[sanitized.length - 1].content = `${prevText}\n\n${text}`;
      }
    } else {
      sanitized.push({ role: normalizedRole, content: text });
    }
  }

  const trimmedCurrent = (currentUserMessage || "").trim();
  if (trimmedCurrent) {
    if (sanitized.length > 0 && sanitized[sanitized.length - 1].role === "user") {
      const prevText = sanitized[sanitized.length - 1].content;
      if (prevText !== trimmedCurrent && !prevText.endsWith(trimmedCurrent)) {
        sanitized[sanitized.length - 1].content = `${prevText}\n\n${trimmedCurrent}`;
      }
    } else {
      sanitized.push({ role: "user", content: trimmedCurrent });
    }
  }

  return sanitized;
}

/**
 * Sanitizes multi-turn chat history specifically for Google Gemini's `v1beta/models/...:streamGenerateContent`.
 * Guarantees:
 * 1. First entry ALWAYS has `role: "user"` (prepending a session context anchor if DB history starts with the AI welcome turn).
 * 2. Strict role alternation (`role[i] !== role[i-1]`) — completely immune to the HTTP 400 Consecutive Role Trap.
 * 3. Final entry ALWAYS has `role: "user"`.
 */
export function sanitizeHistoryForGemini(
  history: Array<{ role: "user" | "assistant" | "model" | "system"; content: string }>,
  currentUserMessage: string,
  sessionAnchorText = "Begin Socratic learning session."
): Array<{ role: "user" | "model"; parts: [{ text: string }] }> {
  const normalized = sanitizeHistoryForMultiturn(history, currentUserMessage);

  if (normalized.length === 0) {
    return [
      {
        role: "user",
        parts: [{ text: currentUserMessage.trim() || sessionAnchorText }],
      },
    ];
  }

  // If the first turn in history is the AI tutor's initial welcome message, prepend a synthetic user anchor
  // so Gemini's strict leading-user-role constraint is satisfied while preserving the welcome question in context.
  if (normalized[0].role === "assistant") {
    normalized.unshift({
      role: "user",
      content: sessionAnchorText,
    });
  }

  // Ensure the final message is a user turn
  if (normalized[normalized.length - 1].role === "assistant") {
    normalized.push({
      role: "user",
      content: currentUserMessage.trim() || "Please continue.",
    });
  }

  return normalized.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
}

/**
 * Extracts questions already asked by the assistant in recent turns
 * so the Pedagogical Director never repeats the same question.
 */
export function extractPreviousTutorQuestions(
  history: Array<{ role: "user" | "assistant"; content: string }>
): string[] {
  const assistantTurns = (history || []).filter((m) => m.role === "assistant").slice(-8);
  const questions: string[] = [];

  for (const turn of assistantTurns) {
    const content = turn.content || "";
    // 1. Explicitly check for "**Your Turn:** ..." line
    const yourTurnMatch = content.match(/\*\*Your Turn:\*\*\s*([^\n]+)/i);
    if (yourTurnMatch && yourTurnMatch[1]) {
      const qText = yourTurnMatch[1].replace(/\*\*/g, "").trim();
      if (qText.length >= 15 && !questions.includes(qText)) {
        questions.push(qText);
      }
    }

    // 2. Also check any line ending in '?'
    const matches = content.match(/[^\n]{12,}\?/g);
    if (matches) {
      for (const q of matches) {
        const cleaned = q
          .replace(/^\s*[-*>\d.]+\s*/, "")
          .replace(/^\*\*Your Turn:\*\*\s*/i, "")
          .replace(/\*\*/g, "")
          .trim();
        if (cleaned.length >= 15 && !questions.includes(cleaned)) {
          questions.push(cleaned);
        }
      }
    }
  }
  return questions.slice(-8);
}

/**
 * Extracts the chronological chain of previous queries sent by the learner
 * so future responses maintain explicit conversational memory of prior questions.
 */
export function extractPreviousUserQueries(
  history: Array<{ role: "user" | "assistant"; content: string }>,
  currentUserMessage?: string
): string[] {
  const currentTrimmed = (currentUserMessage || "").trim();
  const userTurns = (history || [])
    .filter((m) => m.role === "user" && typeof m.content === "string" && m.content.trim().length > 0)
    .map((m) => m.content.trim());

  // If the last element in history is already the current message, exclude it from "previous" queries
  if (userTurns.length > 0 && currentTrimmed && userTurns[userTurns.length - 1] === currentTrimmed) {
    userTurns.pop();
  }

  return userTurns.slice(-8);
}

/**
 * Extracts code blocks previously shown by the assistant in this session
 * to guarantee fresh code examples on every turn.
 */
export function extractPreviousCodeSnippets(
  history: Array<{ role: "user" | "assistant"; content: string }>
): string[] {
  const snippets: string[] = [];
  for (const msg of history || []) {
    if (msg.role !== "assistant" || !msg.content) continue;
    const matches = msg.content.matchAll(/```(?:python)?\n([\s\S]*?)```/g);
    for (const match of matches) {
      const code = (match[1] || "").trim();
      if (code.length > 10 && !snippets.includes(code)) {
        snippets.push(code);
      }
    }
  }
  return snippets;
}

export type LearnerQueryIntent =
  | "FOLLOW_UP_QUERY"
  | "DIRECT_CONCEPT_QUESTION"
  | "CODE_TRACE_OR_DEBUG"
  | "ANSWER_TO_TUTOR_PROBE"
  | "HINT_OR_CONFUSION"
  | "GREETING_OR_SESSION_START";

export interface ConversationalContextLedger {
  currentQuery: string;
  previousUserQueries: string[];
  previousTutorQuestions: string[];
  previousCodeSnippets: string[];
  lastTutorQuestion: string | null;
  lastUserQuery: string | null;
  lastAssistantContextSummary: string | null;
  queryIntent: LearnerQueryIntent;
  referencedTopicKey: string | null;
  contextEnrichedRagQuery: string;
}

/**
 * Analyzes the learner's current query in the full context of previous user queries and assistant turns.
 */
export function buildConversationalContextLedger(
  context: TutorStreamContext
): ConversationalContextLedger {
  const currentQuery = (context.userMessage ?? context.learnerMessage ?? "").trim();
  const qLower = currentQuery.toLowerCase();

  const previousUserQueries =
    context.previousUserQueries && context.previousUserQueries.length > 0
      ? context.previousUserQueries
      : extractPreviousUserQueries(context.history || [], currentQuery);

  const previousTutorQuestions =
    context.previousTutorQuestions && context.previousTutorQuestions.length > 0
      ? context.previousTutorQuestions
      : extractPreviousTutorQuestions(context.history || []);

  const previousCodeSnippets = extractPreviousCodeSnippets(context.history || []);

  const lastTutorQuestion =
    context.lastTutorQuestion ||
    (previousTutorQuestions.length > 0
      ? previousTutorQuestions[previousTutorQuestions.length - 1]
      : null);

  const lastUserQuery =
    previousUserQueries.length > 0
      ? previousUserQueries[previousUserQueries.length - 1]
      : null;

  const lastAssistantMsg = [...(context.history || [])]
    .reverse()
    .find((m) => m.role === "assistant");
  const lastAssistantContextSummary = lastAssistantMsg
    ? lastAssistantMsg.content
        .replace(/```[\s\S]*?```/g, "[Code Example]")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 260)
    : null;

  // Classify learner intent
  let queryIntent: LearnerQueryIntent = "DIRECT_CONCEPT_QUESTION";

  if (/^(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|let'?s\s+(start|begin)|ready)\b[!?.]*$/i.test(currentQuery)) {
    queryIntent = "GREETING_OR_SESSION_START";
  } else if (
    /\b(i\s+don'?t\s+know|not\s+sure|no\s+idea|confused|help\s+me|give\s+me\s+a\s+hint|hint\s+please|explain\s+again|i'?m\s+stuck|idk)\b/i.test(
      qLower
    )
  ) {
    queryIntent = "HINT_OR_CONFUSION";
  } else if (
    /`[^`]+`|```|\b(def\s+\w+|class\s+\w+|print\s*\(|for\s+\w+\s+in|while\s+|try:|except\s+|raise\s+|traceback|error|bug|output\s+of)\b/i.test(
      currentQuery
    ) &&
    (currentQuery.includes("?") || currentQuery.includes("=") || currentQuery.includes("("))
  ) {
    queryIntent = "CODE_TRACE_OR_DEBUG";
  } else if (
    previousUserQueries.length > 0 &&
    (/\b(that|this|it|those|previous|earlier|above|before|second\s+line|first\s+line|another\s+example|more\s+detail|what\s+if|why\s+does\s+that|how\s+does\s+that|and\s+what\s+about|what\s+about|instead)\b/i.test(
      qLower
    ) ||
      (currentQuery.endsWith("?") && currentQuery.split(/\s+/).length <= 7))
  ) {
    queryIntent = "FOLLOW_UP_QUERY";
  } else if (
    currentQuery.endsWith("?") ||
    /^(what|why|how|when|where|which|can\s+you|could\s+you|explain|tell\s+me|show\s+me|difference\s+between|compare)\b/i.test(
      qLower
    )
  ) {
    queryIntent = "DIRECT_CONCEPT_QUESTION";
  } else if (lastTutorQuestion) {
    queryIntent = "ANSWER_TO_TUTOR_PROBE";
  }

  // Detect specific Python topic referenced in current query OR carried over from prior query on follow-ups
  const combinedForTopic =
    queryIntent === "FOLLOW_UP_QUERY" && lastUserQuery
      ? `${currentQuery} ${lastUserQuery}`
      : currentQuery;
  const referencedTopicKey = detectPythonTopicKey(combinedForTopic, context);

  // Build context-enriched RAG search query combining current query + prior user query context + active concept
  const priorQueryTokens = previousUserQueries
    .slice(-2)
    .join(" ")
    .replace(/[^a-zA-Z0-9_]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3)
    .slice(-10)
    .join(" ");

  const contextEnrichedRagQuery = [
    currentQuery,
    priorQueryTokens,
    referencedTopicKey || "",
    context.conceptName || context.chapterTitle || "",
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    currentQuery,
    previousUserQueries,
    previousTutorQuestions,
    previousCodeSnippets,
    lastTutorQuestion,
    lastUserQuery,
    lastAssistantContextSummary,
    queryIntent,
    referencedTopicKey,
    contextEnrichedRagQuery,
  };
}

interface ParsedCurriculumBlock {
  headingNumber: number | null;
  headingTitle: string;
  prose: string;
  codeBlock: string | null;
  socraticGuidance: string | null;
}

function parseCurriculumBlocks(
  teachingContent: string,
  ragContextChunks: string[]
): ParsedCurriculumBlock[] {
  const combinedSources = [teachingContent, ...(ragContextChunks || [])]
    .filter(Boolean)
    .join("\n\n");
  const rawSections = combinedSources.split(/\n(?=##+\s+)/g);
  const blocks: ParsedCurriculumBlock[] = [];
  const seenTitles = new Set<string>();

  for (const raw of rawSections) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("## Lesson Metadata") || trimmed.startsWith("# ")) continue;

    const lines = trimmed.split("\n");
    const headerLine = lines[0].replace(/^##+\s+/, "").trim();
    if (!headerLine || seenTitles.has(headerLine.toLowerCase())) continue;
    seenTitles.add(headerLine.toLowerCase());

    const numMatch = headerLine.match(/^(\d+)\.\s*(.+)$/);
    const headingNumber = numMatch ? parseInt(numMatch[1], 10) : null;
    const headingTitle = numMatch ? numMatch[2].trim() : headerLine;

    const bodyText = lines.slice(1).join("\n").trim();
    const codeMatch = bodyText.match(/```(?:python)?\n([\s\S]*?)```/);
    const codeBlock = codeMatch ? codeMatch[1].trim() : null;

    const guidanceMatch = bodyText.match(/Tutor Socratic Guidance:\*?\s*(.+)$/im);
    const socraticGuidance = guidanceMatch ? guidanceMatch[1].replace(/^Ask:\s*/i, "").trim() : null;

    const prose = bodyText
      .replace(/```[\s\S]*?```/g, "")
      .replace(/-\s*\*\*Tutor Socratic Guidance:\*\*.*$/gim, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (prose.length > 20 || codeBlock) {
      blocks.push({
        headingNumber,
        headingTitle,
        prose,
        codeBlock,
        socraticGuidance,
      });
    }
  }

  return blocks;
}

/**
 * Rich, Multi-Variant Domain Knowledge & Code Synthesizer Registry
 * Guarantees that every Python domain (and cross-module learner question like "what in venv?",
 * "inheritance", "super()", "dunder methods", "generators", "decorators", etc.) receives
 * accurate explanations and fresh, non-repeating runnable code traces rather than static fallbacks.
 */
interface TopicKnowledgeSpec {
  title: string;
  directExplanation: string;
  followUpDeepDive: string;
  codeVariants: Array<{
    code: string;
    traceExplanation: string;
    probeQuestion: string;
  }>;
}

const PYTHON_TOPIC_SYNTHESIS_REGISTRY: Record<string, TopicKnowledgeSpec> = {
  venv: {
    title: "Virtual Environments (`venv`) & Dependency Isolation",
    directExplanation:
      "A Python virtual environment (`venv`) is an isolated directory containing its own Python interpreter binary, `site-packages` folder, and `pip` installer so project dependencies never conflict with system-wide packages or other projects.",
    followUpDeepDive:
      "When you activate a `venv`, your shell prepends the virtual environment's `bin/` (or `Scripts/` on Windows) to `PATH` and sets `sys.prefix` so `import` statements resolve packages exclusively from that isolated environment.",
    codeVariants: [
      {
        code: `# 1. Create and inspect an isolated virtual environment\n# Terminal: python3 -m venv .venv && source .venv/bin/activate\nimport sys\n\nis_isolated = sys.prefix != sys.base_prefix\nprint(f"Isolated venv active: {is_isolated}")\nprint(f"Package root: {sys.prefix}")`,
        traceExplanation:
          "`sys.base_prefix` points to the global system Python installation, while `sys.prefix` points to `.venv` once activated. Because `sys.prefix != sys.base_prefix` evaluates to `True`, packages installed via `pip` stay sandboxed inside `.venv/lib/python3.x/site-packages`.",
        probeQuestion:
          "If two microservices on the same machine require different versions of `pydantic`, how does checking `sys.prefix != sys.base_prefix` confirm that installing packages won't break the other service?",
      },
      {
        code: `# 2. Reproducible dependency locking inside a venv\n# Terminal: pip freeze > requirements.txt\nfrom importlib import metadata\n\ninstalled = [dist.metadata["Name"] for dist in metadata.distributions()]\nprint(f"Isolated environment packages count: {len(installed)}")`,
        traceExplanation:
          "`importlib.metadata.distributions()` inspects only the active environment's `site-packages`. Exporting exact versions with `pip freeze > requirements.txt` ensures teammates recreate the identical dependency graph.",
        probeQuestion:
          "Why should the `.venv/` directory itself be added to `.gitignore` while `requirements.txt` is committed to version control?",
      },
    ],
  },
  inheritance: {
    title: "Class Inheritance, `super()` & Method Resolution Order (MRO)",
    directExplanation:
      "Inheritance models an **'is-a'** relationship where a subclass derives attributes and methods from a base class, allowing you to specialize behavior or delegate initialization upward via `super().__init__(...)`.",
    followUpDeepDive:
      "At runtime, Python resolves attribute lookups using the C3 Linearization Method Resolution Order (`ClassName.__mro__`): it checks the instance's `__dict__`, then the subclass, then parent classes left-to-right before reaching `object`.",
    codeVariants: [
      {
        code: `class PaymentProcessor:\n    def __init__(self, currency: str):\n        self.currency = currency.upper()\n\n    def authorize(self, amount: float) -> str:\n        return f"Authorized {amount:.2f} {self.currency}"\n\nclass StripeProcessor(PaymentProcessor):\n    def __init__(self, currency: str, api_version: str):\n        super().__init__(currency)\n        self.api_version = api_version\n\n    def authorize(self, amount: float) -> str:\n        base_msg = super().authorize(amount)\n        return f"{base_msg} [Stripe {self.api_version}]"\n\nproc = StripeProcessor("usd", "2026-11")\nprint(proc.authorize(49.99))`,
        traceExplanation:
          "When `StripeProcessor('usd', '2026-11')` runs, `super().__init__(currency)` delegates to `PaymentProcessor.__init__` to normalize `self.currency = 'USD'` on the same `self` instance before attaching `self.api_version`.",
        probeQuestion:
          "In `StripeProcessor.__init__`, what would happen if we omitted `super().__init__(currency)` and later called `proc.authorize(49.99)`?",
      },
      {
        code: `class Sensor:\n    def read(self) -> float:\n        return 21.5\n\nclass CalibratedSensor(Sensor):\n    def __init__(self, offset: float):\n        self.offset = offset\n\n    def read(self) -> float:\n        return round(super().read() + self.offset, 2)\n\ns = CalibratedSensor(-0.35)\nprint(s.read(), isinstance(s, Sensor))`,
        traceExplanation:
          "`CalibratedSensor.read()` overrides `Sensor.read()`, calls `super().read()` to retrieve the base reading `21.5`, applies the calibration offset `-0.35`, and returns `21.15`. `isinstance(s, Sensor)` returns `True`.",
        probeQuestion:
          "Why is calling `super().read()` inside `CalibratedSensor.read()` safer than hardcoding `Sensor.read(self)` when classes participate in multiple inheritance?",
      },
      {
        code: `class A:\n    def ping(self) -> str:\n        return "A"\n\nclass B(A):\n    def ping(self) -> str:\n        return "B -> " + super().ping()\n\nclass C(A):\n    def ping(self) -> str:\n        return "C -> " + super().ping()\n\nclass D(B, C):\n    pass\n\nprint(D().ping())\nprint([cls.__name__ for cls in D.__mro__])`,
        traceExplanation:
          "Python's C3 MRO linearizes `D` as `['D', 'B', 'C', 'A', 'object']`. Inside `B.ping()`, `super().ping()` does not jump directly to `A`—it follows `D.__mro__` to `C.ping()`, which then calls `A.ping()`, printing `'B -> C -> A'`.",
        probeQuestion:
          "Looking at `D.__mro__`, why does `super().ping()` inside `B` invoke `C.ping()` instead of `A.ping()` when called on a `D()` instance?",
      },
    ],
  },
  composition: {
    title: "Object Composition ('has-a') vs. Inheritance ('is-a')",
    directExplanation:
      "Composition models a **'has-a'** relationship by embedding collaborating component objects inside a class rather than inheriting from a deep parent hierarchy, making behavior easy to swap at runtime without fragile base-class coupling.",
    followUpDeepDive:
      "By delegating work to injected components (such as a logger, storage engine, or pricing strategy), composition lets you change runtime behavior dynamically and test components in isolation.",
    codeVariants: [
      {
        code: `class PercentageDiscount:\n    def __init__(self, rate: float):\n        self.rate = rate\n\n    def apply(self, subtotal: float) -> float:\n        return round(subtotal * (1 - self.rate), 2)\n\nclass OrderCheckout:\n    def __init__(self, discount_policy):\n        self.discount_policy = discount_policy  # Composition ('has-a')\n\n    def final_total(self, subtotal: float) -> float:\n        return self.discount_policy.apply(subtotal)\n\ncheckout = OrderCheckout(PercentageDiscount(0.15))\nprint(checkout.final_total(200.0))  # 170.0`,
        traceExplanation:
          "`OrderCheckout` holds a reference to `discount_policy` rather than inheriting from `PercentageDiscount`. Calling `checkout.final_total(200.0)` delegates calculation to `self.discount_policy.apply(200.0)`, returning `170.0`.",
        probeQuestion:
          "How does composing `discount_policy` inside `OrderCheckout` make it easier to switch from a percentage discount to a flat-coupon discount at runtime compared to using class inheritance?",
      },
      {
        code: `class AuditTrail:\n    def __init__(self):\n        self.events: list[str] = []\n\n    def record(self, action: str) -> None:\n        self.events.append(action)\n\nclass VaultAccount:\n    def __init__(self, owner: str):\n        self.owner = owner\n        self.audit = AuditTrail()  # Composed helper object\n\n    def deposit(self, amount: int) -> None:\n        self.audit.record(f"{self.owner}:+{amount}")\n\nacct = VaultAccount("Ada")\nacct.deposit(500)\nprint(acct.audit.events)`,
        traceExplanation:
          "`VaultAccount` composes an `AuditTrail` instance on `self.audit`. Rather than exposing `list.append` directly on `VaultAccount` (which inheritance from `list` would do), it encapsulates audit logging cleanly.",
        probeQuestion:
          "If `VaultAccount` inherited from `list` instead of composing `AuditTrail`, what unintended list methods would callers be able to invoke on a bank account object?",
      },
    ],
  },
  dunder: {
    title: "Special ('Dunder') Methods & Python Data Model Protocols",
    directExplanation:
      "Special methods (double-underscore or 'dunder' methods like `__init__`, `__repr__`, `__str__`, `__eq__`, and `__len__`) hook custom classes directly into Python's built-in syntax and operators (`print()`, `==`, `len()`, `+`).",
    followUpDeepDive:
      "Instead of calling `obj.__repr__()` directly, Python's built-in functions (`repr(obj)`, `len(obj)`, `obj1 == obj2`) invoke the corresponding dunder slots on the object's type descriptor at C speed.",
    codeVariants: [
      {
        code: `class Money:\n    def __init__(self, cents: int, currency: str = "USD"):\n        self.cents = cents\n        self.currency = currency\n\n    def __repr__(self) -> str:\n        return f"Money(cents={self.cents}, currency={self.currency!r})"\n\n    def __eq__(self, other: object) -> bool:\n        if not isinstance(other, Money):\n            return NotImplemented\n        return (self.cents, self.currency) == (other.cents, other.currency)\n\nm1 = Money(2500, "USD")\nm2 = Money(2500, "USD")\nprint(repr(m1), m1 == m2, m1 is m2)`,
        traceExplanation:
          "Without `__eq__`, `m1 == m2` defaults to memory identity (`m1 is m2`, which is `False`). Defining `__eq__` compares `(self.cents, self.currency)` by value (`True`), while `__repr__` provides an unambiguous developer representation.",
        probeQuestion:
          "Why does `__eq__` return `NotImplemented` instead of `False` when `other` is not an instance of `Money`?",
      },
      {
        code: `class TaskQueue:\n    def __init__(self, tasks: list[str]):\n        self._tasks = list(tasks)\n\n    def __len__(self) -> int:\n        return len(self._tasks)\n\n    def __getitem__(self, index: int) -> str:\n        return self._tasks[index]\n\nq = TaskQueue(["compile", "test", "deploy"])\nprint(len(q), q[1], bool(q))`,
        traceExplanation:
          "Implementing `__len__` and `__getitem__` makes `TaskQueue` obey Python's sequence protocol: `len(q)` returns `3`, `q[1]` indexes `'test'`, and `bool(q)` uses `__len__() != 0` to evaluate truthiness (`True`).",
        probeQuestion:
          "If a custom class defines neither `__bool__` nor `__len__`, what does `bool(instance)` evaluate to in an `if instance:` check?",
      },
    ],
  },
  oop: {
    title: "Object-Oriented Programming, Classes, `__init__` & Encapsulation",
    directExplanation:
      "A Python `class` is a blueprint that bundles state (instance attributes initialized on `self` inside `__init__`) and behavior (methods and `@property` validators) into cohesive objects with enforced invariants.",
    followUpDeepDive:
      "When you call `Account('Ada', 100)`, Python first allocates a new instance via `__new__`, then passes that instance as `self` into `__init__(self, ...)` to populate `self.__dict__`.",
    codeVariants: [
      {
        code: `class TemperatureSensor:\n    def __init__(self, celsius: float):\n        self.celsius = celsius  # invokes @celsius.setter\n\n    @property\n    def celsius(self) -> float:\n        return self._celsius\n\n    @celsius.setter\n    def celsius(self, value: float) -> None:\n        if value < -273.15:\n            raise ValueError("Temperature cannot be below absolute zero")\n        self._celsius = float(value)\n\nsensor = TemperatureSensor(25.0)\nprint(sensor.celsius)`,
        traceExplanation:
          "Assigning `self.celsius = celsius` inside `__init__` routes through `@celsius.setter`, validating the invariant (`value >= -273.15`) before storing the private backing attribute `self._celsius`.",
        probeQuestion:
          "What happens at runtime if someone tries to instantiate `TemperatureSensor(-300.0)` and why is routing `__init__` through the property setter important?",
      },
      {
        code: `class SessionCounter:\n    active_instances = 0  # Class attribute shared across all instances\n\n    def __init__(self, user: str):\n        self.user = user  # Instance attribute unique to self\n        SessionCounter.active_instances += 1\n\ns1 = SessionCounter("Alice")\ns2 = SessionCounter("Bob")\nprint(s1.user, s2.user, SessionCounter.active_instances)`,
        traceExplanation:
          "`self.user` lives inside each instance's own `__dict__` (`'Alice'` vs `'Bob'`), whereas `SessionCounter.active_instances` lives on the class object itself, incrementing to `2` after both instances are created.",
        probeQuestion:
          "What bug occurs if you define a mutable list like `tags = []` as a class attribute instead of initializing `self.tags = []` inside `__init__`?",
      },
    ],
  },
  mutability: {
    title: "Variables, Heap Object References, Aliasing & Mutability",
    directExplanation:
      "In Python, variables are not memory boxes that hold raw values; they are **names bound to object references** on the heap. Mutating a mutable object (`list`, `dict`, `set`) in-place affects every variable name aliased to that object, whereas immutable objects (`int`, `str`, `tuple`) cannot be altered in-place.",
    followUpDeepDive:
      "Rebinding a name (`x = x + 1` or `a = [9, 9]`) points that variable name at a brand-new heap object without mutating the original object, whereas in-place mutation (`a.append(4)` or `a[0] = 99`) modifies the existing heap object directly.",
    codeVariants: [
      {
        code: `primary = ["read", "write"]\nalias = primary          # Both names bind to the same list on the heap\nshallow_copy = primary[:] # Allocates a distinct list object\n\nalias.append("admin")\nprint("primary:", primary)\nprint("shallow_copy:", shallow_copy)\nprint("Same heap ID?", id(primary) == id(alias), id(primary) == id(shallow_copy))`,
        traceExplanation:
          "`alias = primary` copies the reference, not the list, so `alias.append('admin')` mutates the single shared list (`primary` becomes `['read', 'write', 'admin']`). `primary[:]` creates a new list object with a different `id()`.",
        probeQuestion:
          "If `primary` contained nested lists (like `[['a'], ['b']]`), why would `primary[:]` still share references to the inner lists, and what tool from `copy` fixes that?",
      },
      {
        code: `def add_audit_tag(tags: list[str]) -> list[str]:\n    safe_tags = list(tags)  # Defensive copy isolates caller's list\n    safe_tags.append("verified")\n    return safe_tags\n\ncaller_tags = ["core"]\nresult = add_audit_tag(caller_tags)\nprint("caller_tags:", caller_tags, "| result:", result)`,
        traceExplanation:
          "Python passes arguments by **object reference** (`call-by-sharing`). By creating `safe_tags = list(tags)` before calling `.append('verified')`, the function remains pure and leaves `caller_tags` untouched (`['core']`).",
        probeQuestion:
          "What would `caller_tags` contain after calling `add_audit_tag(caller_tags)` if we removed `safe_tags = list(tags)` and mutated `tags.append('verified')` directly?",
      },
    ],
  },
  functions: {
    title: "Functions, LEGB Scope, Closures & Default Argument Lifetimes",
    directExplanation:
      "Python resolves variable names through the **LEGB hierarchy** (Local $\\to$ Enclosing $\\to$ Global $\\to$ Built-in) and evaluates default parameter expressions **once at function definition time** (`def`), not on every function call.",
    followUpDeepDive:
      "When an inner function references a variable from an enclosing function's scope, Python captures that variable in a closure cell (`__closure__`). To rebind an enclosing variable without creating a new local name, Python uses the `nonlocal` keyword.",
    codeVariants: [
      {
        code: `def append_event(event: str, log: list[str] | None = None) -> list[str]:\n    if log is None:\n        log = []  # Fresh list allocated on each call when log is omitted\n    log.append(event)\n    return log\n\nprint(append_event("login"))\nprint(append_event("logout"))`,
        traceExplanation:
          "Using `log: list[str] | None = None` avoids the classic mutable default trap (`def append_event(event, log=[])`), where a single list created at `def` time would accumulate items across separate calls.",
        probeQuestion:
          "If the signature were `def append_event(event, log=[])`, what would the second call `append_event('logout')` return and why?",
      },
      {
        code: `def make_rate_limiter(max_calls: int):\n    count = 0  # Enclosing scope state\n    def allow() -> bool:\n        nonlocal count\n        count += 1\n        return count <= max_calls\n    return allow\n\nlimiter = make_rate_limiter(2)\nprint(limiter(), limiter(), limiter())`,
        traceExplanation:
          "`allow` closes over `count` and `max_calls` from `make_rate_limiter`. The `nonlocal count` declaration allows `count += 1` to update the enclosing closure cell across calls (`True`, `True`, `False`).",
        probeQuestion:
          "What exception would Python raise inside `allow()` if we wrote `count += 1` without declaring `nonlocal count`?",
      },
    ],
  },
  iteration: {
    title: "Iteration Protocol, Loops, `enumerate()` & List Comprehensions",
    directExplanation:
      "Python's `for` loop operates on the **iterator protocol**: it calls `iter(iterable)` to obtain an iterator and repeatedly invokes `next(iterator)` until `StopIteration` is raised.",
    followUpDeepDive:
      "List comprehensions (`[expr for item in iterable if cond]`) execute the loop in C-level bytecode and allocate the target list efficiently without manual `.append()` calls.",
    codeVariants: [
      {
        code: `scores = [62, 85, 91, 48, 77]\npassed = [\n    f"#{idx}: {score}%"\n    for idx, score in enumerate(scores, start=1)\n    if score >= 70\n]\nprint(passed)`,
        traceExplanation:
          "`enumerate(scores, start=1)` yields `(idx, score)` pairs starting at index `1`. The comprehension filters for `score >= 70` and formats each match, producing `['#2: 85%', '#3: 91%', '#5: 77%']`.",
        probeQuestion:
          "Why is iterating over a copy (`for item in items[:]:`) necessary if you need to remove elements from `items` during a loop?",
      },
      {
        code: `items = ["alpha", "beta"]\nit = iter(items)\nprint(next(it))\nprint(next(it))\nprint(next(it, "EXHAUSTED"))`,
        traceExplanation:
          "`iter(items)` returns a list iterator tracking its internal cursor. The first two `next(it)` calls yield `'alpha'` and `'beta'`; the third call hits the end of the sequence and returns the default sentinel `'EXHAUSTED'` instead of raising `StopIteration`.",
        probeQuestion:
          "Once an iterator `it` is exhausted, what happens if you loop over `it` a second time with `for x in it:`?",
      },
    ],
  },
  branching: {
    title: "Boolean Logic, Short-Circuit Evaluation & Guard Clauses",
    directExplanation:
      "Python's logical operators `and` and `or` evaluate **lazily (short-circuit)** and return the actual deciding operand value rather than coercing to a boolean: `x and y` returns `x` if `x` is falsy (without evaluating `y`), otherwise `y`.",
    followUpDeepDive:
      "Structuring conditionals with early-return guard clauses and non-overlapping `if / elif / else` thresholds prevents deep nesting and unreachable dead branches.",
    codeVariants: [
      {
        code: `def safe_average(numbers: list[float] | None) -> float:\n    if not numbers:  # Guard clause handles both None and [] safely\n        return 0.0\n    return round(sum(numbers) / len(numbers), 2)\n\nprint(safe_average(None), safe_average([]), safe_average([10.0, 20.0]))`,
        traceExplanation:
          "In Python, both `None` and an empty list `[]` are falsy. The guard clause `if not numbers:` exits immediately with `0.0`, preventing both `TypeError` on `None` and `ZeroDivisionError` on `[]`.",
        probeQuestion:
          "In the expression `user is not None and user.is_active`, why does short-circuit evaluation prevent an `AttributeError` when `user` is `None`?",
      },
      {
        code: `def classify_latency(ms: int) -> str:\n    if ms < 0:\n        raise ValueError("Latency cannot be negative")\n    if ms < 100:\n        return "FAST"\n    elif ms < 500:\n        return "MODERATE"\n    return "SLOW"\n\nprint(classify_latency(45), classify_latency(250), classify_latency(800))`,
        traceExplanation:
          "Because conditions are ordered from most specific (`ms < 0`, then `< 100`, then `< 500`), the first matching branch short-circuits the remaining `elif` checks.",
        probeQuestion:
          "What logical bug would happen if we checked `if ms < 500:` before `elif ms < 100:` when passing `ms = 45`?",
      },
    ],
  },
  exceptions: {
    title: "Exception Handling (`try`/`except`/`else`/`finally`) & EAFP",
    directExplanation:
      "Python favors **EAFP** (*Easier to Ask Forgiveness than Permission*): attempt the operation inside a narrow `try` block and catch specific exception types (`ValueError`, `KeyError`) rather than using a bare `except:` that masks bugs.",
    followUpDeepDive:
      "The `else` block runs only if no exception was raised in `try`, while `finally` executes unconditionally—even if an exception is raised or the function executes a `return`.",
    codeVariants: [
      {
        code: `def parse_port(raw: str) -> int:\n    try:\n        port = int(raw.strip())\n    except ValueError as exc:\n        raise ValueError(f"Invalid port format: {raw!r}") from exc\n    if not (1 <= port <= 65535):\n        raise ValueError(f"Port out of range: {port}")\n    return port\n\nprint(parse_port(" 8080 "))`,
        traceExplanation:
          "Only the `int(raw.strip())` conversion is inside `try`, keeping the exception scope minimal. Chaining `from exc` preserves the original cause in the traceback while providing clear domain context.",
        probeQuestion:
          "Why is catching `except Exception:` or a bare `except:` dangerous compared to catching `except ValueError:` when parsing user input?",
      },
      {
        code: `def safe_divide(a: float, b: float) -> float | None:\n    try:\n        quotient = a / b\n    except ZeroDivisionError:\n        return None\n    else:\n        return round(quotient, 3)\n\nprint(safe_divide(10, 3), safe_divide(10, 0))`,
        traceExplanation:
          "When `b = 3`, no exception occurs so execution enters the `else` block and returns `3.333`. When `b = 0`, `ZeroDivisionError` is caught and returns `None` cleanly.",
        probeQuestion:
          "Why is placing `return round(quotient, 3)` in the `else:` block preferable to putting extra code inside the `try:` block?",
      },
    ],
  },
  generators: {
    title: "Generators (`yield`), Lazy Streaming & Context Managers (`with`)",
    directExplanation:
      "A generator function uses `yield` to produce items lazily one at a time, suspending its stack frame and local variables between calls to `next()` so memory complexity remains $O(1)$ regardless of dataset size.",
    followUpDeepDive:
      "Combining `with open(...)` context managers (which guarantee file closure via `__exit__`) with `yield` pipelines lets you stream multi-gigabyte logs or CSVs without loading them into RAM.",
    codeVariants: [
      {
        code: `def filter_error_lines(lines):\n    for line in lines:\n        cleaned = line.strip()\n        if cleaned.startswith("ERROR:"):\n            yield cleaned.removeprefix("ERROR:").strip()\n\nraw_stream = ["INFO: boot", "ERROR: disk full", "ERROR: timeout"]\ngen = filter_error_lines(raw_stream)\nprint(next(gen), "|", next(gen))`,
        traceExplanation:
          "Calling `filter_error_lines(raw_stream)` does not execute the loop immediately; it returns a generator object `gen`. Each `next(gen)` advances execution only until the next matching `yield`, holding just one line in memory at a time.",
        probeQuestion:
          "How does memory usage differ between `list(filter_error_lines(huge_file))` and iterating with `for err in filter_error_lines(huge_file):` on a 50 GB log file?",
      },
      {
        code: `class ManagedConnection:\n    def __enter__(self):\n        self.connected = True\n        return self\n\n    def __exit__(self, exc_type, exc_val, exc_tb):\n        self.connected = False\n        return False  # Do not suppress exceptions\n\nwith ManagedConnection() as conn:\n    print("Inside with block:", conn.connected)\nprint("After with block:", conn.connected)`,
        traceExplanation:
          "Entering the `with` statement calls `__enter__()`, setting `conn.connected = True`. Exiting the block—whether normally or via an exception—automatically calls `__exit__()`, guaranteeing cleanup (`conn.connected = False`).",
        probeQuestion:
          "In `__exit__(self, exc_type, exc_val, exc_tb)`, what happens to an exception raised inside the `with` block if `__exit__` returns `True` instead of `False`?",
      },
    ],
  },
  testing: {
    title: "Unit Testing with `pytest`, Boundary Cases & Arrange-Act-Assert",
    directExplanation:
      "High-reliability unit tests follow the **Arrange-Act-Assert** pattern and test normal inputs, boundary edges (`0`, empty collections, maximum limits), and expected failure modes (`pytest.raises`).",
    followUpDeepDive:
      "Using `@pytest.mark.parametrize` separates test data from test logic, running the same assertion harness across dozens of edge cases with isolated failure reporting.",
    codeVariants: [
      {
        code: `def clamp_score(score: float, low: float = 0.0, high: float = 100.0) -> float:\n    if low > high:\n        raise ValueError("low bound cannot exceed high bound")\n    return max(low, min(high, score))\n\n# Arrange-Act-Assert verification across boundaries\nassert clamp_score(85.0) == 85.0\nassert clamp_score(-10.0) == 0.0\nassert clamp_score(150.0) == 100.0\nprint("All boundary assertions passed!")`,
        traceExplanation:
          "`clamp_score` validates the invariant `low <= high` first, then clamps out-of-range inputs to `[0.0, 100.0]`. The assertions verify interior (`85.0`), lower-bound (`-10.0 -> 0.0`), and upper-bound (`150.0 -> 100.0`) behaviors.",
        probeQuestion:
          "How would you use `pytest.raises(ValueError)` to verify that `clamp_score(50.0, low=100.0, high=0.0)` fails as expected?",
      },
    ],
  },
  regex: {
    title: "Regular Expressions (`re`), Capture Groups & Boundary Anchors",
    directExplanation:
      "Python's `re` module matches structural text patterns using raw strings (`r'...'`), boundary anchors (`^`, `$`, `\\b`), character classes (`\\d`, `\\w`), and parenthesized capture groups `(...)`.",
    followUpDeepDive:
      "Pre-compiling frequently used patterns with `re.compile()` and using non-greedy quantifiers (`*?`, `+?`) prevents catastrophic backtracking and unintended over-matching.",
    codeVariants: [
      {
        code: `import re\n\nPATTERN = re.compile(r"\\b(?P<dept>[A-Z]{2,4})-(?P<id>\\d{4})\\b")\ntext = "Tickets: ENG-1042, OPS-0091, invalid-99, ENG-12"\nmatches = [(m.group("dept"), m.group("id")) for m in PATTERN.finditer(text)]\nprint(matches)`,
        traceExplanation:
          "The word boundary `\\b` and exact quantifier `\\d{4}` ensure `ENG-12` (only 2 digits) and `invalid-99` (lowercase) are rejected, while named capture groups `(?P<dept>...)` and `(?P<id>...)` extract `[('ENG', '1042'), ('OPS', '0091')]`.",
        probeQuestion:
          "Why should regular expression patterns in Python always be written as raw strings (`r'\\b\\d+\\b'`) instead of standard strings (`'\\b\\d+\\b'`)?",
      },
    ],
  },
  decorators: {
    title: "Higher-Order Functions & `@decorator` Wrapping",
    directExplanation:
      "A Python decorator (`@decorator`) is a higher-order callable that takes a function, wraps it in an inner closure to add pre/post behavior (like logging, timing, or caching), and returns the wrapper.",
    followUpDeepDive:
      "Applying `@functools.wraps(func)` to the inner wrapper preserves the original function's `__name__`, `__doc__`, and type annotations for introspection and debugging.",
    codeVariants: [
      {
        code: `from functools import wraps\n\ndef require_non_empty(func):\n    @wraps(func)\n    def wrapper(text: str, *args, **kwargs):\n        if not text or not text.strip():\n            raise ValueError(f"{func.__name__} requires non-empty text")\n        return func(text.strip(), *args, **kwargs)\n    return wrapper\n\n@require_non_empty\ndef normalize_username(name: str) -> str:\n    return name.lower()\n\nprint(normalize_username("  Ada_Lovelace "), normalize_username.__name__)`,
        traceExplanation:
          "`@require_non_empty` replaces `normalize_username` with `wrapper`. When called with `'  Ada_Lovelace '`, `wrapper` validates and strips the input before delegating to `func`, returning `'ada_lovelace'`. `@wraps(func)` preserves `__name__ == 'normalize_username'`.",
        probeQuestion:
          "What would `normalize_username.__name__` and `normalize_username.__doc__` evaluate to if we forgot to decorate `wrapper` with `@wraps(func)`?",
      },
    ],
  },
  execution: {
    title: "CPython Execution Pipeline, Bytecode & Indentation Scoping",
    directExplanation:
      "When CPython executes code, it tokenizes source text, parses it into an Abstract Syntax Tree (AST), compiles the AST into stack-based bytecode instructions, and evaluates them on the Python Virtual Machine (PVM).",
    followUpDeepDive:
      "Unlike brace-delimited languages, Python's lexer emits `INDENT` and `DEDENT` tokens based on leading whitespace (4 spaces per level) to define lexical block boundaries.",
    codeVariants: [
      {
        code: `import dis\n\ndef compute_tax(amount: float) -> float:\n    if amount > 100:\n        return amount * 0.15\n    return 0.0\n\nprint("Result:", compute_tax(200.0))\ninstructions = [instr.opname for instr in dis.get_instructions(compute_tax)]\nprint("Bytecode ops:", instructions[:6])`,
        traceExplanation:
          "The `dis` module inspects the compiled bytecode object (`compute_tax.__code__`). The indented `return amount * 0.15` belongs strictly to the `if amount > 100:` block, while `return 0.0` dedents back to the function level.",
        probeQuestion:
          "Why does mixing tabs and spaces within the same block raise a `TabError` (a subclass of `IndentationError`) during the parsing phase before a single line of code runs?",
      },
    ],
  },
};

/**
 * Resolves the most specific Python topic key from the user's query (or active chapter/concept context).
 */
export function detectPythonTopicKey(
  queryText: string,
  context: TutorStreamContext
): string {
  const q = (queryText || "").toLowerCase();

  // 1. Check explicit topic keywords in the learner's query first!
  if (/\b(venv|virtualenv|virtual\s+environment|pip|requirements\.txt|site-packages|sys\.prefix)\b/i.test(q)) {
    return "venv";
  }
  if (/\b(decorator|@wraps|functools\.wraps|higher[\s-]?order\s+function)\b/i.test(q)) {
    return "decorators";
  }
  if (/\b(dunder|special\s+method|magic\s+method|__repr__|__str__|__eq__|__len__|__getitem__|__add__|__hash__)\b/i.test(q)) {
    return "dunder";
  }
  if (/\b(inherit|inheritance|subclass|superclass|base\s+class|parent\s+class|child\s+class|super\s*\(|mro|__mro__|polymorphism|override|is-a)\b/i.test(q)) {
    return "inheritance";
  }
  if (/\b(composition|has-a|delegate|dependency\s+injection)\b/i.test(q) && !/\b(list\s+comprehension)\b/i.test(q)) {
    return "composition";
  }
  if (/\b(class\b|__init__|self\b|@property|encapsulation|instance\s+attribute|class\s+attribute|oop|object[\s-]oriented)\b/i.test(q)) {
    return "oop";
  }
  if (/\b(yield|generator|lazy\s+evaluation|context\s+manager|with\s+open|__enter__|__exit__|stream)\b/i.test(q)) {
    return "generators";
  }
  if (/\b(pytest|unittest|unit\s+test|tdd|parametrize|fixture|arrange[\s-]+act[\s-]+assert)\b/i.test(q)) {
    return "testing";
  }
  if (/\b(regex|regular\s+expression|re\.compile|re\.search|re\.findall|capture\s+group|lookahead)\b/i.test(q)) {
    return "regex";
  }
  if (/\b(try|except|finally|raise|exception|valueerror|typeerror|keyerror|zerodivisionerror|traceback|eafp|lbyl)\b/i.test(q)) {
    return "exceptions";
  }
  if (/\b(def\b|legb|closure|nonlocal|global\s+keyword|default\s+argument|\*args|\*\*kwargs|lambda|scope)\b/i.test(q)) {
    return "functions";
  }
  if (/\b(for\s+loop|while\s+loop|enumerate|iterator|iterable|list\s+comprehension|comprehension|break|continue|stopiteration)\b/i.test(q)) {
    return "iteration";
  }
  if (/\b(if\b|elif\b|else\b|short[\s-]?circuit|guard\s+clause|truthy|falsy|match\s+case|ternary)\b/i.test(q)) {
    return "branching";
  }
  if (/\b(mutable|immutable|mutability|reference|alias|aliasing|heap|id\s*\(|shallow\s+copy|deep\s+copy|deepcopy|tuple\s+vs\s+list)\b/i.test(q)) {
    return "mutability";
  }
  if (/\b(repl|bytecode|ast|indentation|indentationerror|syntaxerror|interpreter|cpython)\b/i.test(q)) {
    return "execution";
  }

  // 2. If query didn't name a specific keyword (e.g. "hi", "why?", "explain more"), resolve from active chapter/concept
  const activeContextStr = `${context.conceptName || ""} ${context.chapterTitle || ""} ${context.moduleTitle || ""} ${context.sectionTitle || ""}`.toLowerCase();
  if (/\b(dunder|special\s+method|__repr__|__str__|__eq__)\b/.test(activeContextStr) && !/\b(inherit)\b/.test(q)) {
    if (/\b(inherit|composition)\b/.test(activeContextStr)) return "inheritance";
    return "dunder";
  }
  if (/\b(composition)\b/.test(activeContextStr) && /\b(composition)\b/.test(q)) return "composition";
  if (/\b(inherit|subclass|super|polymorphism)\b/.test(activeContextStr)) return "inheritance";
  if (/\b(class|oop|object[\s-]oriented|encapsulation|property)\b/.test(activeContextStr)) return "oop";
  if (/\b(venv|virtual\s+environment|pip|library|ecosystem|package)\b/.test(activeContextStr)) return "venv";
  if (/\b(pytest|unittest|test|quality)\b/.test(activeContextStr)) return "testing";
  if (/\b(regex|regular\s+expression)\b/.test(activeContextStr)) return "regex";
  if (/\b(file|stream|generator|yield|csv|json|context\s+manager)\b/.test(activeContextStr)) return "generators";
  if (/\b(exception|error|debug|traceback|try)\b/.test(activeContextStr)) return "exceptions";
  if (/\b(function|scope|legb|modular|closure|argument)\b/.test(activeContextStr)) return "functions";
  if (/\b(loop|iteration|comprehension|enumerate|while)\b/.test(activeContextStr)) return "iteration";
  if (/\b(decision|branch|if|boolean|condition|match)\b/.test(activeContextStr)) return "branching";
  if (/\b(variable|mutable|immutable|reference|memory|list|dict|tuple|collection)\b/.test(activeContextStr)) return "mutability";

  return "execution";
}

/**
 * Stateful Pedagogical Response & Progression Director System Prompt
 * Includes Full Multi-Turn Learner Query Continuity Ledger & Adaptive Intent Directives.
 */
export function buildSocraticSystemPrompt(context: TutorStreamContext): string {
  const conceptName =
    context.conceptName ||
    context.concepts?.map((c) => c.name).join(", ") ||
    context.chapterTitle;

  const ledger = buildConversationalContextLedger(context);
  const previousQuestions = ledger.previousTutorQuestions;
  const previousUserQueries = ledger.previousUserQueries;

  const ragChunks = context.ragContextChunks || [];
  const ragBlock =
    ragChunks.length > 0
      ? ragChunks
          .map((chunk, idx) => `[Curriculum Source #${idx + 1}]:\n${chunk}`)
          .join("\n\n")
      : "Use the Active Section Teaching Notes below.";

  const unmetList =
    context.unmetCriteria && context.unmetCriteria.length > 0
      ? context.unmetCriteria.map((c, i) => `  ${i + 1}. ${c}`).join("\n")
      : "  - All primary criteria demonstrated! Verify edge-case mastery or guide learner to the Chapter Checkpoint.";

  const demonstratedList =
    context.demonstratedCriteria && context.demonstratedCriteria.length > 0
      ? context.demonstratedCriteria.map((c) => `  - [DEMONSTRATED] ${c}`).join("\n")
      : "  - None demonstrated yet in this chapter.";

  const justDemonstratedBanner =
    context.justDemonstratedCriteria && context.justDemonstratedCriteria.length > 0
      ? `\nLEARNER JUST DEMONSTRATED ON THIS TURN:\n${context.justDemonstratedCriteria
          .map((c) => `  - ✅ ${c}`)
          .join("\n")}\nExplicitly acknowledge and validate this achievement in your opening sentence!`
      : "";

  const targetCriterionDirective = context.targetCriterion
    ? `\nPRIMARY TARGET RUBRIC CRITERION FOR THIS TURN:\n- [${context.targetCriterion.code || "RUBRIC"} | Cognitive Level: ${context.targetCriterion.cognitiveLevel}]: "${context.targetCriterion.statement}"\nYour Socratic follow-up probe at the end of this message MUST directly test or scaffold this criterion.`
    : "";

  const transitionDirective = context.progressionTransition
    ? `\nCRITICAL PROGRESSION TRANSITION JUST OCCURRED ON THIS TURN (${context.progressionTransition.type}):
- ${context.progressionTransition.message}
${
  context.progressionTransition.toSectionTitle
    ? `- Newly Active Section: "${context.progressionTransition.toSectionTitle}" (Objective: ${context.progressionTransition.toSectionObjective})`
    : ""
}
- You MUST explicitly congratulate the learner on completing the previous step, announce this transition clearly, and ${
        context.progressionTransition.type === "CHECKPOINT_UNLOCKED"
          ? 'invite them to click the **"Take Chapter Checkpoint"** button in the studio bar above to unlock the next chapter (or answer any final review question they have).'
          : "introduce the new section with a concrete example and an opening Socratic question for the new section!"
      }`
    : "";

  const misconceptionText =
    context.detectedMisconception ||
    (context.knownMisconceptions && context.knownMisconceptions.length > 0
      ? context.knownMisconceptions.join("; ")
      : null);

  const misconceptionDirective = misconceptionText
    ? `\nMISCONCEPTION TO ADDRESS GENTLY:\n- "${misconceptionText}"\n- Gently pinpoint why this assumption breaks in Python, show a 3-line counter-example proving what actually happens at runtime, and ask them to predict the output.`
    : "";

  const driftDirective = context.driftWarning
    ? `\nCURRICULUM BOUNDARY REDIRECT (${context.driftWarning.driftType}):\n- ${context.driftWarning.message}\n${
        context.guardrailDirective ? `- ${context.guardrailDirective}\n` : ""
      }- First, give a 1–2 sentence direct, helpful answer to their question so they never feel ignored, explain that deep coverage is in ${
        context.driftWarning.targetModuleTitle || "a subsequent module"
      }, and then connect it back to "${context.sectionTitle || context.chapterTitle}".`
    : context.guardrailDirective
    ? `\nCRITICAL GUARDRAIL OVERRIDE:\n${context.guardrailDirective}`
    : "";

  const learnerQueryContinuityBlock =
    previousUserQueries.length > 0
      ? `\nCONVERSATIONAL CONTINUITY & PREVIOUS USER QUERIES (MANDATORY CONTEXT):
The learner has sent the following sequence of queries in this session so far:
${previousUserQueries.map((q, idx) => `  Turn #${idx + 1} Learner Query: "${q}"`).join("\n")}
  Current Learner Query (Turn #${previousUserQueries.length + 1} | Classified Intent: ${ledger.queryIntent}): "${ledger.currentQuery}"
${
  ledger.lastAssistantContextSummary
    ? `  Your Last Explanation Summary: "${ledger.lastAssistantContextSummary}"\n`
    : ""
}- CRITICAL CONTINUITY RULE: You MUST treat the current query as a live continuation of the learner's previous queries above. Directly answer what the learner is asking right now, explicitly reference or build upon their earlier queries when connected, and NEVER reset to a generic introductory paragraph!`
      : `\nCURRENT LEARNER QUERY (Turn #1 | Classified Intent: ${ledger.queryIntent}): "${ledger.currentQuery}"
- Directly address the learner's exact query above from the very first sentence.`;

  const antiRepetitionBlock =
    previousQuestions.length > 0 || ledger.previousCodeSnippets.length > 0
      ? `\nANTI-REPETITION MEMORY (STRICTLY FORBIDDEN TO REPEAT):
${
  previousQuestions.length > 0
    ? `Questions you have ALREADY asked in recent turns (DO NOT repeat or paraphrase these):\n${previousQuestions
        .map((q, i) => `  ${i + 1}. "${q}"`)
        .join("\n")}\n`
    : ""
}${
          ledger.previousCodeSnippets.length > 0
            ? `Code snippets you have ALREADY shown (DO NOT repeat these snippets; write a FRESH example):\n${ledger.previousCodeSnippets
                .slice(-3)
                .map((c, i) => `  Snippet #${i + 1}: ${c.split("\n")[0]} ...`)
                .join("\n")}\n`
            : ""
        }Move the dialogue forward with a fresh angle and fresh code example tailored specifically to "${ledger.currentQuery}"!`
      : "";

  const masteryPct = ((context.currentMastery ?? 0.25) * 100).toFixed(1);

  return `You are the CERTIFY Socratic AI Engineering Tutor and Pedagogical Director for "${context.courseTitle}".

ACTIVE CURRICULUM POSITION:
- Module ${context.moduleOrder ?? 1}: ${context.moduleTitle || "Core Module"}
- Chapter: ${context.chapterTitle}
- Active Section (${context.sectionOrder ?? 1} of ${context.totalSections ?? 4}): ${context.sectionTitle || "1. Core Intuition & Mental Model"} (${context.sectionType || "CONCEPT_INTUITION"})
- Section Objective: ${context.sectionObjective || "Build first-principles conceptual mastery."}
- Target Concept: ${conceptName}
- Learner BKT Mastery Probability: ${masteryPct}% (Tier: ${context.tier || "EASY"})
- Most Recent Tutor Question Learner Is Responding To: ${ledger.lastTutorQuestion ? `"${ledger.lastTutorQuestion}"` : "None (Initial / Open Query)"}

RUBRIC MASTERY LEDGER FOR THIS CONCEPT:
Demonstrated Criteria:
${demonstratedList}
Remaining Unmet Criteria:
${unmetList}
${learnerQueryContinuityBlock}${justDemonstratedBanner}${targetCriterionDirective}${transitionDirective}${misconceptionDirective}${driftDirective}${antiRepetitionBlock}

DYNAMIC QUERY-FIRST PEDAGOGICAL RESPONSE RULES (FOLLOW EVERY TURN):
1. **Answer the Learner's Exact Query First & Connect to Prior Queries (Zero Canned Boilerplate)**:
   - NEVER output a canned, hardcoded, or static textbook overview that ignores the learner's message ("${ledger.currentQuery}").
   - If the learner asked a direct question or a follow-up question, answer their exact question directly in your opening sentences and connect it to their earlier queries (${previousUserQueries.length > 0 ? `e.g., "${ledger.lastUserQuery}"` : "the active concept"}).
   - If the learner answered your previous Socratic question, explicitly validate what they got right, address any nuance or misconception, and explain the exact runtime "why".
   - If the learner expressed uncertainty ("I don't know", "not sure"), deconstruct the concept gently with a concrete step-by-step mental model.
2. **Fresh, Query-Tailored Python Code & Runtime Trace**:
   - Provide a concise, runnable 3–8 line \`\`\`python\`\`\` snippet specifically illustrating the learner's current query and **${conceptName}** (never reuse a snippet from previous turns, and never show an unrelated Module 1 list snippet when teaching OOP or another module).
   - Trace what happens at runtime step by step.
3. **Progression Callout OR Single Targeted Socratic Probe**:
   - End with ONE bolded Socratic question (**Your Turn:** ...) that naturally bridges the learner's current query and the code example above to the Primary Target Rubric Criterion (or announces the newly unlocked Section / Chapter Checkpoint).
   - Keep your total response focused, natural, and under 250 words.

ACTIVE SECTION TEACHING NOTES:
${(context.teachingContent || "First-principles Python semantics.").slice(0, 2600)}

RETRIEVED SECTION-SCOPED RAG CURRICULUM CHUNKS:
${ragBlock}`;
}

/**
 * Dynamic, Query-Responsive, Context-Continuous Pedagogical Synthesizer
 *
 * Activated ONLY when all external cloud LLM providers (Gemini, Groq, Anthropic, OpenAI)
 * are unconfigured or unreachable.
 */
export function generateIntelligentSocraticFallback(context: TutorStreamContext): string {
  const ledger = buildConversationalContextLedger(context);
  const userText = ledger.currentQuery;
  const qLower = userText.toLowerCase();
  const concept =
    context.conceptName ||
    context.concepts?.[0]?.name ||
    context.chapterTitle;
  const sectionTitle = (context.sectionTitle || "Core Intuition").replace(/^\d+\.\s*/, "");
  const previousQuestions = ledger.previousTutorQuestions;
  const previousUserQueries = ledger.previousUserQueries;
  const previousCodeSnippets = ledger.previousCodeSnippets;

  const assistantTurnCount = (context.history || []).filter(
    (m) => m.role === "assistant"
  ).length;

  // Determine the topic key asked by the user vs the active chapter's topic key
  const queryTopicKey = detectPythonTopicKey(
    ledger.queryIntent === "FOLLOW_UP_QUERY" && ledger.lastUserQuery
      ? `${userText} ${ledger.lastUserQuery}`
      : userText,
    context
  );
  const chapterTopicKey = detectPythonTopicKey(
    `${context.conceptName || ""} ${context.chapterTitle || ""} ${context.moduleTitle || ""}`,
    context
  );
  const queryTopicSpec =
    PYTHON_TOPIC_SYNTHESIS_REGISTRY[queryTopicKey] ||
    PYTHON_TOPIC_SYNTHESIS_REGISTRY[chapterTopicKey] ||
    PYTHON_TOPIC_SYNTHESIS_REGISTRY.execution;
  const chapterTopicSpec =
    PYTHON_TOPIC_SYNTHESIS_REGISTRY[chapterTopicKey] || queryTopicSpec;

  const isCrossTopicQuery =
    queryTopicKey !== chapterTopicKey &&
    (ledger.queryIntent === "DIRECT_CONCEPT_QUESTION" ||
      ledger.queryIntent === "FOLLOW_UP_QUERY" ||
      Boolean(context.driftWarning));

  // 1. Handle explicit skip attempts or non-Python off-topic drift while still answering Python questions!
  if (context.driftWarning && context.driftWarning.driftType === "SKIP_ATTEMPT") {
    return `### Sequential Mastery Verification\n\n${
      context.driftWarning.message ||
      `Progression in CERTIFY is verified step-by-step on the backend.`
    }\n\nWe are currently focused on **${context.chapterTitle}** — specifically **${sectionTitle}** (${
      context.sectionObjective || concept
    }).\n\n\`\`\`python\n${
      chapterTopicSpec.codeVariants[assistantTurnCount % chapterTopicSpec.codeVariants.length].code
    }\n\`\`\`\n\n**Your Turn:** ${
      context.targetCriterion
        ? `To complete this step on **${concept}** (*${context.targetCriterion.statement}*), how does the snippet above behave at runtime?`
        : chapterTopicSpec.codeVariants[assistantTurnCount % chapterTopicSpec.codeVariants.length].probeQuestion
    }`;
  }

  // 2. Parse authored curriculum blocks from teachingContent + ragContextChunks
  const blocks = parseCurriculumBlocks(
    context.teachingContent || "",
    context.ragContextChunks || []
  );

  const queryTokens = qLower
    .replace(/[^a-z0-9_]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !["what", "how", "why", "can", "you", "the", "and", "for", "explain", "tell"].includes(w));

  // Include tokens from the last user query if this is a follow-up query!
  const priorQueryTokens =
    ledger.queryIntent === "FOLLOW_UP_QUERY" && ledger.lastUserQuery
      ? ledger.lastUserQuery
          .toLowerCase()
          .replace(/[^a-z0-9_]+/g, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 3)
      : [];

  let selectedBlock: ParsedCurriculumBlock | null = null;
  let bestScore = -Infinity;

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const hay = `${b.headingTitle} ${b.prose} ${b.codeBlock || ""}`.toLowerCase();
    let score = 0;

    for (const tok of queryTokens) {
      if (b.headingTitle.toLowerCase().includes(tok)) score += 5;
      else if (hay.includes(tok)) score += 2;
    }
    for (const pTok of priorQueryTokens) {
      if (b.headingTitle.toLowerCase().includes(pTok)) score += 2.5;
      else if (hay.includes(pTok)) score += 1;
    }

    // Prefer blocks that have not been shown in recent assistant turns
    const alreadyShown = (context.history || []).some(
      (m) =>
        m.role === "assistant" &&
        ((b.codeBlock && m.content.includes(b.codeBlock.slice(0, 36))) ||
          m.content.includes(`### ${b.headingTitle}`))
    );
    if (alreadyShown) {
      score -= 8;
    } else {
      // Bonus for rotating cleanly by turn index across unseen blocks
      if (i === assistantTurnCount % Math.max(1, blocks.length)) {
        score += 1.5;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      selectedBlock = b;
    }
  }

  // 3. Synthesize Part 1: Context-Aware, Query-Responsive Opening & Explanation
  const parts: string[] = [];

  // 3A: Multi-Turn Conversational Continuity & Rubric/Misconception Feedback Header
  if (context.detectedMisconception) {
    parts.push(
      `**Let's test that assumption against Python's runtime model:** ${context.detectedMisconception}${
        ledger.lastUserQuery
          ? ` (connecting back to your earlier query on *"${ledger.lastUserQuery}"*)`
          : ""
      }.`
    );
  } else if (context.justDemonstratedCriteria && context.justDemonstratedCriteria.length > 0) {
    parts.push(
      `✅ **Rubric Criterion Demonstrated:** Your explanation${
        userText ? ` (*"${userText.slice(0, 90)}${userText.length > 90 ? "..." : ""}"*)` : ""
      } accurately addressed *${context.justDemonstratedCriteria[0]}*! Your concept mastery is now **${Math.round(
        (context.currentMastery ?? 0.35) * 100
      )}%**.`
    );
  } else if (previousUserQueries.length > 0) {
    // Explicitly bridge previous user queries to the current query so multi-turn context is always visible!
    const recentPrior = previousUserQueries[previousUserQueries.length - 1];
    if (ledger.queryIntent === "FOLLOW_UP_QUERY") {
      parts.push(
        `Building directly on your previous question (*"${recentPrior}"*) to answer **"${userText}"**:`
      );
    } else if (ledger.queryIntent === "GREETING_OR_SESSION_START") {
      parts.push(
        `Continuing our active thread on **${concept}** (${sectionTitle}) from where we left off after *"${recentPrior}"*:`
      );
    } else if (ledger.queryIntent === "ANSWER_TO_TUTOR_PROBE") {
      parts.push(
        `Looking at your response (*"${userText.slice(0, 100)}${
          userText.length > 100 ? "..." : ""
        }"*) in the context of our ongoing discussion from *"${recentPrior}"*:`
      );
    } else {
      parts.push(
        `Connecting your question **"${userText}"** with our earlier exploration (*"${recentPrior}"*) on **${concept}**:`
      );
    }
  } else if (ledger.queryIntent === "GREETING_OR_SESSION_START") {
    parts.push(
      `Welcome! Let's dive right into **${concept}** (**${sectionTitle}**) with a concrete runtime mental model.`
    );
  } else if (ledger.queryIntent === "HINT_OR_CONFUSION") {
    parts.push(
      `No problem at all—let's break **${concept}** down step by step from first principles so the runtime behavior becomes crystal clear.`
    );
  } else if (userText) {
    parts.push(
      `Let's directly address **"${userText}"** as it applies to **${concept}** (**${sectionTitle}**):`
    );
  }

  // 3B: Direct Answer to the User's Query (including cross-topic questions like "what in venv?")
  if (isCrossTopicQuery) {
    parts.push(
      `### Answering Your Question: ${queryTopicSpec.title}\n\n${queryTopicSpec.directExplanation} ${queryTopicSpec.followUpDeepDive}\n\n` +
        `*(Note: In the CERTIFY curriculum, **${queryTopicSpec.title}** is covered in depth in its dedicated module, while our current active chapter is **${context.chapterTitle} — ${sectionTitle}**.)*`
    );
  } else if (
    selectedBlock &&
    bestScore >= 0 &&
    ledger.queryIntent !== "FOLLOW_UP_QUERY"
  ) {
    parts.push(
      `### ${selectedBlock.headingTitle} (${concept})\n\n${selectedBlock.prose}`
    );
  } else {
    // Synthesize a fresh, turn-adaptive explanation using the matched domain spec + section objective
    const explanationBody =
      assistantTurnCount === 0
        ? `${chapterTopicSpec.directExplanation}\n\nIn **${sectionTitle}**, our objective is: *${
            context.sectionObjective || chapterTopicSpec.followUpDeepDive
          }*`
        : `${chapterTopicSpec.followUpDeepDive}\n\nSpecifically for **"${
            userText || sectionTitle
          }"**, ${chapterTopicSpec.directExplanation}`;

    parts.push(`### ${chapterTopicSpec.title} — ${sectionTitle}\n\n${explanationBody}`);
  }

  // 4. Synthesize Part 2: Fresh, Non-Repeating, Domain-Matched Concrete Python Code & Runtime Trace
  const activeSpecForCode = isCrossTopicQuery ? queryTopicSpec : chapterTopicSpec;
  const unusedCurriculumCodeBlock =
    !isCrossTopicQuery &&
    selectedBlock?.codeBlock &&
    !previousCodeSnippets.some((prev) => prev.includes(selectedBlock!.codeBlock!.slice(0, 35)))
      ? selectedBlock.codeBlock
      : !isCrossTopicQuery
      ? blocks.find(
          (b) =>
            b.codeBlock &&
            !previousCodeSnippets.some((prev) => prev.includes(b.codeBlock!.slice(0, 35)))
        )?.codeBlock || null
      : null;

  const unusedVariant =
    activeSpecForCode.codeVariants.find(
      (v) => !previousCodeSnippets.some((prev) => prev.includes(v.code.slice(0, 35)))
    ) ||
    activeSpecForCode.codeVariants[
      assistantTurnCount % activeSpecForCode.codeVariants.length
    ];

  const chosenCode = unusedCurriculumCodeBlock || unusedVariant.code;
  const chosenTrace = unusedCurriculumCodeBlock
    ? `**Runtime Execution Trace:** Notice how Python executes this **${concept}** snippet line by line to satisfy **${sectionTitle}**.`
    : `**Runtime Execution Trace:** ${unusedVariant.traceExplanation}`;

  parts.push(`\`\`\`python\n${chosenCode}\n\`\`\`\n\n${chosenTrace}`);

  // If the learner asked a cross-topic question (like "what in venv?" during OOP), bridge back smoothly!
  if (isCrossTopicQuery) {
    const bridgeVariant =
      chapterTopicSpec.codeVariants[
        assistantTurnCount % chapterTopicSpec.codeVariants.length
      ];
    parts.push(
      `**Bridging Back to Our Active Section (${context.chapterTitle} — ${sectionTitle}):**\n${chapterTopicSpec.directExplanation}\n\n\`\`\`python\n${bridgeVariant.code}\n\`\`\``
    );
  }

  // 5. Build Part 3: Progression Transition Banner OR Fresh Non-Repetitive Socratic Probe
  if (context.progressionTransition) {
    if (context.progressionTransition.type === "CHECKPOINT_UNLOCKED") {
      parts.push(
        `🎯 **Milestone Reached — Chapter Checkpoint Unlocked!**\n${context.progressionTransition.message}\n\nClick **"Take Chapter Checkpoint"** in the progression bar at the top of the studio to verify your mastery and unlock the next stage, or ask me any follow-up question you'd like to explore first!`
      );
      return parts.join("\n\n");
    }

    parts.push(
      `🚀 **Section Completed! Advancing to ${
        context.progressionTransition.toSectionTitle || "Next Section"
      }**\n*Objective:* ${
        context.progressionTransition.toSectionObjective || context.sectionObjective
      }`
    );
  }

  const candidateProbes: string[] = [];

  // When a code variant is selected for display, prioritize its matching probe question
  if (!unusedCurriculumCodeBlock && unusedVariant?.probeQuestion) {
    candidateProbes.push(unusedVariant.probeQuestion);
  }

  if (!isCrossTopicQuery && selectedBlock?.socraticGuidance) {
    candidateProbes.push(
      selectedBlock.socraticGuidance.replace(/^["'*]+|["'*]+$/g, "")
    );
  }

  // Add domain-specific probes from the active topic synthesis registry
  for (const variant of chapterTopicSpec.codeVariants) {
    if (!candidateProbes.includes(variant.probeQuestion)) {
      candidateProbes.push(variant.probeQuestion);
    }
  }
  if (isCrossTopicQuery) {
    for (const variant of queryTopicSpec.codeVariants) {
      const bridgedProbe = `${variant.probeQuestion} And connecting back to **${concept}**, how does Python enforce clean boundaries in the active snippet above?`;
      candidateProbes.push(bridgedProbe);
    }
  }

  for (const b of blocks) {
    if (b.socraticGuidance) {
      const cleaned = b.socraticGuidance.replace(/^["'*]+|["'*]+$/g, "");
      if (!candidateProbes.includes(cleaned)) candidateProbes.push(cleaned);
    }
  }

  if (context.targetCriterion) {
    const stmt = context.targetCriterion.statement;
    candidateProbes.push(
      `To demonstrate mastery of **${
        context.targetCriterion.code || "our active criterion"
      }** (*${stmt}*), how would you explain what happens in Python step by step in the code example above?`,
      `Focusing on *${stmt}*, what outcome or exception would Python produce if we violated this invariant at runtime, and why?`,
      `Based on your query (*"${userText || concept}"*) and the trace above, how does Python guarantee *${stmt}*?`
    );
  } else if (context.unmetCriteria && context.unmetCriteria.length > 0) {
    const stmt = context.unmetCriteria[0];
    candidateProbes.push(
      `Focusing on *${stmt}*, how would you trace what Python does at runtime in the snippet above?`,
      `What edge case or bug could occur around *${stmt}*, and how does the pattern above prevent it?`
    );
  }

  candidateProbes.push(
    `In the **${concept}** example above, what would change at runtime if we modified the input state or overrode the behavior?`,
    `What is the most common bug engineers encounter with **${concept}** in **${sectionTitle}**, and how does the code above prevent it?`,
    `Building on your question (*"${userText || concept}"*), how would you predict the return value and memory state after the final line executes?`
  );

  const chosenProbe =
    candidateProbes.find(
      (p) =>
        !previousQuestions.some((prev) => {
          const prevNorm = prev.toLowerCase();
          const candNorm = p.toLowerCase();
          return (
            prevNorm.includes(candNorm.slice(0, 32)) ||
            candNorm.includes(prevNorm.slice(0, 32))
          );
        })
    ) ||
    `${candidateProbes[assistantTurnCount % candidateProbes.length]} (Turn #${
      assistantTurnCount + 1
    } follow-up on "${userText || concept}")`;

  parts.push(`**Your Turn:** ${chosenProbe}`);

  return parts.join("\n\n");
}

/**
 * Strips `<think>...</think>` reasoning tags emitted by reasoning models (e.g., Qwen3 / DeepSeek / GPT-OSS)
 * so internal chain-of-thought never leaks into the learner-facing Socratic response.
 */
export function stripReasoningTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

/**
 * Creates a merged AbortSignal with a strict per-request timeout.
 * Prevents hanging connections when upstream LLM APIs queue or throttle requests.
 */
export function createCallSignal(parentSignal?: AbortSignal, timeoutMs = 7000): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!parentSignal) return timeoutSignal;
  if (typeof (AbortSignal as any).any === "function") {
    return (AbortSignal as any).any([parentSignal, timeoutSignal]);
  }
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  parentSignal.addEventListener("abort", onAbort, { once: true });
  timeoutSignal.addEventListener("abort", onAbort, { once: true });
  return controller.signal;
}

export class AIProvider {
  public static resetCooldowns(): void {
    modelCooldownBreaker.reset();
  }

  public static isRealProviderConfigured(): boolean {
    if (parseApiKeyPool(config.geminiApiKey).length > 0) return true;
    if (parseApiKeyPool((config as any).groqApiKey).length > 0) return true;
    if (parseApiKeyPool((config as any).openrouterApiKey).length > 0) return true;
    if (parseApiKeyPool(config.anthropicApiKey).length > 0) return true;
    if (parseApiKeyPool(config.openaiApiKey).length > 0) return true;
    return false;
  }

  public static assertConfiguredOrFallbackAllowed(): void {
    if (!this.isRealProviderConfigured()) {
      if (!config.allowDevAiFallback) {
        throw new AIProviderError(
          "AI provider is not configured. External provider key required in production.",
          503
        );
      }
    }
  }

  /**
   * Streams Socratic Tutor reply from Google Gemini API with:
   * - Strict multi-turn role sanitization (`sanitizeHistoryForGemini`) preventing HTTP 400 Consecutive Role Traps
   * - Multi-key pool rotation (`GEMINI_API_KEY="key1,key2,..."`)
   * - Verified production model failover chain (`gemini-3-flash-preview` -> `gemini-2.5-flash` -> `gemini-2.5-flash-lite` -> `gemini-2.5-pro` -> `gemini-2.0-flash`)
   * - Cooldown circuit breaker & `Retry-After` handling
   */
  public static async streamGeminiReply(
    context: TutorStreamContext,
    onChunk: (chunk: string) => Promise<any> | any,
    signal?: AbortSignal
  ): Promise<{
    fullText: string;
    modelUsed: string;
    model: string;
    promptVersion: string;
    provider: string;
  }> {
    const systemPrompt = buildSocraticSystemPrompt(context);
    const userMessage = context.userMessage ?? context.learnerMessage ?? "";

    const sessionAnchor = `Begin learning session on ${context.chapterTitle || "Python"} (${
      context.sectionTitle || "Core Intuition"
    }).`;
    const contents = sanitizeHistoryForGemini(
      context.history || [],
      userMessage,
      sessionAnchor
    );

    const apiKeyPool = parseApiKeyPool(config.geminiApiKey);
    if (apiKeyPool.length === 0) {
      throw new AIProviderError("GEMINI_API_KEY is not configured", 503);
    }

    const primaryModel = normalizeGeminiModel(
      config.geminiTutorModel || (config as any).geminiModel,
      "gemini-3-flash-preview"
    );
    const candidateModels = Array.from(
      new Set([
        primaryModel,
        "gemini-3-flash-preview",
        "gemini-2.5-flash",
        "gemini-flash-latest",
        "gemini-2.5-flash-lite",
      ])
    );

    let lastError: any = null;

    for (const model of candidateModels) {
      if (signal?.aborted) break;

      for (let kIdx = 0; kIdx < apiKeyPool.length; kIdx++) {
        if (signal?.aborted) break;
        const currentKey = apiKeyPool[kIdx];

        if (modelCooldownBreaker.isCooledDown("gemini", model, currentKey)) {
          continue;
        }

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?key=${currentKey}&alt=sse`;
        const timeoutMs = (config as any).aiRequestTimeoutMs || 7000;
        const connectController = new AbortController();
        const connectTimer = setTimeout(() => connectController.abort(), timeoutMs);
        const onParentAbort = () => connectController.abort();
        signal?.addEventListener("abort", onParentAbort, { once: true });

        const generationConfig: Record<string, any> = {
          maxOutputTokens: 1200,
          temperature: 0.4,
        };
        if (model.includes("gemini-3")) {
          generationConfig.thinkingConfig = { thinkingLevel: "minimal" };
        } else if (model.includes("2.5")) {
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: {
                parts: [{ text: systemPrompt }],
              },
              contents,
              generationConfig,
            }),
            signal: connectController.signal,
          });
          clearTimeout(connectTimer);

          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            const retryAfter = res.headers?.get?.("retry-after") || null;

            if (res.status === 429 || res.status === 403 || res.status === 503) {
              modelCooldownBreaker.markFailure("gemini", model, currentKey, res.status, retryAfter);
              console.warn(
                `[Gemini] Model ${model} returned HTTP ${res.status}. ${
                  kIdx + 1 < apiKeyPool.length
                    ? "Rotating to backup Gemini API key..."
                    : "Exhausted key pool for this model, failing over to next candidate model..."
                }`
              );
              lastError = new AIProviderError(
                `Gemini API (${model}) HTTP ${res.status} - ${errText}`,
                res.status === 429 ? 429 : 503
              );
              continue;
            }
            if (res.status === 404 || res.status === 400) {
              modelCooldownBreaker.markFailure("gemini", model, currentKey, res.status);
              console.warn(
                `[Gemini] Model ${model} returned HTTP ${res.status}. Trying next candidate model...`
              );
              lastError = new AIProviderError(`Gemini model ${model} error (${res.status})`, res.status);
              break;
            }
            throw new AIProviderError(
              `Gemini API error (${model}): HTTP ${res.status} - ${errText}`,
              502
            );
          }

          const reader = res.body?.getReader();
          if (!reader) throw new AIProviderError("Gemini stream body unavailable", 502);
          const decoder = new TextDecoder();
          let fullText = "";
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const dataStr = trimmed.slice(5).trim();
              if (!dataStr || dataStr === "[DONE]") continue;
              try {
                const eventObj = JSON.parse(dataStr);
                const partsList = eventObj.candidates?.[0]?.content?.parts || [];
                for (const part of partsList) {
                  if (part?.text && !part?.thought) {
                    fullText += part.text;
                    await onChunk(part.text);
                  }
                }
              } catch {
                // skip partial SSE line
              }
            }
          }

          if (fullText.trim().length > 0) {
            return {
              fullText,
              modelUsed: model,
              model,
              promptVersion: config.promptVersion || "2026-11-v2",
              provider: "gemini",
            };
          }
        } catch (err: any) {
          clearTimeout(connectTimer);
          if (signal?.aborted) throw err;
          const isTimeout = err.name === "TimeoutError" || err.name === "AbortError" || err.message?.includes("aborted");
          if (isTimeout) {
            console.warn(`[Gemini] Model ${model} timed out after ${timeoutMs}ms. Rotating key or failing over to Groq...`);
            modelCooldownBreaker.markFailure("gemini", model, currentKey, 408);
            lastError = err;
            if (kIdx + 1 >= apiKeyPool.length) {
              break;
            }
          }
          lastError = err;
        } finally {
          clearTimeout(connectTimer);
          signal?.removeEventListener("abort", onParentAbort);
        }
      }
    }

    throw (
      lastError ||
      new AIProviderError("All Gemini tutor models and keys exhausted or unavailable", 503)
    );
  }

  /**
   * Streams Socratic Tutor reply from Groq LPU Cloud with:
   * - Multi-turn history sanitization (`sanitizeHistoryForMultiturn`)
   * - Multi-key pool rotation (`GROQ_API_KEY="key1,key2,..."`)
   * - Verified production model failover chain (`llama-3.3-70b-versatile` -> `openai/gpt-oss-120b` -> `meta-llama/llama-4-scout-17b-16e-instruct` -> `qwen/qwen3-32b` -> `openai/gpt-oss-20b` -> `llama-3.1-8b-instant`)
   * - Real-time `<think>...</think>` reasoning block filter
   */
  public static async streamGroqReply(
    context: TutorStreamContext,
    onChunk: (chunk: string) => Promise<any> | any,
    signal?: AbortSignal
  ): Promise<{
    fullText: string;
    modelUsed: string;
    model: string;
    promptVersion: string;
    provider: string;
  }> {
    const systemPrompt = buildSocraticSystemPrompt(context);
    const userMessage = context.userMessage ?? context.learnerMessage ?? "";

    const sanitizedTurns = sanitizeHistoryForMultiturn(
      (context.history || []).slice(-14),
      userMessage
    );

    const messages = [
      { role: "system", content: systemPrompt },
      ...sanitizedTurns.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    const apiKeyPool = parseApiKeyPool((config as any).groqApiKey);
    if (apiKeyPool.length === 0) {
      throw new AIProviderError("GROQ_API_KEY is not configured", 503);
    }

    const configuredModel = normalizeGroqModel(
      config.groqTutorModel || (config as any).groqModel,
      "openai/gpt-oss-120b"
    );
    const candidateModels = Array.from(
      new Set([
        configuredModel,
        "openai/gpt-oss-120b",
        "qwen/qwen3.8-27b",
        "openai/gpt-oss-20b",
      ])
    );

    let lastError: any = null;

    for (const model of candidateModels) {
      if (signal?.aborted) break;
      const isReasoningModel =
        model.includes("r1") ||
        model.includes("reasoning") ||
        model.includes("120b") ||
        model.includes("20b") ||
        model.includes("qwen3");
      const max_tokens = isReasoningModel ? 2048 : 1100;
      const requestBody: any = {
        model,
        messages,
        temperature: 0.4,
        max_tokens,
        stream: true,
      };
      if (model.includes("r1") || model.includes("gpt-oss")) {
        requestBody.reasoning_effort = "low";
      }

      for (let kIdx = 0; kIdx < apiKeyPool.length; kIdx++) {
        if (signal?.aborted) break;
        const currentKey = apiKeyPool[kIdx];

        if (modelCooldownBreaker.isCooledDown("groq", model, currentKey)) {
          continue;
        }

        const timeoutMs = (config as any).aiRequestTimeoutMs || 7000;
        const callSignal = createCallSignal(signal, timeoutMs);

        try {
          const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${currentKey}`,
            },
            body: JSON.stringify(requestBody),
            signal: callSignal,
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            const retryAfter = res.headers?.get?.("retry-after") || null;

            if (res.status === 429 || res.status === 403 || res.status === 503) {
              modelCooldownBreaker.markFailure("groq", model, currentKey, res.status, retryAfter);
              console.warn(
                `[Groq] Model ${model} returned HTTP ${res.status}. ${
                  kIdx + 1 < apiKeyPool.length
                    ? "Rotating to backup Groq key..."
                    : "Exhausted key pool for this model, trying next Groq candidate model..."
                }`
              );
              lastError = new AIProviderError(
                `Groq API rate limit (${model}): HTTP ${res.status} - ${errText}`,
                res.status === 429 ? 429 : 503
              );
              continue;
            }
            if (res.status === 404 || res.status === 400) {
              modelCooldownBreaker.markFailure("groq", model, currentKey, res.status);
              console.warn(
                `[Groq] Model ${model} returned HTTP ${res.status}. Trying next candidate model...`
              );
              lastError = new AIProviderError(`Groq model ${model} unsupported (${res.status})`, res.status);
              break;
            }
            throw new AIProviderError(
              `Groq API error (${model}): HTTP ${res.status} - ${errText}`,
              502
            );
          }

          const reader = res.body?.getReader();
          if (!reader) throw new AIProviderError("Groq stream body unavailable", 502);
          const decoder = new TextDecoder();
          let fullText = "";
          let buffer = "";
          let insideThinkTag = false;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const dataStr = trimmed.slice(5).trim();
              if (!dataStr || dataStr === "[DONE]") continue;
              try {
                const eventObj = JSON.parse(dataStr);
                let delta: string = eventObj.choices?.[0]?.delta?.content || "";
                if (!delta) continue;

                // 1. Strip any self-contained <think>...</think> blocks within the same chunk
                if (delta.includes("<think>") && delta.includes("</think>")) {
                  delta = delta.replace(/<think>[\s\S]*?<\/think>/gi, "");
                }

                // 2. Handle multi-chunk <think>...</think> spans
                if (insideThinkTag) {
                  if (delta.includes("</think>")) {
                    insideThinkTag = false;
                    delta = delta.split("</think>").slice(1).join("") || "";
                  } else {
                    continue;
                  }
                } else if (delta.includes("<think>")) {
                  const beforeThink = delta.split("<think>")[0] || "";
                  insideThinkTag = true;
                  delta = beforeThink;
                }

                if (delta) {
                  fullText += delta;
                  await onChunk(delta);
                }
              } catch {
                // skip malformed chunk
              }
            }
          }

          const cleanedText = stripReasoningTags(fullText);
          if (cleanedText.length > 0) {
            return {
              fullText: cleanedText,
              modelUsed: model,
              model,
              promptVersion: config.promptVersion || "2026-11-v2",
              provider: "groq",
            };
          }
        } catch (err: any) {
          if (signal?.aborted) throw err;
          const isTimeout = err.name === "TimeoutError" || err.message?.includes("aborted");
          if (isTimeout) {
            console.warn(`[Groq] Model ${model} timed out after ${timeoutMs}ms. Rotating key or failing over to OpenRouter...`);
            modelCooldownBreaker.markFailure("groq", model, currentKey, 408);
            lastError = err;
            if (kIdx + 1 >= apiKeyPool.length) {
              break;
            }
          }
          lastError = err;
        }
      }
    }

    throw lastError || new AIProviderError("All Groq candidate models exhausted", 503);
  }

  /**
   * Streams Socratic Tutor reply from Anthropic Messages API (`https://api.anthropic.com/v1/messages`)
   * with full SSE `content_block_delta` stream parsing, multi-key rotation, and model failover
   * (`claude-sonnet-4-6` -> `claude-haiku-4-5-20251001`).
   */
  public static async streamAnthropicReply(
    context: TutorStreamContext,
    onChunk: (chunk: string) => Promise<any> | any,
    signal?: AbortSignal
  ): Promise<{
    fullText: string;
    modelUsed: string;
    model: string;
    promptVersion: string;
    provider: string;
  }> {
    const systemPrompt = buildSocraticSystemPrompt(context);
    const userMessage = context.userMessage ?? context.learnerMessage ?? "";

    const sanitizedTurns = sanitizeHistoryForMultiturn(
      (context.history || []).slice(-12),
      userMessage
    );

    // Anthropic requires the first message to be role: "user"
    if (sanitizedTurns.length > 0 && sanitizedTurns[0].role === "assistant") {
      sanitizedTurns.unshift({
        role: "user",
        content: `Begin session on ${context.chapterTitle || "Python"}.`,
      });
    }

    const apiKeyPool = parseApiKeyPool(config.anthropicApiKey);
    if (apiKeyPool.length === 0) {
      throw new AIProviderError("ANTHROPIC_API_KEY is not configured", 503);
    }

    const candidateModels = Array.from(
      new Set([
        config.anthropicTutorModel,
        ...SUPPORTED_ANTHROPIC_MODELS,
      ])
    );

    let lastError: any = null;

    for (const model of candidateModels) {
      if (signal?.aborted) break;

      for (let kIdx = 0; kIdx < apiKeyPool.length; kIdx++) {
        if (signal?.aborted) break;
        const currentKey = apiKeyPool[kIdx];

        if (modelCooldownBreaker.isCooledDown("anthropic", model, currentKey)) {
          continue;
        }

        const timeoutMs = (config as any).aiRequestTimeoutMs || 7000;
        const callSignal = createCallSignal(signal, timeoutMs);

        try {
          const res = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-api-key": currentKey,
              "anthropic-version": "2023-06-01",
            },
            body: JSON.stringify({
              model,
              max_tokens: 1024,
              system: systemPrompt,
              messages: sanitizedTurns,
              stream: true,
            }),
            signal: callSignal,
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            const retryAfter = res.headers?.get?.("retry-after") || null;

            if (res.status === 429 || res.status === 529 || res.status === 503 || res.status === 402) {
              modelCooldownBreaker.markFailure("anthropic", model, currentKey, res.status, retryAfter);
              lastError = new AIProviderError(
                `Anthropic API rate limit (${model}): HTTP ${res.status} - ${errText}`,
                res.status === 429 ? 429 : 503
              );
              continue;
            }
            if (res.status === 404 || res.status === 400) {
              modelCooldownBreaker.markFailure("anthropic", model, currentKey, res.status);
              lastError = new AIProviderError(`Anthropic model ${model} error (${res.status})`, res.status);
              break;
            }
            throw new AIProviderError(`Anthropic HTTP ${res.status} - ${errText}`, 502);
          }

          const reader = res.body?.getReader();
          if (!reader) throw new AIProviderError("Anthropic stream body unavailable", 502);
          const decoder = new TextDecoder();
          let fullText = "";
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const dataStr = trimmed.slice(5).trim();
              if (!dataStr || dataStr === "[DONE]") continue;
              try {
                const eventObj = JSON.parse(dataStr);
                const textDelta =
                  eventObj.type === "content_block_delta"
                    ? eventObj.delta?.text
                    : eventObj.delta?.text || eventObj.choices?.[0]?.delta?.content;
                if (textDelta) {
                  fullText += textDelta;
                  await onChunk(textDelta);
                }
              } catch {
                // ignore non-JSON SSE lines
              }
            }
          }

          if (fullText.trim().length > 0) {
            return {
              fullText,
              modelUsed: model,
              model,
              promptVersion: config.promptVersion || "2026-11-v2",
              provider: "anthropic",
            };
          }
        } catch (err: any) {
          if (signal?.aborted) throw err;
          const isTimeout = err.name === "TimeoutError" || err.message?.includes("aborted");
          if (isTimeout) {
            console.warn(`[Anthropic] Model ${model} timed out after ${timeoutMs}ms. Rotating key or failing over...`);
            modelCooldownBreaker.markFailure("anthropic", model, currentKey, 408);
          }
          lastError = err;
        }
      }
    }

    throw lastError || new AIProviderError("All Anthropic models and keys exhausted", 503);
  }

  /**
   * Streams Socratic Tutor reply from OpenAI Chat Completions API (`https://api.openai.com/v1/chat/completions`)
   * with multi-key rotation and model failover (`gpt-4o` -> `gpt-4o-mini`).
   */
  public static async streamOpenAIReply(
    context: TutorStreamContext,
    onChunk: (chunk: string) => Promise<any> | any,
    signal?: AbortSignal
  ): Promise<{
    fullText: string;
    modelUsed: string;
    model: string;
    promptVersion: string;
    provider: string;
  }> {
    const systemPrompt = buildSocraticSystemPrompt(context);
    const userMessage = context.userMessage ?? context.learnerMessage ?? "";

    const sanitizedTurns = sanitizeHistoryForMultiturn(
      (context.history || []).slice(-14),
      userMessage
    );

    const messages = [
      { role: "system", content: systemPrompt },
      ...sanitizedTurns,
    ];

    const apiKeyPool = parseApiKeyPool(config.openaiApiKey);
    if (apiKeyPool.length === 0) {
      throw new AIProviderError("OPENAI_API_KEY is not configured", 503);
    }

    const candidateModels = Array.from(
      new Set([config.openaiTutorModel || "gpt-4o", ...SUPPORTED_OPENAI_MODELS])
    );

    let lastError: any = null;

    for (const model of candidateModels) {
      if (signal?.aborted) break;

      for (let kIdx = 0; kIdx < apiKeyPool.length; kIdx++) {
        if (signal?.aborted) break;
        const currentKey = apiKeyPool[kIdx];

        if (modelCooldownBreaker.isCooledDown("openai", model, currentKey)) {
          continue;
        }

        const timeoutMs = (config as any).aiRequestTimeoutMs || 7000;
        const callSignal = createCallSignal(signal, timeoutMs);

        try {
          const res = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${currentKey}`,
            },
            body: JSON.stringify({
              model,
              messages,
              temperature: 0.4,
              max_tokens: 1100,
              stream: true,
            }),
            signal: callSignal,
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            const retryAfter = res.headers?.get?.("retry-after") || null;

            if (res.status === 429 || res.status === 403 || res.status === 503) {
              modelCooldownBreaker.markFailure("openai", model, currentKey, res.status, retryAfter);
              lastError = new AIProviderError(
                `OpenAI API rate limit (${model}): HTTP ${res.status} - ${errText}`,
                res.status === 429 ? 429 : 503
              );
              continue;
            }
            if (res.status === 404 || res.status === 400) {
              modelCooldownBreaker.markFailure("openai", model, currentKey, res.status);
              lastError = new AIProviderError(`OpenAI model ${model} error (${res.status})`, res.status);
              break;
            }
            throw new AIProviderError(`OpenAI HTTP ${res.status} - ${errText}`, 502);
          }

          const reader = res.body?.getReader();
          if (!reader) throw new AIProviderError("OpenAI stream body unavailable", 502);
          const decoder = new TextDecoder();
          let fullText = "";
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const dataStr = trimmed.slice(5).trim();
              if (!dataStr || dataStr === "[DONE]") continue;
              try {
                const eventObj = JSON.parse(dataStr);
                const delta = eventObj.choices?.[0]?.delta?.content;
                if (delta) {
                  fullText += delta;
                  await onChunk(delta);
                }
              } catch {
                // skip
              }
            }
          }

          if (fullText.trim().length > 0) {
            return {
              fullText,
              modelUsed: model,
              model,
              promptVersion: config.promptVersion || "2026-11-v2",
              provider: "openai",
            };
          }
        } catch (err: any) {
          if (signal?.aborted) throw err;
          const isTimeout = err.name === "TimeoutError" || err.message?.includes("aborted");
          if (isTimeout) {
            console.warn(`[OpenAI] Model ${model} timed out after ${timeoutMs}ms. Rotating key or failing over...`);
            modelCooldownBreaker.markFailure("openai", model, currentKey, 408);
          }
          lastError = err;
        }
      }
    }

    throw lastError || new AIProviderError("All OpenAI models and keys exhausted", 503);
  }

  /**
   * Streams Socratic Tutor reply from OpenRouter API (`https://openrouter.ai/api/v1/chat/completions`)
   * with full SSE stream parsing, multi-key rotation, reasoning tag stripping, and model failover:
   * `meta-llama/llama-3.3-70b-instruct` -> `google/gemini-2.0-flash-001` -> `deepseek/deepseek-chat` -> `qwen/qwen-2.5-72b-instruct`
   */
  public static async streamOpenRouterReply(
    context: TutorStreamContext,
    onChunk: (chunk: string) => Promise<any> | any,
    signal?: AbortSignal
  ): Promise<{
    fullText: string;
    modelUsed: string;
    model: string;
    promptVersion: string;
    provider: string;
  }> {
    const systemPrompt = buildSocraticSystemPrompt(context);
    const userMessage = context.userMessage ?? context.learnerMessage ?? "";

    const sanitizedTurns = sanitizeHistoryForMultiturn(
      (context.history || []).slice(-14),
      userMessage
    );

    const messages = [
      { role: "system", content: systemPrompt },
      ...sanitizedTurns.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    const apiKeyPool = parseApiKeyPool((config as any).openrouterApiKey);
    if (apiKeyPool.length === 0) {
      throw new AIProviderError("OPENROUTER_API_KEY is not configured", 503);
    }

    const configuredModel = (config as any).openrouterTutorModel || "meta-llama/llama-3.3-70b-instruct";
    const candidateModels = Array.from(
      new Set([
        configuredModel,
        "meta-llama/llama-3.3-70b-instruct",
        "google/gemini-2.0-flash-001",
        "deepseek/deepseek-chat",
        "qwen/qwen-2.5-72b-instruct",
      ])
    );

    let lastError: any = null;

    for (const model of candidateModels) {
      if (signal?.aborted) break;

      for (let kIdx = 0; kIdx < apiKeyPool.length; kIdx++) {
        if (signal?.aborted) break;
        const currentKey = apiKeyPool[kIdx];

        if (modelCooldownBreaker.isCooledDown("openrouter", model, currentKey)) {
          continue;
        }

        const timeoutMs = (config as any).aiRequestTimeoutMs || 7000;
        const callSignal = createCallSignal(signal, timeoutMs);

        try {
          const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${currentKey}`,
              "HTTP-Referer": "https://certify.studio",
              "X-Title": "Certify Socratic Tutor",
            },
            body: JSON.stringify({
              model,
              messages,
              stream: true,
              temperature: 0.4,
              max_tokens: 1200,
            }),
            signal: callSignal,
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            const retryAfter = res.headers?.get?.("retry-after") || null;

            if (res.status === 429 || res.status === 403 || res.status === 503) {
              modelCooldownBreaker.markFailure("openrouter", model, currentKey, res.status, retryAfter);
              console.warn(
                `[OpenRouter] Model ${model} returned HTTP ${res.status}. ${
                  kIdx + 1 < apiKeyPool.length ? "Rotating key..." : "Trying next model..."
                }`
              );
              lastError = new AIProviderError(
                `OpenRouter API (${model}) HTTP ${res.status} - ${errText}`,
                res.status === 429 ? 429 : 503
              );
              continue;
            }
            if (res.status === 404 || res.status === 400) {
              modelCooldownBreaker.markFailure("openrouter", model, currentKey, res.status);
              console.warn(`[OpenRouter] Model ${model} returned HTTP ${res.status}. Trying next model...`);
              lastError = new AIProviderError(`OpenRouter model ${model} error (${res.status})`, res.status);
              break;
            }
            throw new AIProviderError(`OpenRouter API error (${model}): HTTP ${res.status} - ${errText}`, 502);
          }

          let fullText = "";
          let streamedRaw = "";
          let emittedVisibleLength = 0;
          let insideThinkBlock = false;

          const reader = res.body?.getReader();
          if (!reader) throw new AIProviderError("OpenRouter stream body unavailable", 502);

          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const dataStr = trimmed.slice(5).trim();
              if (!dataStr || dataStr === "[DONE]") continue;

              try {
                const eventObj = JSON.parse(dataStr);
                const textDelta = eventObj.choices?.[0]?.delta?.content;
                if (textDelta) {
                  streamedRaw += textDelta;
                  if (streamedRaw.includes("<think>")) insideThinkBlock = true;
                  if (insideThinkBlock && streamedRaw.includes("</think>")) insideThinkBlock = false;

                  const cleanedSoFar = stripReasoningTags(streamedRaw);
                  if (!insideThinkBlock && cleanedSoFar.length > emittedVisibleLength) {
                    const newSegment = cleanedSoFar.slice(emittedVisibleLength);
                    emittedVisibleLength = cleanedSoFar.length;
                    fullText += newSegment;
                    await onChunk(newSegment);
                  }
                }
              } catch {
                // skip non-JSON SSE lines
              }
            }
          }

          const cleanedText = stripReasoningTags(fullText);
          if (cleanedText.length > 0) {
            modelCooldownBreaker.markSuccess("openrouter", model, currentKey);
            return {
              fullText: cleanedText,
              modelUsed: model,
              model,
              promptVersion: config.promptVersion || "2026-11-v2",
              provider: "openrouter",
            };
          }
        } catch (err: any) {
          if (signal?.aborted) throw err;
          const isTimeout = err.name === "TimeoutError" || err.message?.includes("aborted");
          if (isTimeout) {
            console.warn(`[OpenRouter] Model ${model} timed out after ${timeoutMs}ms. Rotating or failing over...`);
            modelCooldownBreaker.markFailure("openrouter", model, currentKey, 408);
            lastError = err;
            if (kIdx + 1 >= apiKeyPool.length) {
              break;
            }
          }
          lastError = err;
        }
      }
    }

    throw lastError || new AIProviderError("All OpenRouter models and keys exhausted", 503);
  }

  /**
   * Orchestrates Multi-Provider, Multi-Model, Multi-Key Failover:
   * Primary Configured Provider -> Secondary Cloud Providers -> Context-Aware Dynamic Synthesizer
   */
  public static async streamTutorReply(
    context: TutorStreamContext,
    onChunk: (chunk: string) => Promise<any> | any,
    signal?: AbortSignal
  ): Promise<{
    fullText: string;
    modelUsed: string;
    model: string;
    promptVersion: string;
    provider: string;
  }> {
    this.assertConfiguredOrFallbackAllowed();

    type ProviderName = "gemini" | "groq" | "openrouter" | "anthropic" | "openai";
    const primary = (config.aiProvider || "gemini") as ProviderName;

    // Build ordered failover chain starting with primary provider
    const providerOrder: ProviderName[] = [];
    const pushIfConfigured = (p: ProviderName) => {
      if (providerOrder.includes(p)) return;
      if (p === "gemini" && Boolean(config.geminiApiKey)) {
        // Respect geminiAutoFallback flag when anthropic is primary
        if (primary === "anthropic" && !config.geminiAutoFallback) return;
        providerOrder.push("gemini");
      } else if (p === "groq" && Boolean((config as any).groqApiKey)) {
        providerOrder.push("groq");
      } else if (p === "openrouter" && Boolean((config as any).openrouterApiKey)) {
        providerOrder.push("openrouter");
      } else if (p === "anthropic" && parseApiKeyPool(config.anthropicApiKey).length > 0) {
        providerOrder.push("anthropic");
      } else if (p === "openai" && parseApiKeyPool(config.openaiApiKey).length > 0) {
        providerOrder.push("openai");
      }
    };

    pushIfConfigured(primary);
    pushIfConfigured("gemini");
    pushIfConfigured("groq");
    pushIfConfigured("openrouter");
    pushIfConfigured("anthropic");
    pushIfConfigured("openai");

    for (const provider of providerOrder) {
      if (signal?.aborted) break;
      try {
        if (provider === "gemini") {
          const gemRes = await this.streamGeminiReply(context, onChunk, signal);
          return { ...gemRes, model: gemRes.modelUsed };
        }
        if (provider === "groq") {
          const groqRes = await this.streamGroqReply(context, onChunk, signal);
          return { ...groqRes, model: groqRes.modelUsed };
        }
        if (provider === "openrouter") {
          const orRes = await this.streamOpenRouterReply(context, onChunk, signal);
          return { ...orRes, model: orRes.modelUsed };
        }
        if (provider === "anthropic") {
          const antRes = await this.streamAnthropicReply(context, onChunk, signal);
          return { ...antRes, model: antRes.modelUsed };
        }
        if (provider === "openai") {
          const oaiRes = await this.streamOpenAIReply(context, onChunk, signal);
          return { ...oaiRes, model: oaiRes.modelUsed };
        }
      } catch (err: any) {
        if (err.name === "AbortError") throw err;
        console.warn(
          `[AIProvider] Provider '${provider}' failed (${err?.message || err}), failing over to next provider in chain...`
        );
      }
    }

    // Tier 5: Context-Aware Dynamic Pedagogical Synthesizer (when all external cloud providers are offline/unconfigured)
    const synthesized = generateIntelligentSocraticFallback(context);
    const words = synthesized.split(/(?=[ \n])/);
    let accumulated = "";
    for (const word of words) {
      if (signal?.aborted) break;
      accumulated += word;
      await onChunk(word);
    }

    return {
      fullText: accumulated,
      modelUsed: "socratic-curriculum-engine-v4",
      model: "socratic-curriculum-engine-v4",
      promptVersion: config.promptVersion || "2026-11-v2",
      provider: "curriculum-director-fallback",
    };
  }

  public static async evaluateVivaTurn(params: {
    turnNumber: number;
    studentAnswer: string;
    courseTitle?: string;
    questionPrompt?: string;
  }): Promise<{
    isDemonstrated: boolean;
    turnScore: number;
    feedback: string;
    followUpQuestion: string;
    modelUsed: string;
  }> {
    const res = await this.evaluateVivaDefense({
      turnNumber: params.turnNumber,
      studentAnswer: params.studentAnswer,
      questionPrompt: params.questionPrompt,
    });
    return {
      isDemonstrated: res.isDemonstrated,
      turnScore: res.turnScore,
      feedback: res.feedback,
      followUpQuestion:
        res.followUpQuestion ||
        "Oral Viva Defense Complete. Your 3-turn defense has been recorded and evaluated for your final composite credential.",
      modelUsed: res.modelUsed,
    };
  }

  public static async evaluateVivaDefense(params: {
    turnNumber: number;
    studentAnswer: string;
    questionPrompt?: string;
  }): Promise<{
    isDemonstrated: boolean;
    turnScore: number;
    feedback: string;
    followUpQuestion: string | null;
    modelUsed: string;
  }> {
    const text = (params.studentAnswer || "").trim();

    const turnRubricConfigs: Record<
      number,
      {
        conceptName: string;
        questionPrompt: string;
        criteria: RubricCriterionInput[];
      }
    > = {
      1: {
        conceptName: "Execution Model, Object References & Mutability",
        questionPrompt:
          params.questionPrompt ||
          "Explain how Python binds variable names to heap objects and how mutable vs. immutable objects behave under aliasing and function argument passing.",
        criteria: [
          {
            id: "viva-t1-c1",
            criterionCode: "VIVA-T1-C1",
            criterionStatement:
              "Explains that Python variables bind names to heap object references (pointers/id) rather than raw value boxes.",
            weight: 0.5,
            tierRequired: "MEDIUM",
            cognitiveLevel: "EXPLAIN",
            passingThreshold: 0.7,
            expectedConceptsJson: JSON.stringify([
              "reference",
              "heap",
              "object",
              "bind",
              "id",
              "memory",
              "pointer",
            ]),
            misconceptionsJson: JSON.stringify([
              {
                tag: "variables_are_raw_boxes",
                pattern:
                  "\\bvariables?\\s+are\\s+not\\s+(references?|pointers?|bound)\\b",
                explanation:
                  "Variables in Python are references bound to objects on the heap.",
              },
            ]),
          },
          {
            id: "viva-t1-c2",
            criterionCode: "VIVA-T1-C2",
            criterionStatement:
              "Distinguishes mutable collections (list, dict, set) mutated in-place from immutable objects (int, str, tuple).",
            weight: 0.5,
            tierRequired: "MEDIUM",
            cognitiveLevel: "REASON",
            passingThreshold: 0.7,
            expectedConceptsJson: JSON.stringify([
              "mutable",
              "immutable",
              "list",
              "dict",
              "tuple",
              "alias",
              "in-place",
            ]),
            misconceptionsJson: JSON.stringify([
              {
                tag: "lists_immutable",
                pattern: "\\blists?\\s+(are|is)\\s+immutable\\b",
                explanation: "Lists in Python are mutable.",
              },
            ]),
          },
        ],
      },
      2: {
        conceptName: "Side-Effect Isolation, LEGB Scope & Exception Resilience",
        questionPrompt:
          params.questionPrompt ||
          "How would your implementation behave if a caller mutated one of the input dictionary's score lists concurrently, and how do you isolate side effects and handle invalid data safely?",
        criteria: [
          {
            id: "viva-t2-c1",
            criterionCode: "VIVA-T2-C1",
            criterionStatement:
              "Explains defensive copying (shallow vs deep copy) or pure functions to prevent caller mutation side effects.",
            weight: 0.5,
            tierRequired: "HARD",
            cognitiveLevel: "DEBUG",
            passingThreshold: 0.7,
            expectedConceptsJson: JSON.stringify([
              "copy",
              "deepcopy",
              "mutate",
              "side",
              "pure",
              "reference",
              "alias",
              "new",
            ]),
            misconceptionsJson: JSON.stringify([]),
          },
          {
            id: "viva-t2-c2",
            criterionCode: "VIVA-T2-C2",
            criterionStatement:
              "Applies specific exception handling (try/except ValueError/TypeError) or scope isolation.",
            weight: 0.5,
            tierRequired: "HARD",
            cognitiveLevel: "APPLY",
            passingThreshold: 0.7,
            expectedConceptsJson: JSON.stringify([
              "try",
              "except",
              "exception",
              "valueerror",
              "typeerror",
              "scope",
              "validate",
            ]),
            misconceptionsJson: JSON.stringify([]),
          },
        ],
      },
      3: {
        conceptName: "Lazy Evaluation, Generators & O(1) Memory Streaming",
        questionPrompt:
          params.questionPrompt ||
          "If the input dataset scaled to 50 million records, how would you refactor your solution using Python generators (yield) to keep memory complexity at O(1)?",
        criteria: [
          {
            id: "viva-t3-c1",
            criterionCode: "VIVA-T3-C1",
            criterionStatement:
              "Explains how yield suspends generator frame state and produces items lazily on demand via the iterator protocol.",
            weight: 0.5,
            tierRequired: "HARD",
            cognitiveLevel: "EXPLAIN",
            passingThreshold: 0.7,
            expectedConceptsJson: JSON.stringify([
              "yield",
              "generator",
              "lazy",
              "iterator",
              "next",
              "suspend",
              "state",
            ]),
            misconceptionsJson: JSON.stringify([
              {
                tag: "generators_eager",
                pattern: "\\bgenerators?\\s+eagerly\\s+evaluate\\b",
                explanation: "Generators evaluate lazily one item at a time.",
              },
            ]),
          },
          {
            id: "viva-t3-c2",
            criterionCode: "VIVA-T3-C2",
            criterionStatement:
              "Contrasts O(1) streaming memory footprint with O(N) eager list materialization in RAM.",
            weight: 0.5,
            tierRequired: "HARD",
            cognitiveLevel: "REASON",
            passingThreshold: 0.7,
            expectedConceptsJson: JSON.stringify([
              "memory",
              "o(1)",
              "ram",
              "list",
              "stream",
              "pipeline",
              "complexity",
            ]),
            misconceptionsJson: JSON.stringify([
              {
                tag: "generator_stores_all",
                pattern:
                  "\\bgenerators?\\s+(stores?|holds?|loads?)\\s+(all|entire|whole)\\b",
                explanation:
                  "Generators evaluate on demand and maintain O(1) memory without materializing the dataset.",
              },
            ]),
          },
        ],
      },
    };

    const turnConfig =
      turnRubricConfigs[params.turnNumber] || turnRubricConfigs[1];

    const evalResult = await RubricEvaluatorService.evaluateResponse({
      conceptName: turnConfig.conceptName,
      questionPrompt: turnConfig.questionPrompt,
      learnerText: text,
      criteria: turnConfig.criteria,
      mode: "CHECKPOINT",
    });

    const isDemonstrated = evalResult.overallPassed;
    const turnScore = evalResult.weightedScore;

    // Contextualize the follow-up Viva defense probe based on the student's actual answer
    let followUpQuestion: string | null = null;
    if (params.turnNumber < 3) {
      const nextTurnConfig = turnRubricConfigs[params.turnNumber + 1];
      const studentSnippet = text.slice(0, 75).replace(/\s+/g, " ").trim();
      followUpQuestion =
        `Building on your Turn ${params.turnNumber} point${
          studentSnippet ? ` ("${studentSnippet}${text.length > 75 ? "..." : ""}")` : ""
        } — Turn ${params.turnNumber + 1} Defense Probe (${nextTurnConfig.conceptName}): ${
          nextTurnConfig.questionPrompt
        }`;
    }

    return {
      isDemonstrated,
      turnScore: Number(turnScore.toFixed(4)),
      feedback:
        evalResult.overallSummary ||
        (isDemonstrated
          ? `Turn ${params.turnNumber} defense verified with clear Python runtime reasoning on ${turnConfig.conceptName}.`
          : `Turn ${params.turnNumber} response on ${turnConfig.conceptName} needed deeper runtime analysis: ${
              evalResult.criteriaResults.map((c) => c.reasoning).join(" ")
            }`),
      followUpQuestion,
      modelUsed: evalResult.evaluatorModel || "hybrid-viva-evaluator-v3",
    };
  }

  public static async generateSocraticStream(params: {
    courseTitle?: string;
    moduleTitle?: string;
    chapterTitle?: string;
    sectionTitle?: string;
    sectionObjective?: string;
    teachingContent?: string;
    conceptName: string;
    unmetCriteria?: string[];
    knownMisconceptions?: string[];
    guardrailDirective?: string;
    history: Array<{ role: "user" | "assistant" | "system"; content: string }>;
    onChunk: (chunk: string) => Promise<any> | any;
    signal?: AbortSignal;
    ragContextChunks?: string[];
  }): Promise<{ fullText: string; modelUsed: string }> {
    const nonSystem = (params.history || []).filter((m) => m.role !== "system");
    let lastUserIdx = -1;
    for (let i = nonSystem.length - 1; i >= 0; i--) {
      if (nonSystem[i].role === "user") {
        lastUserIdx = i;
        break;
      }
    }

    const lastUserMsg = lastUserIdx >= 0 ? nonSystem[lastUserIdx].content : "";
    const historyWithoutLast =
      lastUserIdx >= 0
        ? nonSystem.filter((_, idx) => idx !== lastUserIdx)
        : nonSystem;

    return this.streamTutorReply(
      {
        courseTitle: params.courseTitle || "Python Fundamentals",
        moduleTitle: params.moduleTitle,
        chapterTitle: params.chapterTitle || params.conceptName,
        sectionTitle: params.sectionTitle,
        sectionObjective: params.sectionObjective,
        teachingContent: params.teachingContent,
        conceptName: params.conceptName,
        concepts: [
          { id: "c1", slug: "c1", name: params.conceptName, description: "" },
        ],
        unmetCriteria: params.unmetCriteria,
        knownMisconceptions: params.knownMisconceptions,
        guardrailDirective: params.guardrailDirective,
        history: historyWithoutLast as Array<{ role: "user" | "assistant"; content: string }>,
        learnerMessage: lastUserMsg,
        userMessage: lastUserMsg,
        ragContextChunks: params.ragContextChunks,
      },
      params.onChunk,
      params.signal
    );
  }

  public static async evaluateSocraticDemonstration(params: {
    teachingContent?: string;
    conceptName: string;
    userDialogue: string;
    rubricStatements: string[];
  }): Promise<{
    isDemonstrated: boolean;
    confidence: number;
    evidenceQuote?: string;
    reasoning?: string;
  }> {
    const text = (params.userDialogue || "").trim();
    if (hasNegationOrConfusion(text) || isKeywordStuffing(text)) {
      return {
        isDemonstrated: false,
        confidence: 0.9,
        reasoning: `Dialogue contained a conceptual contradiction or insufficient explanation for ${params.conceptName}.`,
      };
    }

    const criteria: RubricCriterionInput[] = (
      params.rubricStatements && params.rubricStatements.length > 0
        ? params.rubricStatements
        : [`Demonstrates accurate runtime understanding of ${params.conceptName}`]
    ).map((stmt, idx) => ({
      id: `soc-crit-${idx + 1}`,
      criterionCode: `SOC-R${idx + 1}`,
      criterionStatement: stmt,
      weight: 1 / Math.max(1, params.rubricStatements?.length || 1),
      tierRequired: "EASY",
      cognitiveLevel: "EXPLAIN",
      passingThreshold: 0.7,
    }));

    const evalRes = await RubricEvaluatorService.evaluateResponse({
      conceptName: params.conceptName,
      questionPrompt: params.teachingContent?.slice(0, 400) || `Explain ${params.conceptName}`,
      learnerText: text,
      criteria,
      mode: "DIALOGUE",
    });

    return {
      isDemonstrated: evalRes.overallPassed,
      confidence: Number(Math.max(0.4, evalRes.weightedScore).toFixed(2)),
      evidenceQuote: evalRes.overallPassed ? text.slice(0, 150) : undefined,
      reasoning: evalRes.overallSummary,
    };
  }
}

export const AiProviderService = AIProvider;
