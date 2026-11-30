import dotenv from "dotenv";
dotenv.config();

// Whitelist & Retired Model Validation
export const RETIRED_MODELS = new Set([
  "claude-3-7-sonnet",
  "claude-3-5-sonnet-20241022",
  "claude-3-5-haiku-20241022",
  "claude-3-sonnet-20240229",
  "claude-3-opus-20240229",
  "claude-2.1",
  "claude-2.0",
  "claude-instant-1.2",
]);

export const SUPPORTED_GEMINI_MODELS = [
  "gemini-3-flash-preview",
  "gemini-flash-latest",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
] as const;

export const SUPPORTED_GROQ_MODELS = [
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "llama-3.3-70b-versatile",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "qwen/qwen3-32b",
  "llama-3.1-8b-instant",
] as const;

export const SUPPORTED_OPENROUTER_MODELS = [
  "meta-llama/llama-3.3-70b-instruct",
  "google/gemini-2.0-flash-001",
  "deepseek/deepseek-chat",
  "qwen/qwen-2.5-72b-instruct",
  "mistralai/mistral-small-24b-instruct-2501",
] as const;

export const SUPPORTED_ANTHROPIC_MODELS = [
  "claude-sonnet-4-6",
  "claude-haiku-4-5-20251001",
] as const;

export const SUPPORTED_OPENAI_MODELS = [
  "gpt-4o",
  "gpt-4o-mini",
] as const;

export function validateModelIdentifier(modelId: string, role: "tutor" | "evaluator"): string {
  if (RETIRED_MODELS.has(modelId)) {
    throw new Error(
      `CRITICAL CONFIGURATION ERROR: Model '${modelId}' is retired and cannot be used for ${role} workloads. Please configure a supported model such as 'claude-sonnet-4-6' or 'claude-haiku-4-5-20251001'.`
    );
  }
  return modelId;
}

export function normalizeGeminiModel(modelId?: string, fallback = "gemini-3-flash-preview"): string {
  if (!modelId || !modelId.trim()) return fallback;
  const trimmed = modelId.trim();
  const validSet = new Set<string>(SUPPORTED_GEMINI_MODELS);
  if (validSet.has(trimmed)) return trimmed;
  if (trimmed.includes("3-flash") || trimmed.includes("preview")) return "gemini-3-flash-preview";
  if (trimmed.includes("2.5-flash-lite") || trimmed.includes("flash-lite")) return "gemini-2.5-flash-lite";
  if (trimmed.includes("2.5-pro") || trimmed.includes("pro")) return "gemini-2.5-pro";
  if (trimmed.includes("2.5-flash")) return "gemini-2.5-flash";
  if (trimmed.includes("2.0-flash")) return "gemini-2.0-flash";
  // Map non-existent 3.8 / 3.5 identifiers to active production model
  if (trimmed.includes("3.8") || trimmed.includes("3.5")) return "gemini-2.5-flash";
  return fallback;
}

export function normalizeGroqModel(modelId?: string, fallback = "llama-3.3-70b-versatile"): string {
  if (!modelId || !modelId.trim()) return fallback;
  const trimmed = modelId.trim();
  const validSet = new Set<string>(SUPPORTED_GROQ_MODELS);
  if (validSet.has(trimmed)) return trimmed;
  // Map non-existent qwen3.8-27b or retired llama3-70b to active models
  if (trimmed.includes("qwen3.8") || trimmed.includes("qwen")) return "qwen/qwen3-32b";
  if (trimmed.includes("70b")) return "llama-3.3-70b-versatile";
  if (trimmed.includes("8b")) return "llama-3.1-8b-instant";
  if (trimmed.includes("120b")) return "openai/gpt-oss-120b";
  if (trimmed.includes("20b")) return "openai/gpt-oss-20b";
  return fallback;
}

let customNodeEnv: string | null = null;
let customPrivateKeyPem: string | null = null;
let customPublicKeyPem: string | null = null;

