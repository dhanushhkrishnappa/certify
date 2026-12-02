import React, { useEffect, useState, useMemo } from "react";
import type {
  User,
  CourseCatalogItem,
  ProgressionTree,
} from "../types/index.js";
import { api } from "../services/api.js";
import { useTheme } from "../context/ThemeContext.js";
import { Award, Play, ArrowRight, BookOpen } from "lucide-react";

interface DashboardViewProps {
  user?: User | null;
  onContinueCourse: (slug: string) => void;
  onViewCourseDetails: (slug: string) => void;
  onNavigate: (view: string) => void;
}

interface IssuedCertificate {
  id: string;
  credentialId: string;
  tier: string;
  compositeScore: number;
  status: string;
  issuedAt: string;
}

interface UserActivityData {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  totalContributions: number;
  matrix: Array<Array<{ date: string; dateStr: string; count: number; level: number }>>;
}

const cleanTitle = (t?: string | null) => (t ? t.replace(/^\*+\s*/, "").trim() : "");

const HEATMAP_CELL_CLASSES = {
  light: [
    "bg-slate-200/75",
    "bg-emerald-200",
    "bg-emerald-400",
    "bg-emerald-600",
    "bg-emerald-700",
  ],
  dark: [
    "bg-white/[0.06]",
    "bg-[#163B2F]",
    "bg-[#1F634C]",
    "bg-[#2AA076]",
    "bg-[#4ADE80]",
  ],
} as const;

