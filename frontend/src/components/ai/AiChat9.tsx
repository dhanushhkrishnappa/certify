import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  ArrowUp,
  Copy,
  CheckCheck,
  RotateCcw,
  FileCode,
  X,
  ArrowLeft,
  Paperclip,
} from "lucide-react";
import type { User } from "../../types/index.js";
import ThoughtLine from "./ThoughtLine.js";

export interface AIModel {
  id: string;
  name: string;
  provider: string;
  badge?: string;
  description: string;
  context: string;
  speed: string;
  cost: string;
}

export type ReasoningEffort = "brief" | "balanced" | "detailed";

export interface ChatAttachment {
  name: string;
  size: string;
  content?: string;
}

export interface ThoughtTrace {
  working: boolean;
  steps: string[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  attachment?: ChatAttachment;
  thought?: ThoughtTrace;
}

function deriveThoughtTraceSteps(
  promptText: string,
  hasAttachment: boolean,
  topicLabel: string
): [string, string, string] {
  const normalized = promptText.toLowerCase();
  const looksLikeCode =
    hasAttachment ||
    /(`|def |class |function |import |return |print\(|=>|error|exception|traceback|bug|\(\))/.test(normalized);

  const step1 = hasAttachment
    ? "Inspecting attached code & prompt"
    : "Reading prompt & chapter context";
  const step2 = looksLikeCode
    ? "Tracing execution & edge cases"
    : `Checking ${topicLabel} rubric`;
  const step3 = "Formulating Socratic response";

  return [step1, step2, step3];
}

function nextWordStep(fullText: string, index: number): number {
  if (index >= fullText.length) return fullText.length;
  let pos = index;
  while (pos < fullText.length && /\s/.test(fullText[pos])) {
    pos++;
  }
  let wordChars = 0;
  while (pos < fullText.length && !/\s/.test(fullText[pos]) && wordChars < 24) {
    pos++;
    wordChars++;
  }
  return Math.max(index + 1, pos);
}

export const CHAT_MODELS: AIModel[] = [
  {
    id: "auto",
    name: "Auto",
    provider: "Northwind AI",
    badge: "Recommended",
    description: "Dynamically routes each request to the optimal model based on prompt complexity, context depth, and cost constraints.",
    context: "128K tokens",
    speed: "Adaptive",
    cost: "2 credits per turn",
  },
  {
    id: "atlas",
    name: "Atlas",
    provider: "Meridian Labs",
    description: "The strongest general model. Best for multi-step work that spans several files.",
    context: "200K tokens",
    speed: "Standard",
    cost: "4 credits per turn",
  },
  {
    id: "atlas-long",
    name: "Atlas Long",
    provider: "Meridian Labs",
    badge: "1M context",
    description: "Extended context model for massive codebases, complex trace logs, and long documents.",
    context: "1M tokens",
    speed: "Deep",
    cost: "6 credits per turn",
  },
  {
    id: "quill",
    name: "Quill",
    provider: "Meridian Labs",
    description: "Lightweight, ultra-fast model tuned for rapid code syntax fixes and quick explanations.",
    context: "64K tokens",
    speed: "Fast",
    cost: "1 credit per turn",
  },
  {
    id: "ember",
    name: "Ember",
    provider: "Orbital",
    description: "Balanced frontier model specializing in algorithmic reasoning and edge-case testing.",
    context: "128K tokens",
    speed: "Fast",
    cost: "2 credits per turn",
  },
  {
    id: "wren",
    name: "Wren",
    provider: "Orbital",
    badge: "On device",
    description: "Runs locally in-browser or on-device for zero-latency, private offline coding assistance.",
    context: "32K tokens",
    speed: "Ultra Fast",
    cost: "Free (local)",
  },
];

const ROTATING_PROMPT_TEMPLATES = [
  "What concept are we mastering today",
  "What architectural puzzle are we solving",
  "Where shall we begin our deep dive",
  "Ready to explore runtime invariants",
  "What would you like to explore from first principles",
  "Ready to test your intuition",
  "What challenge shall we tackle together",
  "What question is on your mind",
  "What systems trade-off are we analyzing",
  "Ready to build and verify your knowledge",
  "Which mental model shall we unpack",
  "Ready to explore edge cases and failure modes",
  "What implementation detail shall we dissect",
  "Ready to test your problem-solving skills",
];

export interface AiChat9Props {
  initialTitle?: string;
  courseTitle?: string;
  courseSlug?: string;
  user?: User | null;
  initialMessages?: ChatMessage[];
  progressionBar?: React.ReactNode;
  onExit?: () => void;
  onNewChat?: () => void;
  onSendMessage?: (message: string, model: AIModel, effort: ReasoningEffort) => Promise<string | void>;
  onStreamMessage?: (
    message: string,
    history: Array<{ role: "user" | "assistant"; content: string }>,
    onToken: (chunk: string) => void,
    signal?: AbortSignal
  ) => Promise<void>;
}

export const AiChat9: React.FC<AiChat9Props> = ({
  initialTitle,
  courseTitle = "Python Fundamentals",
  courseSlug: _courseSlug = "python-fundamentals",
  user,
  initialMessages = [],
  progressionBar,
  onExit,
  onNewChat,
  onSendMessage,
  onStreamMessage,
}) => {
  const [selectedModel] = useState<AIModel>(CHAT_MODELS[1]); // Atlas
  const [reasoningEffort] = useState<ReasoningEffort>("balanced");

  // Initialize with clean empty messages by default so the centered welcome screen appears
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);

  const [inputText, setInputText] = useState("");
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [isComposerFocused, setIsComposerFocused] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [promptIndex, setPromptIndex] = useState(0);
  const [fadeState, setFadeState] = useState<"visible" | "fading">("visible");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const thoughtTimersRef = useRef<number[]>([]);
  const wordRevealTimerRef = useRef<number | null>(null);
  const bufferedTextRef = useRef<string>("");
  const revealedPosRef = useRef<number>(0);
  const streamDoneRef = useRef<boolean>(false);
  const activeGenIdRef = useRef<string | null>(null);

  const clearThoughtTimers = useCallback(() => {
    thoughtTimersRef.current.forEach((id) => window.clearTimeout(id));
    thoughtTimersRef.current = [];
  }, []);

  const stopWordRevealTimer = useCallback(() => {
    if (wordRevealTimerRef.current !== null) {
      window.clearInterval(wordRevealTimerRef.current);
      wordRevealTimerRef.current = null;
    }
  }, []);

  // Sync messages whenever initialMessages or user changes
  useEffect(() => {
    setMessages(initialMessages || []);
  }, [initialMessages]);

  useEffect(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    clearThoughtTimers();
    stopWordRevealTimer();
    activeGenIdRef.current = null;
    bufferedTextRef.current = "";
    revealedPosRef.current = 0;
    streamDoneRef.current = false;
    setInputText("");
    setAttachment(null);
    setIsGenerating(false);
    setStreamingMessageId(null);
  }, [user?.id, clearThoughtTimers, stopWordRevealTimer]);

  useEffect(() => {
    return () => {
      clearThoughtTimers();
      stopWordRevealTimer();
    };
  }, [clearThoughtTimers, stopWordRevealTimer]);

  // Resolved user display name
  const resolvedFirstName = useMemo(() => {
    if (user?.fullName) return user.fullName.trim().split(" ")[0];
    if (user?.name) return user.name.trim().split(" ")[0];
    const cached = localStorage.getItem("certify_user");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        const n = parsed.fullName || parsed.name;
        if (n) return n.trim().split(" ")[0];
      } catch {}
    }
    return "Learner";
  }, [user]);

  // Rotate greeting sentence every 4s
  const cycleNextPrompt = useCallback(() => {
    setFadeState("fading");
    setTimeout(() => {
      setPromptIndex((prev) => (prev + 1) % ROTATING_PROMPT_TEMPLATES.length);
      setFadeState("visible");
    }, 250);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      cycleNextPrompt();
    }, 4000);
    return () => clearInterval(timer);
  }, [cycleNextPrompt]);

  // Scroll smoothly inside the bounded chat viewport whenever messages update
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el && messages.length > 0) {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (!streamingMessageId || distanceFromBottom < 200) {
        el.scrollTo({
          top: el.scrollHeight,
          behavior: streamingMessageId ? "auto" : "smooth",
        });
      }
    }
  }, [messages, streamingMessageId]);

  // Auto-resize textarea
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleStopGeneration = () => {
    clearThoughtTimers();
    stopWordRevealTimer();
    activeGenIdRef.current = null;
    streamDoneRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (streamingMessageId) {
      const targetId = streamingMessageId;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === targetId && m.thought
            ? { ...m, thought: { ...m.thought, working: false } }
            : m
        )
      );
    }
    setIsGenerating(false);
    setStreamingMessageId(null);
  };

  const startWordRevealLoop = (targetId: string, signal: AbortSignal) => {
    if (wordRevealTimerRef.current !== null) return;
    wordRevealTimerRef.current = window.setInterval(() => {
      if (signal.aborted || activeGenIdRef.current !== targetId) {
        stopWordRevealTimer();
        return;
      }

      const fullText = bufferedTextRef.current;
      const curPos = revealedPosRef.current;

      if (curPos < fullText.length) {
        const nextPos = nextWordStep(fullText, curPos);
        revealedPosRef.current = nextPos;
        const nextSlice = fullText.slice(0, nextPos);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetId
              ? {
                  ...m,
                  content: nextSlice,
                  thought: m.thought ? { ...m.thought, working: false } : undefined,
                }
              : m
          )
        );
      } else if (streamDoneRef.current) {
        stopWordRevealTimer();
        activeGenIdRef.current = null;
        setIsGenerating(false);
        setStreamingMessageId(null);
        abortControllerRef.current = null;
      }
    }, 45);
  };

  const handleSendPrompt = async (promptToSend: string, customAttachment?: ChatAttachment | null) => {
    const text = promptToSend.trim();
    const fileAttach = customAttachment !== undefined ? customAttachment : attachment;
    if ((!text && !fileAttach) || isGenerating) return;

    clearThoughtTimers();
    stopWordRevealTimer();

    const userMessageId = `user-${Date.now()}`;
    const userMessage: ChatMessage = {
      id: userMessageId,
      role: "user",
      content: text,
      attachment: fileAttach || undefined,
    };

    const topicLabel = initialTitle || courseTitle || "curriculum";
    const [step1, step2, step3] = deriveThoughtTraceSteps(text, Boolean(fileAttach), topicLabel);

    const assistantMessageId = `asst-${Date.now()}`;
    const newAssistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      thought: {
        working: true,
        steps: [step1],
      },
    };

    bufferedTextRef.current = "";
    revealedPosRef.current = 0;
    streamDoneRef.current = false;
    activeGenIdRef.current = assistantMessageId;

    setMessages((prev) => [...prev, userMessage, newAssistantMessage]);
    setInputText("");
    setAttachment(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    setIsGenerating(true);
    setStreamingMessageId(assistantMessageId);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const appendThoughtStep = (stepText: string) => {
      if (abortController.signal.aborted) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMessageId && m.thought && m.thought.working
            ? {
                ...m,
                thought: {
                  ...m.thought,
                  steps: m.thought.steps.includes(stepText)
                    ? m.thought.steps
                    : [...m.thought.steps, stepText],
                },
              }
            : m
        )
      );
    };

    thoughtTimersRef.current = [
      window.setTimeout(() => appendThoughtStep(step2), 360),
      window.setTimeout(() => appendThoughtStep(step3), 820),
    ];

    let hasStreamedToken = false;

    const enqueueResponseText = (chunk: string) => {
      if (abortController.signal.aborted || !chunk) return;
      if (!hasStreamedToken) {
        clearThoughtTimers();
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMessageId && m.thought
              ? { ...m, thought: { ...m.thought, working: false } }
              : m
          )
        );
      }
      hasStreamedToken = true;
      bufferedTextRef.current += chunk;
      startWordRevealLoop(assistantMessageId, abortController.signal);
    };

    // 1. Try real-time streaming from backend Socratic LLM + pgvector RAG
    if (onStreamMessage) {
      try {
        const historyForStream = messages.map((m) => ({ role: m.role, content: m.content }));
        await onStreamMessage(
          text,
          historyForStream,
          enqueueResponseText,
          abortController.signal
        );
      } catch (err: any) {
        console.warn("[AiChat9] Live streaming error:", err?.message || err);
      }
    } else if (onSendMessage) {
      try {
        const reply = await onSendMessage(text, selectedModel, reasoningEffort);
        if (reply && !abortController.signal.aborted) {
          enqueueResponseText(reply);
        }
      } catch (err: any) {
        console.warn("[AiChat9] onSendMessage error:", err?.message || err);
      }
    }

    clearThoughtTimers();

    // 2. If stream was unreachable or failed:
    if (!hasStreamedToken && !abortController.signal.aborted) {
      enqueueResponseText(
        "⚠️ Unable to reach the Socratic AI tutor. Please verify your connection or refresh the page."
      );
    }

    streamDoneRef.current = true;

    if (abortController.signal.aborted) {
      stopWordRevealTimer();
      activeGenIdRef.current = null;
      setIsGenerating(false);
      setStreamingMessageId(null);
      abortControllerRef.current = null;
    } else if (
      wordRevealTimerRef.current === null &&
      revealedPosRef.current >= bufferedTextRef.current.length
    ) {
      activeGenIdRef.current = null;
      setIsGenerating(false);
      setStreamingMessageId(null);
      abortControllerRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendPrompt(inputText);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const sizeStr =
      file.size < 1024
        ? `${file.size} B`
        : file.size < 1024 * 1024
        ? `${(file.size / 1024).toFixed(1)} KB`
        : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

    setAttachment({
      name: file.name,
      size: sizeStr,
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  /**
   * Creative, tactile, responsive studio prompt composer
   */
  const renderComposer = () => {
    const hasDraft = Boolean(inputText.trim() || attachment);

    return (
      <div className="w-full relative">
        <div
          onClick={() => textareaRef.current?.focus()}
          className={`relative w-full rounded-[22px] bg-gradient-to-b from-[#17171D] to-[#101014] border backdrop-blur-xl transition-all duration-300 cursor-text overflow-hidden ${
            isComposerFocused || hasDraft
              ? "border-[#E6CAA4]/35 ring-[3px] ring-[#E6CAA4]/[0.07] shadow-[0_20px_54px_-16px_rgba(0,0,0,0.95),0_0_28px_-12px_rgba(230,202,164,0.2),inset_0_1px_0_rgba(230,202,164,0.14)]"
              : "border-white/[0.11] hover:border-white/[0.19] shadow-[0_14px_38px_-14px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.07)]"
          }`}
        >
          {/* Subtle Interactive Top Ambient Sheen */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-10 top-0 h-[1px] transition-opacity duration-300 bg-gradient-to-r from-transparent via-[#E6CAA4]/60 to-transparent ${
              isComposerFocused || hasDraft ? "opacity-100" : "opacity-0"
            }`}
          />

          <div className="px-4 sm:px-5 pt-3.5 pb-2">
            {/* Active Attachment Badge */}
            <AnimatePresence>
              {attachment && (
                <motion.div
                  initial={{ opacity: 0, y: 4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center gap-2 mb-2.5 px-3 py-1.5 rounded-xl bg-[#1C1C23] border border-white/[0.12] w-fit text-xs text-zinc-200"
                >
                  <FileCode className="w-3.5 h-3.5 text-[#E6CAA4]" />
                  <span className="font-mono">{attachment.name}</span>
                  <span className="text-zinc-500 text-[10px]">({attachment.size})</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAttachment(null);
                    }}
                    className="ml-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Auto-Resizing Prompt Input */}
            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onFocus={() => setIsComposerFocused(true)}
              onBlur={() => setIsComposerFocused(false)}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder={`Ask your Socratic tutor about ${initialTitle || courseTitle}...`}
              className="font-chat w-full bg-transparent text-[15px] text-[#f5f5f7] placeholder:text-zinc-500 resize-none outline-none leading-relaxed tracking-[-0.008em] max-h-[160px]"
            />
          </div>

          {/* Interactive Control Tray */}
          <div className="flex items-center justify-between gap-3 px-3.5 sm:px-4 pb-3 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="h-8 px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] hover:border-white/[0.16] text-zinc-300 hover:text-white text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Attach code or files"
              >
                <Paperclip className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline">Attach</span>
              </motion.button>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileSelect}
              />

              <div className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05] text-[11px] text-zinc-400 select-none">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/85" />
                <span>Socratic Dialogue</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="hidden md:inline-block font-mono text-[10.5px] text-zinc-500 select-none">
                {isGenerating ? "Streaming..." : hasDraft ? "Enter ↵ to send" : "Shift+Enter newline"}
              </span>

              <AnimatePresence mode="wait" initial={false}>
                {isGenerating ? (
                  <motion.button
                    key="stop-btn"
                    type="button"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ type: "spring", stiffness: 420, damping: 28 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStopGeneration();
                    }}
                    className="h-8 px-3.5 rounded-xl bg-white/[0.09] hover:bg-white/[0.15] border border-white/[0.16] text-zinc-100 text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                    title="Stop generating"
                  >
                    <span className="w-2.5 h-2.5 rounded-[3px] bg-rose-400 animate-pulse" />
                    <span>Stop</span>
                  </motion.button>
                ) : hasDraft ? (
                  <motion.button
                    key="send-active-btn"
                    type="button"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    whileHover={{ scale: 1.04, y: -1 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ type: "spring", stiffness: 440, damping: 26 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSendPrompt(inputText);
                    }}
                    className="group/send h-8 px-3.5 rounded-xl bg-[#F6F3EC] hover:bg-white text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-[0_8px_22px_-6px_rgba(255,255,255,0.38)]"
                    title="Send message"
                  >
                    <span>Send</span>
                    <ArrowUp className="w-3.5 h-3.5 stroke-[2.3] transition-transform duration-200 group-hover/send:-translate-y-0.5" />
                  </motion.button>
                ) : (
                  <motion.button
                    key="send-idle-btn"
                    type="button"
                    disabled
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="w-8 h-8 rounded-xl bg-white/[0.04] border border-white/[0.07] text-zinc-600 cursor-not-allowed flex items-center justify-center"
                    title="Send message"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2]" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full min-h-0 overflow-hidden bg-[#030304] text-[#f4f4f5] flex flex-col items-center justify-center p-3 sm:p-5 md:p-6 font-chat selection:bg-white/20 selection:text-white relative">
      {/* Subtle Neutral Metallic Sheen on Rich Pitch-Black Canvas */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 65% 40% at 50% 0%, rgba(255, 255, 255, 0.035), transparent 65%)",
        }}
        aria-hidden="true"
      />

      {/* Expanded Bounded Rich-Black Chat Box */}
      <div className="relative z-10 w-full max-w-[1080px] h-full min-h-0 flex flex-col rounded-[22px] border border-white/[0.09] bg-[#09090b] shadow-[0_28px_90px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
        {/* Pinned Top Bar inside Box */}
        <header className="w-full px-5 sm:px-7 py-3 border-b border-white/[0.06] bg-[#0B0B0E] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {onExit && (
              <button
                onClick={onExit}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] transition-colors cursor-pointer group shrink-0"
                title="Back to Course Overview"
              >
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Back</span>
              </button>
            )}

            <div className="h-4 w-px bg-white/[0.09] shrink-0 hidden sm:block" />

            <h2 className="font-chat text-[13px] font-medium text-zinc-400 tracking-[-0.01em] truncate">
              <span>{courseTitle}</span>
              {initialTitle && initialTitle !== courseTitle ? (
                <>
                  <span className="text-zinc-600 mx-2 font-light">/</span>
                  <span className="font-editorial italic text-[16px] font-normal text-[#FEF5E5] tracking-normal">
                    {initialTitle}
                  </span>
                </>
              ) : null}
            </h2>
          </div>

          {messages.length > 0 && (
            <button
              onClick={() => {
                clearThoughtTimers();
                stopWordRevealTimer();
                activeGenIdRef.current = null;
                setIsGenerating(false);
                setStreamingMessageId(null);
                setMessages([]);
                if (onNewChat) onNewChat();
              }}
              className="h-8 px-3 rounded-xl text-xs font-medium text-zinc-400 hover:text-white inline-flex items-center gap-1.5 hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition-all cursor-pointer shrink-0"
              title="Restart current chapter thread"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Thread</span>
            </button>
          )}
        </header>

        {/* Live Section & Rubric Progression Bar */}
        {progressionBar}

        {/* Scrollable Message Stream Area (Previous chats scroll up cleanly inside this box) */}
        <main
          ref={scrollContainerRef}
          className="flex-1 min-h-0 w-full overflow-y-auto px-6 sm:px-10 py-7 space-y-7 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/[0.12] hover:[&::-webkit-scrollbar-thumb]:bg-white/[0.24]"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <div
                onClick={cycleNextPrompt}
                className="cursor-pointer select-none max-w-2xl"
                title="Click to cycle prompt"
              >
                <h1
                  className={`font-editorial text-3xl sm:text-4xl md:text-[42px] font-normal text-[#FEF5E5] tracking-[-0.02em] transition-all duration-300 leading-[1.2] ${
                    fadeState === "visible" ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
                  }`}
                >
                  {ROTATING_PROMPT_TEMPLATES[promptIndex]},{" "}
                  <span className="italic font-['Cormorant_Garamond',Georgia,serif] font-semibold text-[#E6CAA4] tracking-normal">
                    {resolvedFirstName}?
                  </span>
                </h1>
              </div>
            </div>
          ) : (
            <>
              {messages.map((message) => {
                const isUser = message.role === "user";
                return (
                  <div
                    key={message.id}
                    className={`flex w-full group ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {isUser ? (
                      <div className="font-chat max-w-[82%] sm:max-w-[70%] rounded-2xl rounded-br-md px-5 py-3 bg-[#17171a] border border-white/[0.1] text-[#f5f5f7] text-[14.5px] leading-[1.6] tracking-[-0.008em] shadow-[0_6px_22px_rgba(0,0,0,0.4)]">
                        {message.attachment && (
                          <div className="flex items-center gap-2 px-3 py-1.5 mb-2 rounded-lg bg-[#0e0e10] border border-white/[0.08] text-xs text-zinc-300">
                            <FileCode className="w-3.5 h-3.5 text-zinc-400" />
                            <span className="truncate font-mono">{message.attachment.name}</span>
                            <span className="text-zinc-500 text-[10px] ml-auto shrink-0">
                              {message.attachment.size}
                            </span>
                          </div>
                        )}
                        <div className="whitespace-pre-wrap">{message.content}</div>
                      </div>
                    ) : (
                      <div className="font-chat w-full px-1 pr-10 text-[16px] text-[#EAE7E0] leading-[1.72] tracking-[-0.004em] relative">
                        {message.thought && (
                          <div className={message.content ? "mb-3" : "py-0.5"}>
                            <ThoughtLine
                              working={message.thought.working}
                              steps={message.thought.steps}
                              label="Thinking…"
                              doneLabel="Thought for"
                              glyph="sparkle"
                              color="#a1a1aa"
                              glyphColor="#E6CAA4"
                              fontSize={13.5}
                              breathPeriod={1.6}
                              breathDepth={0.45}
                              settleDuration={350}
                              settleBlur={2}
                              collapsible={true}
                              collapseOnSettle={true}
                              showTimer={true}
                            />
                          </div>
                        )}

                        {message.content && <MarkdownRenderer content={message.content} />}
                        {streamingMessageId === message.id && message.content && (
                          <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-[#E6CAA4] rounded-sm animate-pulse" />
                        )}

                        {message.content && (
                          <button
                            onClick={() => handleCopy(message.id, message.content)}
                            className="absolute right-0 top-0 opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-500 hover:text-white transition-all cursor-pointer"
                            title="Copy text"
                          >
                            {copiedId === message.id ? (
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </>
          )}
        </main>

        {/* Pinned Floating Bottom Composer Bar */}
        <footer className="w-full px-6 sm:px-8 pt-2 pb-5 bg-gradient-to-t from-[#09090b] via-[#09090b]/95 to-transparent shrink-0">
          {renderComposer()}
        </footer>
      </div>
    </div>
  );
};

/**
 * Refined Editorial Markdown & Code Renderer
 */
const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const [copiedCodeIdx, setCopiedCodeIdx] = useState<number | null>(null);

  const handleCopyCode = (idx: number, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeIdx(idx);
    setTimeout(() => setCopiedCodeIdx(null), 1800);
  };

  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3.5 font-chat-prose font-normal">
      {parts.map((part, idx) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const lines = part.slice(3, -3).trim().split("\n");
          let language = "code";
          let codeBody = part.slice(3, -3).trim();

          if (lines[0] && !lines[0].includes(" ") && lines.length > 1) {
            language = lines[0].trim();
            codeBody = lines.slice(1).join("\n");
          }

          return (
            <div
              key={idx}
              className="my-3.5 rounded-xl overflow-hidden border border-white/[0.09] bg-[#050506] shadow-[0_6px_24px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.07] bg-[#0d0d0f] text-[11px] text-zinc-400 font-mono">
                <span className="uppercase tracking-wider text-[10px] text-zinc-400">{language}</span>
                <button
                  onClick={() => handleCopyCode(idx, codeBody)}
                  className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedCodeIdx === idx ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-[13px] text-[#e4e4e7] font-mono overflow-x-auto leading-[1.65]">
                <code>{codeBody}</code>
              </pre>
            </div>
          );
        }

        // Parse structured markdown blocks (headings, bullet lists, numbered lists, paragraphs)
        const lines = part.split("\n");
        return (
          <div key={idx} className="space-y-2">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;

              // Headings (#, ##, ###)
              const h3Match = trimmed.match(/^###\s+(.+)$/);
              if (h3Match) {
                return (
                  <h3
                    key={lIdx}
                    className="font-editorial text-[19px] font-medium text-white tracking-[-0.015em] pt-2 pb-0.5 leading-snug"
                  >
                    {renderFormattedText(h3Match[1])}
                  </h3>
                );
              }
              const h2Match = trimmed.match(/^##\s+(.+)$/);
              if (h2Match) {
                return (
                  <h2
                    key={lIdx}
                    className="font-editorial text-[21px] font-medium text-white tracking-[-0.02em] pt-2 pb-0.5 leading-snug"
                  >
                    {renderFormattedText(h2Match[1])}
                  </h2>
                );
              }
              const h1Match = trimmed.match(/^#\s+(.+)$/);
              if (h1Match) {
                return (
                  <h1
                    key={lIdx}
                    className="font-editorial text-[24px] font-medium text-white tracking-[-0.02em] pt-2 pb-1 leading-snug"
                  >
                    {renderFormattedText(h1Match[1])}
                  </h1>
                );
              }

              // Numbered list item
              const numMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
              if (numMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2.5 pl-1">
                    <span className="font-mono text-[12px] text-zinc-400 font-medium mt-[3px] shrink-0 min-w-[18px]">
                      {numMatch[1]}.
                    </span>
                    <p className="flex-1 leading-[1.72]">{renderFormattedText(numMatch[2])}</p>
                  </div>
                );
              }

              // Bullet list item
              const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2.5 pl-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 mt-[10px] shrink-0" />
                    <p className="flex-1 leading-[1.72]">{renderFormattedText(bulletMatch[1])}</p>
                  </div>
                );
              }

              // Standard editorial paragraph
              return (
                <p key={lIdx} className="leading-[1.72] text-[#EAE7E0]">
                  {renderFormattedText(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

function renderFormattedText(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*.*?\*\*|\*[^*]+?\*|`.*?`)/g);

  return tokens.map((token, i) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-white tracking-[-0.01em]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return (
        <em key={i} className="italic text-[#E6CAA4]">
          {token.slice(1, -1)}
        </em>
      );
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded-md bg-[#18181b] text-[#f4f4f5] text-[13px] font-mono border border-white/[0.1]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return token;
  });
}