export const config = {
  get port() { return parseInt(process.env.PORT || "5000", 10); },
  get jwtSecret() { return process.env.JWT_SECRET || "certify_super_secure_jwt_secret_dev_key_2026"; },
  get jwtExpiresIn() { return process.env.JWT_EXPIRES_IN || "2h"; },
  get nodeEnv() { return customNodeEnv || process.env.NODE_ENV || "development"; },
  set nodeEnv(v: string) { customNodeEnv = v; },
  get corsOrigin() { return process.env.CORS_ORIGIN || "https://certify.pages.dev"; },
  get aiProvider() { return (process.env.AI_PROVIDER || "gemini") as "gemini" | "groq" | "openrouter" | "anthropic" | "openai"; },
  set aiProvider(v: "gemini" | "groq" | "openrouter" | "anthropic" | "openai") { process.env.AI_PROVIDER = v; },
  get openrouterApiKey() { return process.env.OPENROUTER_API_KEY || ""; },
  set openrouterApiKey(v: string) { process.env.OPENROUTER_API_KEY = v; },
  get openrouterTutorModel() { return process.env.OPENROUTER_TUTOR_MODEL || "meta-llama/llama-3.3-70b-instruct"; },
  set openrouterTutorModel(v: string) { process.env.OPENROUTER_TUTOR_MODEL = v; },
  get openrouterEvaluatorModel() { return process.env.OPENROUTER_EVALUATOR_MODEL || "meta-llama/llama-3.3-70b-instruct"; },
  set openrouterEvaluatorModel(v: string) { process.env.OPENROUTER_EVALUATOR_MODEL = v; },
  get aiRequestTimeoutMs() { return parseInt(process.env.AI_REQUEST_TIMEOUT_MS || "7000", 10); },
  set aiRequestTimeoutMs(v: number) { process.env.AI_REQUEST_TIMEOUT_MS = String(v); },
  get anthropicApiKey() { return process.env.ANTHROPIC_API_KEY || ""; },
  set anthropicApiKey(v: string) { process.env.ANTHROPIC_API_KEY = v; },
  get groqApiKey() { return process.env.GROQ_API_KEY || ""; },
  set groqApiKey(v: string) { process.env.GROQ_API_KEY = v; },
  get groqTutorModel() { return normalizeGroqModel(process.env.GROQ_TUTOR_MODEL || "llama-3.3-70b-versatile"); },
  set groqTutorModel(v: string) { process.env.GROQ_TUTOR_MODEL = v; },
  get groqEvaluatorModel() { return normalizeGroqModel(process.env.GROQ_EVALUATOR_MODEL || "llama-3.3-70b-versatile"); },
  set groqEvaluatorModel(v: string) { process.env.GROQ_EVALUATOR_MODEL = v; },
  get groqModel() { return this.groqEvaluatorModel; },
  set groqModel(v: string) { process.env.GROQ_EVALUATOR_MODEL = v; },
  get openaiApiKey() { return process.env.OPENAI_API_KEY || ""; },
  set openaiApiKey(v: string) { process.env.OPENAI_API_KEY = v; },
  get geminiApiKey() { return process.env.GEMINI_API_KEY || ""; },
  set geminiApiKey(v: string) { process.env.GEMINI_API_KEY = v; },
  get geminiTutorModel() { return normalizeGeminiModel(process.env.GEMINI_TUTOR_MODEL || "gemini-3-flash-preview"); },
  get geminiEvaluatorModel() { return normalizeGeminiModel(process.env.GEMINI_EVALUATOR_MODEL || "gemini-3-flash-preview"); },
  get geminiAutoFallback() { return process.env.GEMINI_AUTO_FALLBACK !== "false"; },
  set geminiAutoFallback(v: boolean) { process.env.GEMINI_AUTO_FALLBACK = String(v); },
  get anthropicTutorModel() { return validateModelIdentifier(process.env.ANTHROPIC_TUTOR_MODEL || "claude-sonnet-4-6", "tutor"); },
  get anthropicEvaluatorModel() { return validateModelIdentifier(process.env.ANTHROPIC_EVALUATOR_MODEL || "claude-haiku-4-5-20251001", "evaluator"); },
  get openaiTutorModel() { return process.env.OPENAI_TUTOR_MODEL || "gpt-4o"; },
  get openaiEvaluatorModel() { return process.env.OPENAI_EVALUATOR_MODEL || "gpt-4o-mini"; },
  get allowDevAiFallback() {
    if (process.env.ALLOW_DEV_AI_FALLBACK === "true") return true;
    if (process.env.ALLOW_DEV_AI_FALLBACK === "false") return false;
    return (process.env.NODE_ENV || "development") !== "production";
  },
  get ed25519PrivateKeyPem() {
    if (customPrivateKeyPem !== null) return customPrivateKeyPem;
    if (process.env.ED25519_PRIVATE_KEY_PEM !== undefined) return process.env.ED25519_PRIVATE_KEY_PEM;
    if ((customNodeEnv || process.env.NODE_ENV) === "production") return "";
    return "-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEII5Bts2fGCIU376Pxt8BvNOypcn4gtrpuswa5MTCMVPx\n-----END PRIVATE KEY-----\n";
  },
  set ed25519PrivateKeyPem(v: string) { customPrivateKeyPem = v; },
  get ed25519PublicKeyPem() {
    if (customPublicKeyPem !== null) return customPublicKeyPem;
    if (process.env.ED25519_PUBLIC_KEY_PEM !== undefined) return process.env.ED25519_PUBLIC_KEY_PEM;
    if ((customNodeEnv || process.env.NODE_ENV) === "production") return "";
    return "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAKIpTvF6ZBX5TAByQUviQkwMCLRaZ/TR1IIur21HPK4A=\n-----END PUBLIC KEY-----\n";
  },
  set ed25519PublicKeyPem(v: string) { customPublicKeyPem = v; },
  get ed25519KeyId() { return process.env.ED25519_KEY_ID || "certify-2026-key-1"; },
  get resendApiKey() { return process.env.RESEND_API_KEY || ""; },
  get emailFrom() { return process.env.EMAIL_FROM || "security@certify.edu"; },
  get smtpUser() { return process.env.SMTP_USER || ""; },
  get smtpPass() { return process.env.SMTP_PASS || ""; },
  get databaseUrl() { return process.env.DATABASE_URL || "file:./dev.db"; },
  ruleVersion: "2026.1",
  promptVersion: "2026-11-v2",
};