export const DashboardView: React.FC<DashboardViewProps> = ({
  user: _user,
  onContinueCourse,
  onViewCourseDetails,
  onNavigate,
}) => {
  const { isLight } = useTheme();
  const [courses, setCourses] = useState<CourseCatalogItem[]>([]);
  const [progression, setProgression] = useState<ProgressionTree | null>(null);
  const [certificates, setCertificates] = useState<IssuedCertificate[]>([]);
  const [activityData, setActivityData] = useState<UserActivityData | null>(null);

  const activeSlug = "python-fundamentals";

  useEffect(() => {
    let mounted = true;
    setProgression(null);
    setCertificates([]);
    setActivityData(null);

    Promise.all([
      api.listCourses().catch(() => ({ courses: [] })),
      api.getProgression(activeSlug).catch(() => null),
      api.getMyCertificates().catch(() => ({ certificates: [] })),
      api.getUserActivity().catch(() => null),
    ]).then(([courseData, progData, certData, actData]) => {
      if (!mounted) return;
      setCourses(courseData.courses || []);
      setProgression(progData?.progression || null);
      setCertificates((certData.certificates as IssuedCertificate[]) || []);
      if (actData) {
        setActivityData(actData);
      }
    });

    return () => {
      mounted = false;
    };
  }, [_user?.id]);

  const activeCourse = courses.find((c) => c.slug === activeSlug) || courses[0];
  const hasCertificate = certificates.length > 0;

  const activeLesson = useMemo(() => {
    if (!progression) return null;
    for (const mod of progression.modules) {
      for (const ch of mod.chapters) {
        if (
          ch.status === "IN_PROGRESS" ||
          ch.status === "AWAITING_CHECKPOINT" ||
          ch.status === "REMEDIATING" ||
          ch.status === "UNLOCKED"
        ) {
          const totalSec = ch.sections.length;
          const doneSec = ch.sections.filter((s) => s.status === "COMPLETED").length;
          return {
            moduleTitle: mod.title,
            chapterTitle: cleanTitle(ch.title),
            chapterOrder: ch.sequenceOrder,
            status: ch.status,
            sectionsDone: doneSec,
            sectionsTotal: totalSec,
            chapterPct: totalSec > 0 ? Math.round((doneSec / totalSec) * 100) : 0,
          };
        }
      }
    }
    return null;
  }, [progression]);

  const totalChapters = progression?.summary.chaptersTotal ?? activeCourse?.chapterCount ?? 29;
  const completedChapters = progression?.summary.chaptersCompleted ?? 0;
  const percentComplete = progression ? Math.round(progression.summary.percentComplete) : 0;
  const allChaptersCompleted = totalChapters > 0 && completedChapters >= totalChapters;
  const isFullyCertified = hasCertificate || allChaptersCompleted;

  const displayMatrix = useMemo(() => {
    if (activityData?.matrix && activityData.matrix.length > 0) {
      return activityData.matrix;
    }
    return Array.from({ length: 16 }, () =>
      Array.from({ length: 7 }, () => ({
        date: "",
        dateStr: "",
        count: 0,
        level: 0,
      }))
    );
  }, [activityData]);

  const currentStreak = activityData?.currentStreak ?? 0;
  const longestStreak = activityData?.longestStreak ?? 0;
  const totalContributions = activityData?.totalContributions ?? 0;

  const monthLabels = useMemo(() => {
    const indices = [0, 5, 10, Math.max(0, displayMatrix.length - 1)];
    const labels = indices.map((idx) => {
      const sample = displayMatrix[idx]?.[0]?.dateStr;
      return sample ? sample.split(" ")[0] : "";
    });
    if (labels.every(Boolean)) return labels;
    const now = new Date();
    return [-3, -2, -1, 0].map((offset) => {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      return d.toLocaleDateString("en-US", { month: "short" });
    });
  }, [displayMatrix]);

  // Surface tokens seamlessly matched to custom studio artwork backgrounds
  const heroSurface = isLight
    ? "bg-[#FAF8F5] border border-black/[0.08] text-slate-900 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)]"
    : "bg-[#111114] border border-white/[0.08] text-[#FEF5E5] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)]";

  const cardSurface = isLight
    ? "bg-[#FDFCFB] border border-black/[0.08] text-slate-900 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)]"
    : "bg-[#111114] border border-white/[0.08] text-[#FEF5E5] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)]";

  const primaryBtn = isLight
    ? "bg-[#0B0B0E] hover:bg-neutral-800 text-white"
    : "bg-white hover:bg-[#EAE6DF] text-[#0B0B0E]";

  const secondaryBtn = isLight
    ? "bg-white hover:bg-slate-100 text-slate-700 border border-black/[0.1]"
    : "bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 border border-white/[0.1]";

  const mutedText = isLight ? "text-slate-500" : "text-zinc-400";
  const bodyText = isLight ? "text-slate-600" : "text-zinc-400";
  const kickerAccent = isLight ? "text-[#4C1D95]" : "text-[#E6CAA4]";
  const dividerColor = isLight ? "border-black/[0.07]" : "border-white/[0.07]";
  const cellPalette = isLight ? HEATMAP_CELL_CLASSES.light : HEATMAP_CELL_CLASSES.dark;

  return (
    <div className="space-y-4 pb-10" data-purpose="main-dashboard-body">
      {/* ROW 1: Standout Python Card (8 cols) + Compact Practice Activity (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* CARD 1: PYTHON HERO */}
        <section
          aria-label="Active Track Overview"
          className={`xl:col-span-8 rounded-2xl p-6 sm:px-7 sm:py-6 flex flex-col md:flex-row md:items-center justify-between gap-6 transition-colors duration-300 ${heroSurface}`}
        >
          <div className="flex-1 min-w-0">
            <div className={`font-mono text-[10px] uppercase tracking-[0.2em] font-medium mb-1.5 ${kickerAccent}`}>
              Active Curriculum
            </div>

            <h2 className="font-['Newsreader',Georgia,serif] text-2xl sm:text-[30px] font-normal tracking-[-0.02em] leading-[1.15]">
              Python{" "}
              <span
                className={`italic font-['Cormorant_Garamond',Georgia,serif] font-semibold ${kickerAccent}`}
              >
                Fundamentals
              </span>
            </h2>

            <p className={`font-['Inter',sans-serif] text-[12.5px] leading-[1.6] mt-2 max-w-md ${bodyText}`}>
              Runtime memory topologies, object references, mutable data structures, and algorithmic reasoning under Socratic assessment.
            </p>

            {/* Compact Progress Rail */}
            <div className="mt-5 mb-5 max-w-md">
              <div className="flex items-baseline justify-between mb-1.5">
                <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${mutedText}`}>
                  Curriculum Progression
                </span>
                <span className="font-mono text-xs tabular-nums font-semibold">
                  {percentComplete}%{" "}
                  <span className={`font-normal ${mutedText}`}>
                    ({completedChapters}/{totalChapters})
                  </span>
                </span>
              </div>
              <div
                className={`w-full h-1.5 rounded-full overflow-hidden ${
                  isLight ? "bg-slate-200/75" : "bg-white/[0.07]"
                }`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-out ${
                    isLight ? "bg-emerald-600" : "bg-emerald-400"
                  }`}
                  style={{ width: `${percentComplete}%` }}
                />
              </div>
            </div>

            {/* Cleanly Padded Single-Row Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onContinueCourse(activeSlug)}
                className={`h-10 px-5 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer whitespace-nowrap ${primaryBtn}`}
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>
                  {isFullyCertified
                    ? "Launch Sandbox"
                    : progression
                    ? "Continue Learning"
                    : "Start Track"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onViewCourseDetails(activeSlug)}
                className={`h-10 px-4 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] font-medium text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${secondaryBtn}`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Syllabus</span>
              </button>

              {hasCertificate && (
                <button
                  type="button"
                  onClick={() => onNavigate("credentials")}
                  className={`h-10 px-4 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] font-medium text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${secondaryBtn}`}
                >
                  <Award className={`w-3.5 h-3.5 shrink-0 ${kickerAccent}`} />
                  <span>Certificate</span>
                </button>
              )}
            </div>
          </div>

          {/* Seamless Bespoke Python Sculpture Render */}
          <div className="hidden md:flex items-center justify-center shrink-0 w-44 h-44 lg:w-48 lg:h-48 relative select-none pointer-events-none">
            <img
              src={isLight ? "/python-hero-light.jpg" : "/python-hero-dark.jpg"}
              alt="Python Fundamentals architectural emblem"
              className="w-full h-full object-contain"
              style={{
                maskImage: "radial-gradient(circle, black 58%, transparent 96%)",
                WebkitMaskImage: "radial-gradient(circle, black 58%, transparent 96%)",
              }}
            />
          </div>
        </section>

        {/* CARD 2: COMPACT PRACTICE ACTIVITY */}
        <section
          aria-label="Practice Activity"
          className={`xl:col-span-4 rounded-2xl p-5 flex flex-col justify-between transition-colors duration-300 ${cardSurface}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-['Newsreader',Georgia,serif] text-lg font-normal tracking-tight leading-tight">
                Practice Activity
              </h3>
            </div>

            <div className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${mutedText}`}>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  currentStreak > 0 ? "bg-emerald-500" : isLight ? "bg-slate-400" : "bg-zinc-600"
                }`}
              />
              <span>{currentStreak > 0 ? "Active" : "Ready"}</span>
            </div>
          </div>

          {/* Compact Telemetry Row */}
          <div className={`grid grid-cols-3 py-2.5 mb-3.5 border-y ${dividerColor}`}>
            <div className={`pr-2 border-r ${dividerColor}`}>
              <div className="font-['Newsreader',Georgia,serif] text-xl font-normal tabular-nums leading-none">
                {currentStreak}
              </div>
              <div className={`font-['Inter',sans-serif] text-[10px] mt-1 ${mutedText}`}>
                Streak
              </div>
            </div>

            <div className={`px-3 border-r ${dividerColor}`}>
              <div className="font-['Newsreader',Georgia,serif] text-xl font-normal tabular-nums leading-none">
                {longestStreak}
              </div>
              <div className={`font-['Inter',sans-serif] text-[10px] mt-1 ${mutedText}`}>
                Best
              </div>
            </div>

            <div className="pl-3">
              <div className="font-['Newsreader',Georgia,serif] text-xl font-normal tabular-nums leading-none">
                {totalContributions}
              </div>
              <div className={`font-['Inter',sans-serif] text-[10px] mt-1 ${mutedText}`}>
                Sessions
              </div>
            </div>
          </div>

          {/* Crisp Fixed-Size Mini Heatmap (10px x 10px tiles, compact & sharp) */}
          <div className="flex flex-col items-center">
            <div className="w-[205px]">
              <div className={`flex items-center justify-between font-mono text-[9.5px] mb-1.5 ${mutedText}`}>
                {monthLabels.map((m, idx) => (
                  <span key={`${m}-${idx}`}>{m}</span>
                ))}
              </div>

              <div className="flex items-start gap-[3px]">
                {displayMatrix.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-[3px]">
                    {week.map((cell, dIdx) => {
                      const levelClass = cellPalette[Math.min(4, Math.max(0, cell.level))];
                      return (
                        <div
                          key={dIdx}
                          title={
                            cell.dateStr
                              ? `${cell.dateStr}: ${
                                  cell.count > 0 ? `${cell.count} interactions` : "No activity"
                                }`
                              : "No activity"
                          }
                          className={`w-[10px] h-[10px] rounded-[2px] transition-opacity duration-150 hover:opacity-80 ${levelClass}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Compact Footer */}
          <div className={`flex items-center justify-between pt-3 mt-3.5 border-t ${dividerColor} font-['Inter',sans-serif] text-[10.5px] ${mutedText}`}>
            <span>16-week log</span>
            <div className="flex items-center gap-1">
              <span>Less</span>
              {cellPalette.slice(0, 4).map((cls, idx) => (
                <span key={idx} className={`w-2 h-2 rounded-[2px] inline-block ${cls}`} />
              ))}
              <span>More</span>
            </div>
          </div>
        </section>
      </div>

      {/* ROW 2: COMPACT RESUME / NEXT LESSON BAR */}
      <section
        aria-label="Continue From Where You Left Off"
        className={`rounded-2xl px-6 py-4 sm:px-7 sm:py-5 transition-colors duration-300 ${cardSurface}`}
      >
        {isFullyCertified ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-500 font-medium">
                Track Completed · {totalChapters} Chapters Cleared
              </div>
              <h2 className="font-['Newsreader',Georgia,serif] text-lg sm:text-xl font-normal tracking-tight">
                Python Fundamentals &amp; Systems Architecture
              </h2>
              <p className={`font-['Inter',sans-serif] text-xs max-w-2xl ${bodyText}`}>
                Continue exploring deeper runtime scenarios and edge-case questions in the Socratic AI Sandbox.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onContinueCourse(activeSlug)}
                className={`h-10 px-5 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer whitespace-nowrap ${primaryBtn}`}
              >
                <span>Open Sandbox</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onViewCourseDetails(activeSlug)}
                className={`h-10 px-4 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] font-medium text-xs inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap ${secondaryBtn}`}
              >
                Syllabus
              </button>
            </div>
          </div>
        ) : activeLesson ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 flex-1 min-w-0">
              <div className={`font-mono text-[10px] uppercase tracking-[0.18em] font-medium ${kickerAccent}`}>
                In Progress · {activeLesson.moduleTitle}
              </div>
              <h2 className="font-['Newsreader',Georgia,serif] text-lg sm:text-xl font-normal tracking-tight">
                Chapter {activeLesson.chapterOrder}: {activeLesson.chapterTitle}
              </h2>
              <div className="flex items-center gap-3 pt-1 max-w-sm">
                <div
                  className={`flex-1 h-1.5 rounded-full overflow-hidden ${
                    isLight ? "bg-slate-200/75" : "bg-white/[0.07]"
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isLight ? "bg-emerald-600" : "bg-emerald-400"
                    }`}
                    style={{ width: `${activeLesson.chapterPct}%` }}
                  />
                </div>
                <span className={`font-mono text-[11px] tabular-nums ${mutedText}`}>
                  {activeLesson.sectionsDone}/{activeLesson.sectionsTotal} sections
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onContinueCourse(activeSlug)}
              className={`h-10 px-5 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer shrink-0 whitespace-nowrap ${primaryBtn}`}
            >
              <span>Resume Lesson</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className={`font-mono text-[10px] uppercase tracking-[0.18em] font-medium ${kickerAccent}`}>
                Up Next · Module 01
              </div>
              <h2 className="font-['Newsreader',Georgia,serif] text-lg sm:text-xl font-normal tracking-tight">
                Python Execution Model, REPL, Scripts &amp; Indentation
              </h2>
              <p className={`font-['Inter',sans-serif] text-xs max-w-xl ${bodyText}`}>
                Begin building first-principles intuition through interactive dialogue and guided exercises.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onViewCourseDetails(activeSlug)}
              className={`h-10 px-5 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer shrink-0 whitespace-nowrap ${primaryBtn}`}
            >
              <span>Start Module 01</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
