import React, { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  Lock,
  Code2,
  ArrowRight,
  Award,
} from "lucide-react";
import { AiChat9, type AIModel, type ReasoningEffort, type ChatMessage } from "./ai/AiChat9.js";
import { CheckpointPanel } from "./studio/CheckpointPanel.js";
import { PracticalPanel } from "./studio/PracticalPanel.js";
import { api } from "../services/api.js";
import { API_BASE } from "../constants/api.js";
import type {
  User,
  LearningSessionContext,
  SessionProgressionSnapshot,
} from "../types/index.js";

interface LearningStudioProps {
  courseSlug: string;
  initialChapterId?: string | null;
  user?: User | null;
  onNavigateVerify?: (credentialId: string) => void;
  onNavigate?: (view: string) => void;
  onLogout?: () => void;
}

const COURSE_DISPLAY_NAMES: Record<string, string> = {
  "python-fundamentals": "Python Fundamentals",
  "web-development-foundations": "Web Development Foundations",
  "data-structures-problem-solving": "Data Structures & Problem Solving",
  "generative-ai-developers": "Generative AI for Developers",
  "databases-sql": "Databases & SQL",
  "devops-cloud-essentials": "DevOps & Cloud Essentials",
};

const cleanTitle = (t?: string | null) => (t ? t.replace(/^\*+\s*/, "").trim() : "");

const SECTION_SHORT_LABELS: Record<string, string> = {
  CONCEPT_INTUITION: "Intuition",
  TECHNICAL_MECHANICS: "Mechanics",
  PITFALLS_AND_DEBUGGING: "Pitfalls",
  CHAPTER_CHECKPOINT: "Checkpoint",
  MODULE_PRACTICAL: "Practical",
};

