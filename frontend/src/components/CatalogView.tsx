import React, { useEffect, useState, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowUpDown,
  BarChart3,
  Check,
  ChevronDown,
  Clock,
  Layers,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { api } from "../services/api.js";
import type {
  CourseCatalogItem,
  CourseDetail,
  Module,
  Chapter,
  User,
  ProgressionTree,
} from "../types/index.js";
import { SpotlightCard } from "./common/SpotlightCard.js";
import { useTheme } from "../context/ThemeContext.js";

interface CatalogViewProps {
  user?: User | null;
  searchQuery?: string;
  onClearSearch?: () => void;
  onSelectCourse: (slug: string) => void;
  onViewCourseDetails?: (slug: string) => void;
}

interface CuratedCourseMeta {
  id: string;
  trackCode: string;
  discipline: string;
  slug: string;
  title: string;
  titleLead: string;
  titleItalic: string;
  summary: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  modulesCount: number;
  estimatedHours: string;
  isFeatured?: boolean;
  isAvailable: boolean;
  status: "in-progress" | "not-started" | "completed";
  progress?: number;
  keywords: string[];
  artType: "python" | "webdev" | "dsa" | "genai" | "sql" | "devops";
}

const CURATED_CATALOG: CuratedCourseMeta[] = [
  {
    id: "course-python",
    trackCode: "01",
    discipline: "Core Track",
    slug: "python-fundamentals",
    title: "Python Fundamentals",
    titleLead: "Python",
    titleItalic: "Fundamentals",
    summary:
      "Master Python from first principles. Build real systems, reason through memory models, and earn verified credentials.",
    level: "Beginner",
    modulesCount: 10,
    estimatedHours: "42 hours",
    isFeatured: true,
    isAvailable: true,
    status: "not-started",
    keywords: ["python", "memory", "functions", "oop", "data structures", "viva"],
    artType: "python",
  },
  {
    id: "course-webdev",
    trackCode: "02",
    discipline: "Web Systems",
    slug: "web-development-foundations",
    title: "Web Development Foundations",
    titleLead: "Web Development",
    titleItalic: "Foundations",
    summary:
      "Architect modern interfaces and resilient web applications from semantic markup through reactive component state.",
    level: "Beginner",
    modulesCount: 12,
    estimatedHours: "48 hours",
    isAvailable: false,
    status: "not-started",
    keywords: ["html", "css", "javascript", "typescript", "react", "dom", "frontend"],
    artType: "webdev",
  },
  {
    id: "course-dsa",
    trackCode: "03",
    discipline: "Algorithms",
    slug: "data-structures-problem-solving",
    title: "Data Structures & Problem Solving",
    titleLead: "Data Structures &",
    titleItalic: "Problem Solving",
    summary:
      "Develop algorithmic intuition over trees, graphs, dynamic programming, and asymptotic trade-offs.",
    level: "Intermediate",
    modulesCount: 14,
    estimatedHours: "52 hours",
    isAvailable: false,
    status: "not-started",
    keywords: ["dsa", "algorithms", "trees", "graphs", "complexity", "interview"],
    artType: "dsa",
  },
  {
    id: "course-genai",
    trackCode: "04",
    discipline: "Applied AI",
    slug: "generative-ai-developers",
    title: "Generative AI for Developers",
    titleLead: "Generative AI",
    titleItalic: "for Developers",
    summary:
      "Design reliable LLM systems, structured tool pipelines, embeddings, and grounded evaluation harnesses.",
    level: "Intermediate",
    modulesCount: 10,
    estimatedHours: "40 hours",
    isAvailable: false,
    status: "not-started",
    keywords: ["ai", "llm", "agents", "rag", "embeddings", "prompts"],
    artType: "genai",
  },
  {
    id: "course-sql",
    trackCode: "05",
    discipline: "Data Systems",
    slug: "databases-sql",
    title: "Databases & SQL",
    titleLead: "Databases &",
    titleItalic: "SQL",
    summary:
      "Model normalized schemas, tune B-tree indexes, analyze query plans, and guarantee transactional integrity.",
    level: "Beginner",
    modulesCount: 8,
    estimatedHours: "32 hours",
    isAvailable: false,
    status: "not-started",
    keywords: ["sql", "postgres", "relational", "indexes", "acid", "queries"],
    artType: "sql",
  },
  {
    id: "course-devops",
    trackCode: "06",
    discipline: "Infrastructure",
    slug: "devops-cloud-essentials",
    title: "DevOps & Cloud Essentials",
    titleLead: "DevOps &",
    titleItalic: "Cloud Essentials",
    summary:
      "Automate CI/CD pipelines, container runtimes, edge deployments, observability, and fault-tolerant infrastructure.",
    level: "Intermediate",
    modulesCount: 10,
    estimatedHours: "45 hours",
    isAvailable: false,
    status: "not-started",
    keywords: ["devops", "cloud", "docker", "ci/cd", "workers", "containers"],
    artType: "devops",
  },
];

const LEVEL_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All Levels" },
  { value: "Beginner", label: "Beginner" },
  { value: "Intermediate", label: "Intermediate" },
];

const SORT_OPTIONS: Array<{ value: "relevant" | "modules" | "hours"; label: string }> = [
  { value: "relevant", label: "Most Relevant" },
  { value: "modules", label: "Most Modules" },
  { value: "hours", label: "Longest Track" },
];

interface StageAtmosphere {
  darkBg: string;
  lightBg: string;
  lightBorder: string;
  darkBorder: string;
  accentLight: string;
  accentDark: string;
  dotLight: string;
  dotDark: string;
}

const STAGE_ATMOSPHERES: Record<CuratedCourseMeta["artType"], StageAtmosphere> = {
  python: {
    darkBg:
      "radial-gradient(circle at 20% 20%, rgba(55, 118, 171, 0.24), transparent 55%), radial-gradient(circle at 82% 80%, rgba(234, 179, 8, 0.16), transparent 55%), linear-gradient(145deg, #101420 0%, #0B0C11 100%)",
    lightBg:
      "radial-gradient(circle at 18% 18%, rgba(59, 130, 246, 0.14), transparent 55%), radial-gradient(circle at 85% 82%, rgba(245, 158, 11, 0.14), transparent 55%), linear-gradient(145deg, #F0F5FF 0%, #FBF7EE 100%)",
    lightBorder: "rgba(59, 130, 246, 0.16)",
    darkBorder: "rgba(96, 165, 250, 0.14)",
    accentLight: "#2563EB",
    accentDark: "#FBBF24",
    dotLight: "rgba(37, 99, 235, 0.12)",
    dotDark: "rgba(147, 197, 253, 0.10)",
  },
  webdev: {
    darkBg:
      "radial-gradient(circle at 25% 25%, rgba(124, 58, 237, 0.24), transparent 58%), radial-gradient(circle at 80% 75%, rgba(236, 72, 153, 0.12), transparent 55%), linear-gradient(145deg, #141022 0%, #0B0B10 100%)",
    lightBg:
      "radial-gradient(circle at 20% 20%, rgba(124, 58, 237, 0.13), transparent 58%), radial-gradient(circle at 85% 80%, rgba(236, 72, 153, 0.08), transparent 55%), linear-gradient(145deg, #F3F0FF 0%, #FDF2F8 100%)",
    lightBorder: "rgba(124, 58, 237, 0.16)",
    darkBorder: "rgba(167, 139, 250, 0.14)",
    accentLight: "#6D28D9",
    accentDark: "#C4B5FD",
    dotLight: "rgba(109, 40, 217, 0.12)",
    dotDark: "rgba(196, 181, 253, 0.10)",
  },
  dsa: {
    darkBg:
      "radial-gradient(circle at 50% 20%, rgba(244, 63, 94, 0.20), transparent 58%), radial-gradient(circle at 80% 80%, rgba(245, 158, 11, 0.14), transparent 55%), linear-gradient(145deg, #181018 0%, #0B0B10 100%)",
    lightBg:
      "radial-gradient(circle at 22% 20%, rgba(244, 63, 94, 0.11), transparent 58%), radial-gradient(circle at 82% 80%, rgba(245, 158, 11, 0.12), transparent 55%), linear-gradient(145deg, #FFF1F2 0%, #FFFBEB 100%)",
    lightBorder: "rgba(225, 29, 72, 0.14)",
    darkBorder: "rgba(251, 113, 133, 0.14)",
    accentLight: "#E11D48",
    accentDark: "#FB7185",
    dotLight: "rgba(225, 29, 72, 0.11)",
    dotDark: "rgba(251, 113, 133, 0.10)",
  },
  genai: {
    darkBg:
      "radial-gradient(circle at 25% 30%, rgba(139, 92, 246, 0.24), transparent 56%), radial-gradient(circle at 80% 75%, rgba(6, 182, 212, 0.16), transparent 56%), linear-gradient(145deg, #101324 0%, #0B0B10 100%)",
    lightBg:
      "radial-gradient(circle at 20% 22%, rgba(6, 182, 212, 0.12), transparent 58%), radial-gradient(circle at 82% 78%, rgba(124, 58, 237, 0.12), transparent 58%), linear-gradient(145deg, #ECFEFF 0%, #F5F3FF 100%)",
    lightBorder: "rgba(8, 145, 178, 0.15)",
    darkBorder: "rgba(56, 189, 248, 0.14)",
    accentLight: "#0891B2",
    accentDark: "#38BDF8",
    dotLight: "rgba(8, 145, 178, 0.12)",
    dotDark: "rgba(103, 232, 249, 0.10)",
  },
  sql: {
    darkBg:
      "radial-gradient(circle at 22% 24%, rgba(16, 185, 129, 0.20), transparent 56%), radial-gradient(circle at 82% 78%, rgba(245, 158, 11, 0.12), transparent 56%), linear-gradient(145deg, #0D1815 0%, #0B0C10 100%)",
    lightBg:
      "radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.13), transparent 58%), radial-gradient(circle at 85% 82%, rgba(245, 158, 11, 0.10), transparent 58%), linear-gradient(145deg, #ECFDF5 0%, #F7FEE7 100%)",
    lightBorder: "rgba(5, 150, 105, 0.16)",
    darkBorder: "rgba(52, 211, 153, 0.14)",
    accentLight: "#059669",
    accentDark: "#34D399",
    dotLight: "rgba(5, 150, 105, 0.11)",
    dotDark: "rgba(110, 231, 183, 0.10)",
  },
  devops: {
    darkBg:
      "radial-gradient(circle at 20% 25%, rgba(14, 165, 233, 0.22), transparent 56%), radial-gradient(circle at 82% 75%, rgba(99, 102, 241, 0.16), transparent 56%), linear-gradient(145deg, #0D1520 0%, #0B0B10 100%)",
    lightBg:
      "radial-gradient(circle at 20% 22%, rgba(14, 165, 233, 0.13), transparent 58%), radial-gradient(circle at 84% 80%, rgba(99, 102, 241, 0.11), transparent 58%), linear-gradient(145deg, #F0F9FF 0%, #EEF2FF 100%)",
    lightBorder: "rgba(2, 132, 199, 0.15)",
    darkBorder: "rgba(56, 189, 248, 0.14)",
    accentLight: "#0284C7",
    accentDark: "#38BDF8",
    dotLight: "rgba(2, 132, 199, 0.11)",
    dotDark: "rgba(125, 211, 252, 0.10)",
  },
};