export const LearningStudio: React.FC<LearningStudioProps> = ({
  courseSlug,
  initialChapterId,
  user,
  onNavigate,
}) => {
  const [sessionContext, setSessionContext] = useState<LearningSessionContext | null>(null);
  const [progressionSnapshot, setProgressionSnapshot] =
    useState<SessionProgressionSnapshot | null>(null);
  const [initialMessages, setInitialMessages] = useState<ChatMessage[]>([]);
  const [showCheckpointModal, setShowCheckpointModal] = useState(false);
  const [showPracticalModal, setShowPracticalModal] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [transitionToast, setTransitionToast] = useState<string | null>(null);

  const mapMessages = (msgs: any[] | undefined): ChatMessage[] =>
    (msgs || []).map((m: any) => ({
      id: m.id,
      role: (m.role || (m.sender === "LEARNER" ? "user" : "assistant")) as "user" | "assistant",
      content: m.content,
      timestamp: m.createdAt,
    }));

  // Fetch isolated per-user session context and restore conversation history + live progression state
  const refreshSessionAndProgression = useCallback(
    async (targetChapterId?: string | null, isCancelled?: () => boolean) => {
      try {
        const data = await api.getSessionContext(courseSlug);
        if (isCancelled?.()) return;
        setSessionContext(data);
        if (data.progressionSnapshot) {
          setProgressionSnapshot(data.progressionSnapshot);
        }

        if (targetChapterId && data.session?.chapter?.id !== targetChapterId) {
          try {
            const started = await api.startSession(courseSlug, targetChapterId);
            if (isCancelled?.()) return;
            if (started?.session) {
              setSessionContext((prev) =>
                prev
                  ? { ...prev, session: started.session }
                  : { ...data, session: started.session }
              );
              if (started.progressionSnapshot) {
                setProgressionSnapshot(started.progressionSnapshot);
              }
              setInitialMessages(mapMessages(started.session.messages));
              return;
            }
          } catch (switchErr) {
            console.warn("[LearningStudio] Chapter switch blocked or failed:", switchErr);
          }
        }

        if (data.session?.messages && data.session.messages.length > 0) {
          setInitialMessages(mapMessages(data.session.messages));
        } else if (!data.session) {
          const started = await api.startSession(
            courseSlug,
            targetChapterId || undefined
          );
          if (isCancelled?.()) return;
          if (started?.session) {
            setSessionContext((prev) =>
              prev
                ? { ...prev, session: started.session }
                : { ...data, session: started.session }
            );
            if (started.progressionSnapshot) {
              setProgressionSnapshot(started.progressionSnapshot);
            }
            setInitialMessages(mapMessages(started.session.messages));
          }
        }
      } catch (err: any) {
        if (isCancelled?.()) return;
        console.info("Using local Socratic session:", err?.message || err);
      }
    },
    [courseSlug]
  );

  useEffect(() => {
    let cancelled = false;
    setSessionContext(null);
    setProgressionSnapshot(null);
    setInitialMessages([]);
    refreshSessionAndProgression(initialChapterId, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [courseSlug, initialChapterId, user?.id, refreshSessionAndProgression]);

  const rawCourseTitle =
    sessionContext?.course?.title ||
    COURSE_DISPLAY_NAMES[courseSlug] ||
    courseSlug
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const courseDisplayName = rawCourseTitle.replace(/^CERTIFY\s*[–—-]\s*/i, "").trim();

  const currentChapterTitle =
    progressionSnapshot?.chapterTitle ||
    cleanTitle(sessionContext?.session?.chapter?.title) ||
    courseDisplayName;

  const handleExit = () => {
    if (onNavigate) {
      onNavigate("course-details");
    }
  };

  // Start a clean backend session on the currently active unlocked chapter when clicking "Reset Thread"
  const handleNewChat = useCallback(async () => {
    const activeChapterId =
      progressionSnapshot?.chapterId ||
      sessionContext?.session?.chapter?.id ||
      initialChapterId ||
      undefined;
    try {
      const started = await api.startSession(courseSlug, activeChapterId);
      if (started?.session) {
        setSessionContext((prev) =>
          prev
            ? { ...prev, session: started.session }
            : {
                course: { id: "", slug: courseSlug, title: courseDisplayName },
                enrollment: { id: "", currentTier: "EASY", status: "ACTIVE" },
                session: started.session,
                conceptMasteries: [],
                curriculum: [],
              }
        );
        if (started.progressionSnapshot) {
          setProgressionSnapshot(started.progressionSnapshot);
        }
        setInitialMessages(mapMessages(started.session.messages));
      }
    } catch (err) {
      console.warn("[LearningStudio] Could not reset backend session:", err);
    }
  }, [
    courseSlug,
    courseDisplayName,
    initialChapterId,
    progressionSnapshot?.chapterId,
    sessionContext?.session?.chapter?.id,
  ]);

  // Manually advance from current section (S1->S2->S3) when readyToAdvance is true
  const handleAdvanceSection = async () => {
    const activeSessionId = sessionContext?.session?.id;
    if (!activeSessionId || isAdvancing) return;
    setIsAdvancing(true);
    try {
      await api.advanceSection(activeSessionId);
      await refreshSessionAndProgression();
      setTransitionToast("Advanced to the next section!");
      setTimeout(() => setTransitionToast(null), 3500);
    } catch (err: any) {
      console.warn("[LearningStudio] Section advance error:", err?.message);
    } finally {
      setIsAdvancing(false);
    }
  };

  // Smoothly transition to the next unlocked Chapter or Module right inside LearningStudio
  const handleAdvanceToNextChapter = async () => {
    const activeSessionId = sessionContext?.session?.id;
    const nextChap = progressionSnapshot?.nextChapter;
    if (isAdvancing) return;
    setIsAdvancing(true);
    try {
      if (nextChap?.id) {
        const started = await api.startSession(courseSlug, nextChap.id);
        if (started?.session) {
          setSessionContext((prev) =>
            prev ? { ...prev, session: started.session } : prev
          );
          if (started.progressionSnapshot) {
            setProgressionSnapshot(started.progressionSnapshot);
          }
          setInitialMessages(mapMessages(started.session.messages));
          setTransitionToast(
            nextChap.isNextModule
              ? `Unlocked & started Module ${nextChap.moduleOrder}: ${nextChap.title}!`
              : `Moved to Chapter: ${nextChap.title}!`
          );
          setTimeout(() => setTransitionToast(null), 4000);
          return;
        }
      }

      if (activeSessionId) {
        const advanced = await api.advanceChapter(activeSessionId);
        if (advanced?.session) {
          setSessionContext((prev) =>
            prev ? { ...prev, session: advanced.session } : prev
          );
          if (advanced.progressionSnapshot) {
            setProgressionSnapshot(advanced.progressionSnapshot);
          }
          setInitialMessages(mapMessages(advanced.session.messages));
          setTransitionToast(`Advanced to ${advanced.session.chapter?.title}!`);
          setTimeout(() => setTransitionToast(null), 4000);
        }
      }
    } catch (err: any) {
      console.warn("[LearningStudio] Next chapter transition failed:", err?.message);
    } finally {
      setIsAdvancing(false);
    }
  };

  /**
   * Real-time Socratic Tutor Streaming with Hard-Fenced Scoped RAG & Live Section Progression Updates
   */
  const handleStreamMessage = async (
    message: string,
    history: Array<{ role: "user" | "assistant"; content: string }>,
    onToken: (chunk: string) => void,
    signal?: AbortSignal
  ) => {
    let activeSessionId = sessionContext?.session?.id;

    if (!activeSessionId) {
      try {
        const started = await api.startSession(courseSlug, initialChapterId || undefined);
        if (started?.session?.id) {
          activeSessionId = started.session.id;
          setSessionContext((prev) =>
            prev
              ? { ...prev, session: started.session }
              : {
                  course: { id: "", slug: courseSlug, title: courseDisplayName },
                  enrollment: { id: "", currentTier: "EASY", status: "ACTIVE" },
                  session: started.session,
                  conceptMasteries: [],
                  curriculum: [],
                }
          );
          if (started.progressionSnapshot) {
            setProgressionSnapshot(started.progressionSnapshot);
          }
        }
      } catch (err) {
        console.warn("[LearningStudio] Could not start backend session, falling back to course chat:", err);
      }
    }

    if (activeSessionId) {
      await api.streamMessage(
        activeSessionId,
        message,
        onToken,
        (_stateUpdate) => {
          // Handled via section_status & progressionSnapshot
        },
        (_messageId) => {
          // Turn completed
        },
        signal,
        {
          onRubricUpdate: (rubricUpdate) => {
            if (
              Array.isArray(rubricUpdate?.newlyDemonstratedStatements) &&
              rubricUpdate.newlyDemonstratedStatements.length > 0
            ) {
              setTransitionToast(
                `Rubric Criterion Demonstrated (${rubricUpdate.demonstratedCriteriaCount}/${rubricUpdate.totalCriteriaCount})`
              );
              setTimeout(() => setTransitionToast(null), 3500);
            }
          },
          onSectionStatus: (statusPayload) => {
            if (statusPayload?.progressionSnapshot) {
              setProgressionSnapshot(statusPayload.progressionSnapshot);
            }
            if (statusPayload?.progressionTransition?.message) {
              setTransitionToast(statusPayload.progressionTransition.message);
              setTimeout(() => setTransitionToast(null), 4000);
            }
          },
          onDriftRedirect: (drift) => {
            if (drift?.message) {
              setTransitionToast(drift.message);
              setTimeout(() => setTransitionToast(null), 4000);
            }
          },
        }
      );
    } else {
      await api.streamCourseChat(courseSlug, message, history, onToken, signal);
    }
  };

  const handleSendMessage = async (
    message: string,
    _model: AIModel,
    _effort: ReasoningEffort
  ): Promise<string | void> => {
    if (sessionContext?.session?.id) {
      try {
        const token = localStorage.getItem("certify_token");
        const res = await fetch(
          `${API_BASE}/sessions/${sessionContext.session.id}/messages`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ content: message }),
          }
        );

        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.content) return data.content;
        }
      } catch {
        // Handled by local fallback
      }
    }
  };

  /**
   * Top Progression Stepper Bar inside the Studio Chat Box
   */
  const renderProgressionBar = () => {
    if (!progressionSnapshot) return null;

    const {
      moduleOrder,
      moduleTitle,
      chapterOrder,
      chapterTitle,
      chapterStatus,
      sections,
      activeSection,
      demonstratedCriteriaCount,
      totalCriteriaCount,
      checkpointUnlocked,
      practicalUnlocked,
      practicalPassed,
      practicalTaskId,
      nextChapter,
    } = progressionSnapshot;

    const canAdvanceNextChapter =
      chapterStatus === "COMPLETED" &&
      (!practicalTaskId || !practicalUnlocked || practicalPassed) &&
      Boolean(nextChapter?.isUnlocked);

    const canAdvanceSection =
      Boolean(activeSection?.readyToAdvance) &&
      (activeSection?.sequenceOrder ?? 0) < 3 &&
      activeSection?.status !== "COMPLETED";

    return (
      <div className="w-full px-5 sm:px-7 py-2 border-b border-white/[0.06] bg-[#0B0B0E] flex flex-wrap xl:flex-nowrap items-center justify-between gap-3 shrink-0">
        {/* Left: Coordinate Tag + Unified Segmented Stepper Rail */}
        <div className="flex items-center gap-2.5 min-w-0 max-w-full overflow-x-auto [&::-webkit-scrollbar]:hidden">
          <span
            title={moduleTitle}
            className="px-2 py-1 rounded-lg bg-white/[0.04] border border-white/[0.07] font-mono text-[10.5px] tracking-wider text-zinc-400 shrink-0"
          >
            M{String(moduleOrder).padStart(2, "0")} · C{String(chapterOrder).padStart(2, "0")}
          </span>

          <div className="inline-flex items-center p-0.5 rounded-xl bg-[#111116] border border-white/[0.07] shrink-0">
            {sections.map((sec) => {
              const isCurrent = activeSection?.id === sec.id;
              const isCompleted = sec.status === "COMPLETED";
              const isLocked = sec.status === "LOCKED";
              const shortLabel =
                SECTION_SHORT_LABELS[sec.sectionType] ||
                sec.title.replace(/^\d+\.\s*/, "");

              const isClickable =
                (sec.sectionType === "CHAPTER_CHECKPOINT" && checkpointUnlocked) ||
                (sec.sectionType === "MODULE_PRACTICAL" && practicalUnlocked);

              const handleStepClick = () => {
                if (sec.sectionType === "CHAPTER_CHECKPOINT" && checkpointUnlocked) {
                  setShowCheckpointModal(true);
                } else if (sec.sectionType === "MODULE_PRACTICAL" && practicalUnlocked) {
                  setShowPracticalModal(true);
                }
              };

              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={handleStepClick}
                  disabled={isLocked && !isClickable}
                  title={`${sec.title}: ${sec.objective}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap ${
                    isCurrent
                      ? "bg-white/[0.09] text-[#FEF5E5] shadow-2xs"
                      : isCompleted
                      ? isClickable
                        ? "text-zinc-300 hover:text-white hover:bg-white/[0.04] cursor-pointer"
                        : "text-zinc-300 cursor-default"
                      : !isLocked
                      ? isClickable
                        ? "text-zinc-300 hover:text-white hover:bg-white/[0.04] cursor-pointer"
                        : "text-zinc-400 cursor-default"
                      : "text-zinc-600 cursor-not-allowed"
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : isLocked ? (
                    <Lock className="w-2.5 h-2.5 text-zinc-600 shrink-0" />
                  ) : (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isCurrent ? "bg-[#E6CAA4]" : "bg-zinc-500"
                      }`}
                    />
                  )}
                  <span>{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Clean Telemetry + Unified Action Pills */}
        <div className="flex items-center gap-2 shrink-0">
          {totalCriteriaCount > 0 && (
            <div
              className="h-7 px-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] font-mono text-[10.5px] text-zinc-400 tabular-nums inline-flex items-center gap-1.5"
              title={`Demonstrated ${demonstratedCriteriaCount} of ${totalCriteriaCount} rubric criteria for ${chapterTitle}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  demonstratedCriteriaCount >= totalCriteriaCount
                    ? "bg-emerald-400"
                    : "bg-[#E6CAA4]"
                }`}
              />
              <span>
                Rubrics {demonstratedCriteriaCount}/{totalCriteriaCount}
              </span>
            </div>
          )}

          {checkpointUnlocked && (
            <button
              type="button"
              onClick={() => setShowCheckpointModal(true)}
              className="h-7 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 hover:text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3 h-3 text-[#E6CAA4]" />
              <span>
                {progressionSnapshot.chapterStatus === "COMPLETED"
                  ? "Review"
                  : "Checkpoint"}
              </span>
            </button>
          )}

          {practicalUnlocked && practicalTaskId && (
            <button
              type="button"
              onClick={() => setShowPracticalModal(true)}
              className="h-7 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 hover:text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {practicalPassed ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              ) : (
                <Code2 className="w-3 h-3 text-[#E6CAA4]" />
              )}
              <span>{practicalPassed ? "Practical Passed" : "Practical Lab"}</span>
            </button>
          )}

          {canAdvanceSection && activeSection && (
            <button
              type="button"
              onClick={handleAdvanceSection}
              disabled={isAdvancing}
              title={`Section objective satisfied for ${activeSection.title}`}
              className="h-7 px-2.5 rounded-lg bg-[#E6CAA4]/15 hover:bg-[#E6CAA4]/25 border border-[#E6CAA4]/30 text-[#E6CAA4] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Next Section</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}

          {canAdvanceNextChapter && nextChapter && (
            <button
              type="button"
              onClick={handleAdvanceToNextChapter}
              disabled={isAdvancing}
              title={`${chapterTitle} complete! Move on to ${
                nextChapter.isNextModule
                  ? `Module ${nextChapter.moduleOrder}: ${nextChapter.title}`
                  : nextChapter.title
              }`}
              className="group/next h-7 px-3 rounded-lg bg-[#F6F3EC] hover:bg-white text-[#09090B] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap"
            >
              <span>
                {nextChapter.isNextModule
                  ? `Start Module ${nextChapter.moduleOrder}`
                  : "Next Chapter"}
              </span>
              <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover/next:translate-x-0.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full min-h-0 overflow-hidden bg-[#030304] text-[#f5f5f7] flex flex-col relative">
      {/* Unobtrusive Top-Right Floating Milestone Toast (Never attached to composer) */}
      {transitionToast && (
        <div className="fixed top-4 right-6 z-40 max-w-sm px-3.5 py-2 rounded-xl bg-[#111115]/95 backdrop-blur-md border border-emerald-500/35 shadow-[0_14px_34px_rgba(0,0,0,0.75)] flex items-center gap-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="leading-snug">{transitionToast}</span>
          <button
            type="button"
            onClick={() => setTransitionToast(null)}
            className="text-zinc-400 hover:text-white text-[11px] cursor-pointer shrink-0 ml-1"
          >
            Dismiss
          </button>
        </div>
      )}

      <AiChat9
        initialTitle={currentChapterTitle}
        courseTitle={courseDisplayName}
        courseSlug={courseSlug}
        user={user}
        initialMessages={initialMessages}
        progressionBar={renderProgressionBar()}
        onExit={handleExit}
        onNewChat={handleNewChat}
        onSendMessage={handleSendMessage}
        onStreamMessage={handleStreamMessage}
      />

      {/* In-Studio Conceptual Checkpoint Modal (Section 4) */}
      {showCheckpointModal && progressionSnapshot && (
        <CheckpointPanel
          chapterId={progressionSnapshot.chapterId}
          chapterTitle={progressionSnapshot.chapterTitle}
          enrollmentId={progressionSnapshot.enrollmentId}
          onClose={() => setShowCheckpointModal(false)}
          onCompleted={async (res) => {
            await refreshSessionAndProgression();
            if (res?.isPassed) {
              setTransitionToast(res.message || "Checkpoint passed! Next stage unlocked.");
            }
          }}
        />
      )}

      {/* In-Studio Module Practical Coding Verification Modal (Section 5) */}
      {showPracticalModal &&
        progressionSnapshot &&
        progressionSnapshot.practicalTaskId && (
          <PracticalPanel
            enrollmentId={progressionSnapshot.enrollmentId}
            moduleId={progressionSnapshot.moduleId}
            moduleTitle={progressionSnapshot.moduleTitle}
            taskId={progressionSnapshot.practicalTaskId}
            objective={`Pass the deterministic unit test suite for ${progressionSnapshot.practicalTaskId} to complete ${progressionSnapshot.moduleTitle} and unlock the next module.`}
            onClose={() => setShowPracticalModal(false)}
            onCompleted={async (res) => {
              await refreshSessionAndProgression();
              if (res?.passed) {
                setTransitionToast("Module Practical Passed! Next Module Unlocked.");
              }
            }}
          />
        )}
    </div>
  );
};