const CourseCoverStage: React.FC<{
  course: CuratedCourseMeta;
  isLight: boolean;
}> = ({ course, isLight }) => {
  const atmo = STAGE_ATMOSPHERES[course.artType];
  const accentStroke = isLight ? atmo.accentLight : atmo.accentDark;
  const lineStroke = isLight ? "rgba(15, 23, 42, 0.16)" : "rgba(255, 255, 255, 0.16)";
  const trackText = isLight ? "text-slate-600" : "text-zinc-400";
  const elevatedTileClass = isLight
    ? "bg-[#FFFFFF]/95 border-black/[0.08] shadow-[0_12px_26px_-10px_rgba(15,23,42,0.16)]"
    : "bg-[#15161E]/90 border-white/[0.12] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.85)]";

  return (
    <div
      className="relative h-[140px] rounded-[14px] overflow-hidden select-none border transition-colors duration-300"
      style={{
        background: isLight ? atmo.lightBg : atmo.darkBg,
        borderColor: isLight ? atmo.lightBorder : atmo.darkBorder,
      }}
    >
      {/* Subtle Blueprint Dot Matrix */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(${isLight ? atmo.dotLight : atmo.dotDark} 1.1px, transparent 1.1px)`,
          backgroundSize: "15px 15px",
        }}
      />

      {/* Interactive Specular Sheen on Hover */}
      <div
        className={`absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500 ${
          isLight
            ? "bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.65),transparent_70%)]"
            : "bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.06),transparent_70%)]"
        }`}
      />

      {/* Top Metadata Strip */}
      <div className="relative z-10 flex items-center justify-between px-3.5 pt-3">
        <span className={`font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] ${trackText}`}>
          {course.trackCode} · {course.discipline}
        </span>

        {course.isAvailable ? (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wide border backdrop-blur-xs ${
              isLight
                ? "bg-[#ECFDF5] text-emerald-800 border-emerald-500/30 shadow-2xs"
                : "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Active</span>
          </span>
        ) : (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[9px] font-medium uppercase tracking-[0.11em] border backdrop-blur-xs ${
              isLight
                ? "bg-[#FFFFFF]/85 text-slate-600 border-black/[0.08]"
                : "bg-[#191A24]/85 text-zinc-400 border-white/[0.1]"
            }`}
          >
            Upcoming
          </span>
        )}
      </div>

      {/* Foreground Subject Sculpture / Schematic */}
      <div className="relative z-10 h-[96px] flex items-center justify-center px-4 pb-2">
        {course.artType === "python" && (
          <div className="relative flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105">
            <div
              className={`w-[58px] h-[58px] rounded-2xl border flex items-center justify-center transition-all duration-500 ${elevatedTileClass}`}
            >
              <svg className="w-9 h-9" viewBox="0 0 128 128" aria-hidden="true">
                <path
                  d="M63.5 16.5c-24.8 0-23.2 10.7-23.2 10.7l.03 11.1h23.7v3.4H30.6s-15.5 1.8-15.5 23.3c0 21.6 13.5 22.4 13.5 22.4h8.1v-11.3s-.4-13.5 13.3-13.5h23v-3.4H49.3s-3.4-.4-3.4-3.4.4-3.4 3.4-3.4h37.4s11.5-.7 11.5-11.8c0-11.1-10.8-24.1-34.7-24.1zm-13.2 7.3c2.3 0 4.1 1.8 4.1 4.1s-1.8 4.1-4.1 4.1-4.1-1.8-4.1-4.1 1.8-4.1 4.1-4.1z"
                  fill="#3776ab"
                />
                <path
                  d="M64.5 111.5c24.8 0 23.2-10.7 23.2-10.7l-.03-11.1H64v-3.4h33.4s15.5-1.8 15.5-23.3c0-21.6-13.5-22.4-13.5-22.4h-8.1v11.3s.4 13.5-13.3 13.5H55v3.4h23.7s3.4.4 3.4 3.4-.4 3.4-3.4 3.4H44.7s-11.5.7-11.5 11.8c0 11.1 10.8 24.1 34.7 24.1zm13.2-7.3c-2.3 0-4.1-1.8-4.1-4.1s1.8-4.1 4.1-4.1 4.1 1.8 4.1 4.1-1.8 4.1-4.1 4.1z"
                  fill="#eab308"
                />
              </svg>
            </div>
            <span
              className={`absolute -left-[86px] font-mono text-[9.5px] font-medium px-2 py-1 rounded-lg border transition-transform duration-500 group-hover:-translate-x-1 ${elevatedTileClass} ${trackText}`}
            >
              def verify()
            </span>
            <span
              className={`absolute -right-[74px] font-mono text-[9.5px] font-medium px-2 py-1 rounded-lg border transition-transform duration-500 group-hover:translate-x-1 ${elevatedTileClass} ${trackText}`}
            >
              0x7F · ast
            </span>
          </div>
        )}

        {course.artType === "webdev" && (
          <div className="relative flex items-center justify-center w-44 h-20">
            <div
              className={`w-36 h-16 rounded-xl border p-2.5 flex flex-col justify-between transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1 group-hover:-translate-x-1 ${elevatedTileClass}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                </div>
                <span className={`font-mono text-[8.5px] ${trackText}`}>app.tsx</span>
              </div>
              <div className="space-y-1.5">
                <div className="h-1.5 w-16 rounded-full bg-[#7C3AED]/45" />
                <div className={`h-1 w-24 rounded-full ${isLight ? "bg-slate-200" : "bg-zinc-700"}`} />
              </div>
            </div>
            <div
              className={`absolute right-2 bottom-0 w-20 h-11 rounded-lg border p-2 flex flex-col justify-between transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0.5 group-hover:translate-x-1 ${elevatedTileClass}`}
            >
              <span className={`font-mono text-[8.5px] font-medium ${trackText}`}>&lt;UI /&gt;</span>
              <div className="flex gap-1">
                <span className="h-1.5 flex-1 rounded-full bg-emerald-500/60" />
                <span className="h-1.5 w-4 rounded-full bg-violet-500/60" />
              </div>
            </div>
          </div>
        )}

        {course.artType === "dsa" && (
          <svg
            className="w-44 h-20 overflow-visible transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
            viewBox="0 0 180 80"
            fill="none"
            aria-hidden="true"
          >
            <line x1="90" y1="15" x2="50" y2="42" stroke={lineStroke} strokeWidth="1.5" />
            <line
              x1="90"
              y1="15"
              x2="130"
              y2="42"
              stroke={accentStroke}
              strokeWidth="2"
              className="opacity-75 group-hover:opacity-100 transition-opacity duration-300"
            />
            <line x1="50" y1="42" x2="30" y2="66" stroke={lineStroke} strokeWidth="1.4" />
            <line x1="50" y1="42" x2="70" y2="66" stroke={lineStroke} strokeWidth="1.4" />
            <line
              x1="130"
              y1="42"
              x2="110"
              y2="66"
              stroke={accentStroke}
              strokeWidth="2"
              className="opacity-75 group-hover:opacity-100 transition-opacity duration-300"
            />
            <line x1="130" y1="42" x2="152" y2="66" stroke={lineStroke} strokeWidth="1.4" />
            <circle cx="90" cy="15" r="6" fill={isLight ? "#FFFFFF" : "#15161E"} stroke={accentStroke} strokeWidth="2" />
            <circle cx="50" cy="42" r="5" fill={isLight ? "#FFFFFF" : "#15161E"} stroke={lineStroke} strokeWidth="1.6" />
            <circle cx="130" cy="42" r="5.5" fill={isLight ? "#FFFFFF" : "#15161E"} stroke={accentStroke} strokeWidth="2" />
            <circle cx="30" cy="66" r="4" fill={isLight ? "#FFFFFF" : "#15161E"} stroke={lineStroke} strokeWidth="1.5" />
            <circle cx="70" cy="66" r="4" fill={isLight ? "#FFFFFF" : "#15161E"} stroke={lineStroke} strokeWidth="1.5" />
            <circle cx="110" cy="66" r="5" fill={accentStroke} />
            <circle cx="152" cy="66" r="4" fill={isLight ? "#FFFFFF" : "#15161E"} stroke={lineStroke} strokeWidth="1.5" />
          </svg>
        )}

        {course.artType === "genai" && (
          <svg
            className="w-44 h-20 overflow-visible transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
            viewBox="0 0 180 80"
            fill="none"
            aria-hidden="true"
          >
            {[20, 40, 60].map((y1) =>
              [24, 56].map((y2) => (
                <line
                  key={`${y1}-${y2}`}
                  x1="38"
                  y1={y1}
                  x2="90"
                  y2={y2}
                  stroke={lineStroke}
                  strokeWidth="1.2"
                />
              ))
            )}
            {[24, 56].map((y2) => (
              <line
                key={y2}
                x1="90"
                y1={y2}
                x2="142"
                y2="40"
                stroke={accentStroke}
                strokeWidth="1.8"
                className="opacity-75 group-hover:opacity-100 transition-opacity duration-300"
              />
            ))}
            {[20, 40, 60].map((y) => (
              <circle
                key={`in-${y}`}
                cx="38"
                cy={y}
                r="4.2"
                fill={isLight ? "#FFFFFF" : "#15161E"}
                stroke={lineStroke}
                strokeWidth="1.5"
              />
            ))}
            {[24, 56].map((y) => (
              <circle
                key={`mid-${y}`}
                cx="90"
                cy={y}
                r="5.2"
                fill={isLight ? "#FFFFFF" : "#15161E"}
                stroke={accentStroke}
                strokeWidth="1.8"
              />
            ))}
            <circle
              cx="142"
              cy="40"
              r="8"
              fill={accentStroke}
              fillOpacity={0.22}
              stroke={accentStroke}
              strokeWidth="1.8"
            />
            <circle cx="142" cy="40" r="3" fill={accentStroke} />
          </svg>
        )}

        {course.artType === "sql" && (
          <div className="relative flex items-center gap-4 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]">
            <div className={`w-20 rounded-xl border p-2 transition-transform duration-500 group-hover:-translate-x-1 ${elevatedTileClass}`}>
              <div className={`font-mono text-[8.5px] font-semibold pb-1 mb-1 border-b ${isLight ? "border-black/10 text-slate-700" : "border-white/10 text-zinc-200"}`}>
                users
              </div>
              <div className="space-y-1">
                <div className="h-1 w-10 rounded-full bg-emerald-500/65" />
                <div className={`h-1 w-14 rounded-full ${isLight ? "bg-slate-200" : "bg-zinc-700"}`} />
              </div>
            </div>
            <svg className="w-8 h-6 shrink-0" viewBox="0 0 32 24" fill="none" aria-hidden="true">
              <path
                d="M2 12 C 12 12, 20 12, 30 12"
                stroke={accentStroke}
                strokeWidth="1.8"
                strokeDasharray="3 2"
              />
              <circle cx="2" cy="12" r="2.2" fill={accentStroke} />
              <circle cx="30" cy="12" r="2.2" fill={accentStroke} />
            </svg>
            <div className={`w-20 rounded-xl border p-2 transition-transform duration-500 group-hover:translate-x-1 ${elevatedTileClass}`}>
              <div className={`font-mono text-[8.5px] font-semibold pb-1 mb-1 border-b ${isLight ? "border-black/10 text-slate-700" : "border-white/10 text-zinc-200"}`}>
                records
              </div>
              <div className="space-y-1">
                <div className="h-1 w-12 rounded-full bg-amber-500/65" />
                <div className={`h-1 w-9 rounded-full ${isLight ? "bg-slate-200" : "bg-zinc-700"}`} />
              </div>
            </div>
          </div>
        )}

        {course.artType === "devops" && (
          <div className="relative flex items-center gap-2 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]">
            {["build", "verify", "edge"].map((stage, idx) => (
              <React.Fragment key={stage}>
                <div
                  className={`px-2.5 py-1.5 rounded-xl border font-mono text-[9.5px] font-medium flex items-center gap-1.5 transition-all duration-300 ${elevatedTileClass}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      idx === 0
                        ? "bg-amber-500"
                        : idx === 1
                          ? "bg-sky-500"
                          : "bg-emerald-500"
                    }`}
                  />
                  <span className={isLight ? "text-slate-700" : "text-zinc-200"}>{stage}</span>
                </div>
                {idx < 2 && (
                  <div
                    className={`w-3.5 h-[1.5px] rounded-full ${
                      isLight ? "bg-sky-400/50" : "bg-sky-400/40"
                    }`}
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* Custom Animated Action Symbols */
const ActionOrbitArrow: React.FC = () => (
  <span className="relative w-4 h-4 overflow-hidden inline-flex items-center justify-center shrink-0">
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="w-3.5 h-3.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/btn:translate-x-4 group-hover/btn:-translate-y-4"
      aria-hidden="true"
    >
      <path
        d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="w-3.5 h-3.5 absolute -translate-x-4 translate-y-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/btn:translate-x-0 group-hover/btn:translate-y-0"
      aria-hidden="true"
    >
      <path
        d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

const SyllabusDeckIcon: React.FC = () => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    className="w-4 h-4 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/sec:scale-110"
    aria-hidden="true"
  >
    <rect
      x="3.2"
      y="2.5"
      width="10.2"
      height="12.2"
      rx="2.2"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <path
      d="M6.2 6.2H10.6M6.2 9H10.6M6.2 11.8H9"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
    <path
      d="M13.6 5.2C14.5 5.4 15 6.1 15 7V14.2C15 15.1 14.3 15.8 13.4 15.8H6.5"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeOpacity="0.55"
    />
  </svg>
);

const PipelineOrbitIcon: React.FC = () => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    className="w-3.5 h-3.5 shrink-0"
    aria-hidden="true"
  >
    <circle cx="9" cy="9" r="6.2" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.3" strokeDasharray="2.5 2.5" />
    <circle cx="9" cy="9" r="2.2" fill="currentColor" fillOpacity="0.8" />
    <circle cx="14.5" cy="6.2" r="1.3" fill="currentColor" />
  </svg>
);

export const CatalogView: React.FC<CatalogViewProps> = ({
  user,
  searchQuery = "",
  onClearSearch,
  onSelectCourse,
  onViewCourseDetails,
}) => {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const [backendCourses, setBackendCourses] = useState<CourseCatalogItem[]>([]);
  const [pythonProgression, setPythonProgression] = useState<ProgressionTree | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | "in-progress" | "completed">("all");
  const [selectedCourseDetail, setSelectedCourseDetail] = useState<CourseDetail | null>(null);
  const [activeModalCourse, setActiveModalCourse] = useState<CuratedCourseMeta | null>(null);
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [sortBy, setSortBy] = useState<"relevant" | "modules" | "hours">("relevant");
  const [showSortDropdown, setShowSortDropdown] = useState(false);

  const filterDropdownRef = useRef<HTMLDivElement>(null);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showFilterDropdown && !showSortDropdown && !activeModalCourse) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        showFilterDropdown &&
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(target)
      ) {
        setShowFilterDropdown(false);
      }
      if (
        showSortDropdown &&
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(target)
      ) {
        setShowSortDropdown(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowFilterDropdown(false);
        setShowSortDropdown(false);
        setActiveModalCourse(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showFilterDropdown, showSortDropdown, activeModalCourse]);

  useEffect(() => {
    let mounted = true;
    setPythonProgression(null);
    Promise.all([
      api.listCourses().catch(() => ({ courses: [] })),
      api.getProgression("python-fundamentals").catch(() => null),
    ]).then(([courseRes, progRes]) => {
      if (!mounted) return;
      setBackendCourses(courseRes.courses || []);
      setPythonProgression(progRes?.progression || null);
    });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const handleViewDetails = async (course: CuratedCourseMeta) => {
    if (!course.isAvailable) return;
    setActiveModalCourse(course);
    try {
      const data = await api.getCourseBySlug(course.slug);
      setSelectedCourseDetail(data.course);
    } catch {
      setSelectedCourseDetail(null);
    }
  };

  const handleCloseModal = () => {
    setActiveModalCourse(null);
    setSelectedCourseDetail(null);
  };

  const catalogWithBackendData = useMemo(
    () =>
      CURATED_CATALOG.map((item) => {
        const match = backendCourses.find((b) => b.slug === item.slug);
        let updated: CuratedCourseMeta = {
          ...item,
          modulesCount: match?.moduleCount || item.modulesCount,
        };

        if (item.slug === "python-fundamentals" && pythonProgression) {
          const pct = Math.round(pythonProgression.summary.percentComplete);
          updated = {
            ...updated,
            status: pct >= 100 ? "completed" : "in-progress",
            progress: pct,
          };
        }
        return updated;
      }),
    [backendCourses, pythonProgression]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCourses = useMemo(
    () =>
      catalogWithBackendData
        .filter((item) => {
          if (activeFilter === "in-progress" && item.status !== "in-progress") return false;
          if (activeFilter === "completed" && item.status !== "completed") return false;
          if (levelFilter !== "all" && item.level !== levelFilter) return false;
          if (normalizedQuery) {
            const haystack = `${item.title} ${item.summary} ${item.discipline} ${item.level} ${item.keywords.join(" ")}`.toLowerCase();
            if (!haystack.includes(normalizedQuery)) return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (sortBy === "modules") return b.modulesCount - a.modulesCount;
          if (sortBy === "hours") return parseFloat(b.estimatedHours) - parseFloat(a.estimatedHours);
          return 0;
        }),
    [catalogWithBackendData, activeFilter, levelFilter, normalizedQuery, sortBy]
  );

  const inProgressCount = catalogWithBackendData.filter((c) => c.status === "in-progress").length;
  const completedCount = catalogWithBackendData.filter((c) => c.status === "completed").length;
  const hasActiveModifiers =
    activeFilter !== "all" || levelFilter !== "all" || sortBy !== "relevant" || Boolean(normalizedQuery);

  const handleResetFilters = () => {
    setActiveFilter("all");
    setLevelFilter("all");
    setSortBy("relevant");
    onClearSearch?.();
  };

  const statusTabs: Array<{
    key: "all" | "in-progress" | "completed";
    label: string;
    count: number;
  }> = [
    { key: "all", label: "All Tracks", count: CURATED_CATALOG.length },
    { key: "in-progress", label: "In Progress", count: inProgressCount },
    { key: "completed", label: "Completed", count: completedCount },
  ];

  const cardSurface = isLight
    ? "bg-[#FFFFFF] border-[#E5DFF2] text-slate-900 shadow-[0_14px_34px_-18px_rgba(38,20,78,0.22),0_1px_2px_rgba(15,23,42,0.04)]"
    : "bg-[#121216] border-white/[0.08] text-[#FEF5E5] shadow-[0_22px_50px_-24px_rgba(0,0,0,0.9)]";

  const dropdownTriggerClass = isLight
    ? "bg-[#FFFFFF]/90 hover:bg-[#FFFFFF] border-black/[0.09] hover:border-black/[0.16] text-slate-800 shadow-[0_4px_14px_-8px_rgba(15,23,42,0.12)]"
    : "bg-[#111114]/90 hover:bg-[#17171C] border-white/[0.08] hover:border-white/[0.16] text-zinc-200 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.7)]";

  const dropdownPanelClass = isLight
    ? "bg-[#FFFFFF]/95 border-black/[0.08] text-slate-800 shadow-[0_18px_42px_-12px_rgba(15,23,42,0.18)]"
    : "bg-[#111114]/95 border-white/[0.1] text-zinc-200 shadow-[0_24px_56px_-14px_rgba(0,0,0,0.9)]";

  return (
    <div className="space-y-6 pb-8" data-purpose="course-explorer-page">
      {/* Segmented Status Dock & Smooth Interactive Filter Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pt-1"
        data-purpose="filter-toolbar"
      >
        {/* Unified Segmented Dock */}
        <div
          className={`inline-flex items-center p-1 rounded-2xl border backdrop-blur-md transition-colors duration-300 ${
            isLight
              ? "bg-[#FFFFFF]/85 border-black/[0.08] shadow-[0_6px_20px_-10px_rgba(15,23,42,0.12)]"
              : "bg-[#111114]/90 border-white/[0.08] shadow-[0_10px_28px_-14px_rgba(0,0,0,0.75)]"
          }`}
          role="tablist"
          aria-label="Course status filter"
        >
          {statusTabs.map((tab) => {
            const isActive = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab.key)}
                className={`relative px-3.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors duration-200 cursor-pointer ${
                  isActive
                    ? isLight
                      ? "text-white"
                      : "text-[#0B0B0E]"
                    : isLight
                      ? "text-slate-600 hover:text-slate-950"
                      : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="catalog-status-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-xl ${
                      isLight
                        ? "bg-[#14111D] shadow-sm"
                        : "bg-white shadow-sm"
                    }`}
                  />
                )}
                <span className="relative z-10 font-semibold">{tab.label}</span>
                <span
                  className={`relative z-10 font-mono text-[10.5px] tabular-nums px-1.5 py-[1px] rounded-md transition-colors ${
                    isActive
                      ? isLight
                        ? "bg-[#FFFFFF]/15 text-white"
                        : "bg-black/10 text-[#0B0B0E]"
                      : isLight
                        ? "bg-black/[0.05] text-slate-600"
                        : "bg-[#FFFFFF]/[0.07] text-zinc-400"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: Level Filter & Sort Dropdowns */}
        <div className="flex items-center gap-2.5 relative">
          {/* Level Filter Dropdown */}
          <div className="relative" ref={filterDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setShowFilterDropdown((v) => !v);
                setShowSortDropdown(false);
              }}
              aria-expanded={showFilterDropdown}
              className={`h-9 flex items-center gap-2 px-3.5 rounded-xl border backdrop-blur-md text-xs font-medium transition-all duration-200 cursor-pointer ${dropdownTriggerClass}`}
            >
              <SlidersHorizontal
                className={`w-3.5 h-3.5 ${
                  levelFilter !== "all"
                    ? isLight
                      ? "text-[#5B4DF0]"
                      : "text-[#E6CAA4]"
                    : isLight
                      ? "text-slate-500"
                      : "text-zinc-400"
                }`}
              />
              <span>{levelFilter === "all" ? "Difficulty" : levelFilter}</span>
              {levelFilter !== "all" && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isLight ? "bg-[#5B4DF0]" : "bg-[#E6CAA4]"
                  }`}
                />
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                  showFilterDropdown ? "rotate-180" : ""
                }`}
              />
            </button>

            <AnimatePresence>
              {showFilterDropdown && (
                <motion.div
                  key="catalog-level-dropdown"
                  initial={{ opacity: 0, scale: 0.92, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{
                    opacity: 0,
                    scale: 0.94,
                    y: -4,
                    transition: { duration: 0.14, ease: [0.16, 1, 0.3, 1] },
                  }}
                  transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.7 }}
                  style={{ transformOrigin: "top right" }}
                  className={`absolute right-0 mt-2 w-44 rounded-2xl border p-1.5 z-30 backdrop-blur-xl text-xs ${dropdownPanelClass}`}
                >
                  {LEVEL_OPTIONS.map((opt) => {
                    const selected = levelFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setLevelFilter(opt.value);
                          setShowFilterDropdown(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                          selected
                            ? isLight
                              ? "bg-purple-50 text-[#5B4DF0] font-semibold"
                              : "bg-[#FFFFFF]/[0.08] text-white font-semibold"
                            : isLight
                              ? "text-slate-700 hover:bg-slate-100/70"
                              : "text-zinc-300 hover:bg-[#FFFFFF]/[0.05]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Sort Dropdown */}
          <div className="relative" ref={sortDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setShowSortDropdown((v) => !v);
                setShowFilterDropdown(false);
              }}
              aria-expanded={showSortDropdown}
              className={`h-9 flex items-center gap-2 px-3.5 rounded-xl border backdrop-blur-md text-xs font-medium transition-all duration-200 cursor-pointer ${dropdownTriggerClass}`}
            >
              <ArrowUpDown
                className={`w-3.5 h-3.5 ${
                  sortBy !== "relevant"
                    ? isLight
                      ? "text-[#5B4DF0]"
                      : "text-[#E6CAA4]"
                    : isLight
                      ? "text-slate-500"
                      : "text-zinc-400"
                }`}
              />
              <span>
                {SORT_OPTIONS.find((s) => s.value === sortBy)?.label || "Most Relevant"}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                  showSortDropdown ? "rotate-180" : ""
                }`}
              />
            </button>

            <AnimatePresence>
              {showSortDropdown && (
                <motion.div
                  key="catalog-sort-dropdown"
                  initial={{ opacity: 0, scale: 0.92, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{
                    opacity: 0,
                    scale: 0.94,
                    y: -4,
                    transition: { duration: 0.14, ease: [0.16, 1, 0.3, 1] },
                  }}
                  transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.7 }}
                  style={{ transformOrigin: "top right" }}
                  className={`absolute right-0 mt-2 w-44 rounded-2xl border p-1.5 z-30 backdrop-blur-xl text-xs ${dropdownPanelClass}`}
                >
                  {SORT_OPTIONS.map((opt) => {
                    const selected = sortBy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setSortBy(opt.value);
                          setShowSortDropdown(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                          selected
                            ? isLight
                              ? "bg-purple-50 text-[#5B4DF0] font-semibold"
                              : "bg-[#FFFFFF]/[0.08] text-white font-semibold"
                            : isLight
                              ? "text-slate-700 hover:bg-slate-100/70"
                              : "text-zinc-300 hover:bg-[#FFFFFF]/[0.05]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Course Listings Grid or Intentional Empty State */}
      {filteredCourses.length === 0 ? (
        <div
          className={`rounded-2xl border p-10 text-center flex flex-col items-center justify-center gap-3 ${cardSurface}`}
        >
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${
              isLight
                ? "bg-purple-50 border-purple-200 text-[#5B4DF0]"
                : "bg-[#191922] border-white/[0.08] text-[#E6CAA4]"
            }`}
          >
            <SearchX className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="font-['Newsreader',Georgia,serif] text-xl font-normal">
              No matching tracks found
            </h3>
            <p className={`text-xs ${isLight ? "text-slate-500" : "text-zinc-400"}`}>
              {normalizedQuery
                ? `No curriculum tracks match "${searchQuery}". Try another keyword or reset your filters.`
                : "Try switching back to All Tracks or clearing the active difficulty filter."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className={`mt-1 h-9 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              isLight
                ? "bg-[#14111D] hover:bg-[#231E33] text-white"
                : "bg-[#F8F6F2] hover:bg-white text-[#0B0B0E]"
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <section
          aria-label="Course Listings"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
        >
          {filteredCourses.map((course) => {
            const titleAccent = isLight ? "text-[#4C1D95]" : "text-[#E6CAA4]";
            return (
              <motion.div
                key={course.id}
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                className="group h-full"
              >
                <SpotlightCard
                  theme={theme}
                  spotlightColor={isLight ? "#7c3aed" : "#E6CAA4"}
                  intensity={isLight ? 0.045 : 0.035}
                  borderGlow={0.35}
                  data-purpose="course-card"
                  data-course-slug={course.slug}
                  className={`h-full rounded-[20px] border p-2.5 flex flex-col justify-between transition-colors duration-300 ${cardSurface} ${
                    !course.isAvailable ? "opacity-95" : ""
                  }`}
                >
                  <div>
                    <CourseCoverStage course={course} isLight={isLight} />

                    {/* Editorial Body */}
                    <div className="px-2.5 pt-4 pb-2">
                      <h3 className="font-['Newsreader',Georgia,serif] text-[21px] font-normal tracking-[-0.015em] leading-[1.2]">
                        {course.titleLead}{" "}
                        <span
                          className={`italic font-['Cormorant_Garamond',Georgia,serif] font-semibold ${titleAccent}`}
                        >
                          {course.titleItalic}
                        </span>
                      </h3>

                      <p
                        className={`font-['Inter',sans-serif] text-[12px] leading-[1.58] mt-1.5 line-clamp-2 ${
                          isLight ? "text-slate-600" : "text-zinc-400"
                        }`}
                      >
                        {course.summary}
                      </p>

                      {/* Progress Rail (for active track) */}
                      {course.status === "in-progress" && typeof course.progress === "number" && (
                        <div className="mt-3.5">
                          <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                            <span className={isLight ? "text-slate-500" : "text-zinc-400"}>
                              Progress
                            </span>
                            <span className="tabular-nums font-semibold">
                              {course.progress}%
                            </span>
                          </div>
                          <div
                            className={`w-full h-1.5 rounded-full overflow-hidden ${
                              isLight ? "bg-slate-200/80" : "bg-[#22222A]"
                            }`}
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isLight ? "bg-emerald-600" : "bg-emerald-400"
                              }`}
                              style={{ width: `${course.progress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Compact Telemetry Row */}
                      <div
                        className={`flex items-center gap-3.5 mt-3.5 pt-3 border-t text-[11px] font-medium tabular-nums ${
                          isLight
                            ? "border-black/[0.06] text-slate-600"
                            : "border-white/[0.06] text-zinc-400"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <BarChart3 className="w-3.5 h-3.5 opacity-75" />
                          <span>{course.level}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 opacity-75" />
                          <span>{course.modulesCount} modules</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 opacity-75" />
                          <span>{course.estimatedHours}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tactile Modern Action Footer */}
                  <div className="px-2.5 pb-2 pt-2 flex items-center gap-2">
                    {!course.isAvailable ? (
                      <div
                        className={`w-full h-10 px-3.5 rounded-xl border flex items-center justify-between text-[11.5px] font-medium ${
                          isLight
                            ? "bg-[#F7F5FB] text-slate-600 border-[#E6E0F3]"
                            : "bg-[#17171D] text-zinc-400 border-white/[0.07]"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span className={isLight ? "text-[#5B4DF0]" : "text-[#E6CAA4]"}>
                            <PipelineOrbitIcon />
                          </span>
                          <span>In Pipeline</span>
                        </span>
                        <span
                          className={`font-mono text-[9.5px] uppercase tracking-[0.1em] px-2 py-0.5 rounded-md border ${
                            isLight
                              ? "bg-[#FFFFFF] text-slate-500 border-black/[0.07]"
                              : "bg-[#111116] text-zinc-500 border-white/[0.08]"
                          }`}
                        >
                          Soon
                        </span>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onSelectCourse(course.slug)}
                          className={`group/btn flex-1 h-10 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-between gap-2 transition-all duration-200 active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                            isLight
                              ? "bg-[#14111D] hover:bg-[#221C35] text-white shadow-[0_10px_22px_-10px_rgba(20,17,29,0.55)]"
                              : "bg-[#F8F6F2] hover:bg-[#FFFFFF] text-[#0B0B0E] shadow-[0_10px_24px_-10px_rgba(255,255,255,0.25)]"
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center transition-transform duration-300 group-hover/btn:scale-105 ${
                                isLight
                                  ? "bg-white/15 text-[#E6CAA4]"
                                  : "bg-[#0B0B0E]/10 text-[#0B0B0E]"
                              }`}
                            >
                              <svg viewBox="0 0 12 12" fill="currentColor" className="w-2.5 h-2.5" aria-hidden="true">
                                <path d="M3 2.2C3 1.75 3.48 1.47 3.87 1.7L9.85 5.3C10.22 5.52 10.22 6.08 9.85 6.3L3.87 9.9C3.48 10.13 3 9.85 3 9.4V2.2Z" />
                              </svg>
                            </span>
                            <span>
                              {course.status === "in-progress" ? "Continue Track" : "Start Track"}
                            </span>
                          </span>
                          <ActionOrbitArrow />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (onViewCourseDetails) {
                              onViewCourseDetails(course.slug);
                            } else {
                              handleViewDetails(course);
                            }
                          }}
                          className={`group/sec h-10 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                            isLight
                              ? "bg-[#F4F1FA] hover:bg-[#EAE3F7] text-[#3B2673] border-[#DDD4EE]"
                              : "bg-[#191921] hover:bg-[#22222C] text-zinc-200 border-white/[0.1]"
                          }`}
                        >
                          <SyllabusDeckIcon />
                          <span>Syllabus</span>
                        </button>
                      </>
                    )}
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </section>
      )}

      {/* Minimal Catalog Summary Footer */}
      <footer
        className={`pt-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
          isLight ? "text-slate-700" : "text-zinc-400"
        }`}
        data-purpose="catalog-footer"
      >
        <div className="font-['Inter',sans-serif]">
          Showing <span className="font-semibold tabular-nums">{filteredCourses.length}</span> of{" "}
          <span className="tabular-nums">{CURATED_CATALOG.length}</span> curated tracks
        </div>

        {hasActiveModifiers && (
          <button
            type="button"
            onClick={handleResetFilters}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isLight
                ? "text-[#5B4DF0] hover:bg-purple-50"
                : "text-[#E6CAA4] hover:bg-[#191922]"
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset filters</span>
          </button>
        )}
      </footer>

      {/* COURSE DETAILS / SYLLABUS MODAL */}
      <AnimatePresence>
        {activeModalCourse && (
          <motion.div
            key="catalog-syllabus-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseModal();
            }}
          >
            <motion.div
              key="catalog-syllabus-modal"
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className={`rounded-2xl max-w-2xl w-full p-6 shadow-2xl border max-h-[85vh] overflow-y-auto space-y-5 ${
                isLight
                  ? "bg-[#FDFCFB] border-black/[0.08] text-slate-900"
                  : "bg-[#111114] border-white/[0.1] text-[#FEF5E5]"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div
                    className={`inline-flex items-center gap-1.5 border font-mono text-[10px] px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-2 ${
                      isLight
                        ? "bg-purple-50 text-[#5B4DF0] border-purple-200"
                        : "bg-[#E6CAA4]/10 text-[#E6CAA4] border-[#E6CAA4]/25"
                    }`}
                  >
                    <span>{activeModalCourse.level}</span>
                    <span>·</span>
                    <span>{activeModalCourse.estimatedHours}</span>
                  </div>
                  <h3 className="font-['Newsreader',Georgia,serif] text-2xl font-normal">
                    {activeModalCourse.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Close syllabus"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isLight
                      ? "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      : "text-zinc-400 hover:bg-[#1A1A22] hover:text-white"
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className={`text-xs leading-relaxed ${isLight ? "text-slate-600" : "text-zinc-400"}`}>
                {activeModalCourse.summary}
              </p>

              <div
                className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  isLight
                    ? "bg-purple-50/60 border-purple-100 text-slate-800"
                    : "bg-[#18181F] border-white/[0.07] text-zinc-200"
                }`}
              >
                <h4 className="font-semibold">Defensible Certification Pipeline</h4>
                <p className={`text-[11px] leading-relaxed ${isLight ? "text-slate-600" : "text-zinc-400"}`}>
                  Complete all syllabus chapters, verify hands-on execution in interactive sandboxes, and defend your codebase in an oral AI Viva to earn your verified credential.
                </p>
              </div>

              {selectedCourseDetail?.modules ? (
                <div className="space-y-3 pt-1">
                  <h4
                    className={`font-mono text-[10.5px] tracking-[0.14em] uppercase ${
                      isLight ? "text-slate-600" : "text-zinc-400"
                    }`}
                  >
                    Curriculum Modules ({selectedCourseDetail.modules.length})
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {selectedCourseDetail.modules.map((mod: Module, idx: number) => (
                      <div
                        key={mod.id || idx}
                        className={`p-3 rounded-xl border ${
                          isLight
                            ? "bg-slate-50 border-slate-200/80"
                            : "bg-[#18181F] border-white/[0.06]"
                        }`}
                      >
                        <div className="font-semibold text-xs flex items-center justify-between">
                          <span>{mod.title}</span>
                          <span
                            className={`text-[10px] font-normal ${
                              isLight ? "text-slate-500" : "text-zinc-400"
                            }`}
                          >
                            {mod.chapters?.length || 0} Chapters
                          </span>
                        </div>
                        {mod.chapters && mod.chapters.length > 0 && (
                          <div
                            className={`mt-2 space-y-1 pl-2.5 border-l ${
                              isLight ? "border-purple-200" : "border-white/10"
                            }`}
                          >
                            {mod.chapters.map((ch: Chapter) => (
                              <div
                                key={ch.id}
                                className={`text-[11px] flex items-center justify-between ${
                                  isLight ? "text-slate-700" : "text-zinc-300"
                                }`}
                              >
                                <span>
                                  Chapter {ch.sequenceOrder}: {ch.title}
                                </span>
                                <span
                                  className={`text-[9.5px] ${
                                    isLight ? "text-[#5B4DF0] font-medium" : "text-[#E6CAA4]"
                                  }`}
                                >
                                  Oral Viva Covered
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  className={`p-4 rounded-xl text-center text-xs border ${
                    isLight
                      ? "bg-slate-50 text-slate-500 border-slate-200"
                      : "bg-[#18181F] text-zinc-400 border-white/[0.06]"
                  }`}
                >
                  Curriculum syllabus loading or seeded track overview.
                </div>
              )}

              <div
                className={`flex items-center justify-end gap-3 pt-3 border-t ${
                  isLight ? "border-black/[0.08]" : "border-white/[0.08]"
                }`}
              >
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className={`h-9 px-4 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    isLight
                      ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      : "text-zinc-400 hover:bg-[#1A1A22] hover:text-white"
                  }`}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCloseModal();
                    onSelectCourse(activeModalCourse.slug);
                  }}
                  className={`h-9 px-4 rounded-xl font-semibold text-xs transition-colors cursor-pointer ${
                    isLight
                      ? "bg-[#14111D] hover:bg-[#221C35] text-white"
                      : "bg-[#F8F6F2] hover:bg-white text-[#0B0B0E]"
                  }`}
                >
                  Start / Continue Course
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
