import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";

export interface CourseCardData {
  slug: string;
  indexNumber: string;
  image: string;
  fallbackImage: string;
  badgeTrack: string;
  level: string;
  title: string;
  description: string;
  modules: string;
  duration: string;
  highlight: string;
}

const CourseCardMedia: React.FC<{
  webpSrc: string;
  fallbackSrc: string;
  title: string;
  badgeTrack: string;
}> = ({ webpSrc, fallbackSrc, title, badgeTrack }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  return (
    <div className="absolute inset-x-0 top-0 h-[62%] w-full overflow-hidden bg-[#12101B]">
      {/* Subtle skeleton shimmer while image loads */}
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 bg-gradient-to-r from-[#12101B] via-[#1E1A2C] to-[#12101B] animate-pulse" />
      )}

      {!hasError ? (
        <picture>
          <source srcSet={webpSrc} type="image/webp" />
          <img
            src={fallbackSrc}
            alt={title}
            draggable={false}
            loading="lazy"
            decoding="async"
            onLoad={() => setIsLoaded(true)}
            onError={() => setHasError(true)}
            className={`w-full h-full object-cover scale-[1.05] select-none pointer-events-none transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.11] group-hover:brightness-110 ${
              isLoaded ? "opacity-90 group-hover:opacity-100" : "opacity-0"
            }`}
          />
        </picture>
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-[#1C162E] via-[#241B3B] to-[#0E0E12] p-5 flex flex-col justify-end">
          <span className="font-mono text-[10px] tracking-widest uppercase text-[#E6CAA4]/70">
            {badgeTrack}
          </span>
        </div>
      )}

      {/* Multi-stop cinematic vignette dissolving top edge glare and melting seamlessly into the obsidian base */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(180deg, rgba(14,14,18,0.88) 0%, rgba(14,14,18,0.36) 22%, rgba(14,14,18,0.06) 44%, rgba(14,14,18,0.68) 74%, #0E0E12 98%)",
        }}
        aria-hidden="true"
      />
    </div>
  );
};

const COURSES_DATA: CourseCardData[] = [
  {
    slug: "web-development-foundations",
    indexNumber: "01",
    image: "/courses/web-dev-master-photo.webp",
    fallbackImage: "/courses/web-dev-master-photo.jpg",
    badgeTrack: "Foundation",
    level: "Beginner",
    title: "Web Development Foundations",
    description:
      "Build modern interfaces, responsive layouts, and full-stack web architecture through real projects.",
    modules: "12 Modules",
    duration: "48 hrs",
    highlight: "Practical Projects",
  },
  {
    slug: "python-fundamentals",
    indexNumber: "02",
    image: "/courses/python-fundamentals.webp",
    fallbackImage: "/courses/python-fundamentals.jpg",
    badgeTrack: "Foundation",
    level: "Beginner",
    title: "Python Fundamentals",
    description:
      "Master Python from first principles with live sandbox execution and algorithmic problem solving.",
    modules: "8 Modules",
    duration: "36 hrs",
    highlight: "Hands-on Sandbox",
  },
  {
    slug: "data-structures-problem-solving",
    indexNumber: "03",
    image: "/courses/data-structures-problem-solving.webp",
    fallbackImage: "/courses/data-structures-problem-solving.jpg",
    badgeTrack: "Core",
    level: "Intermediate",
    title: "Data Structures & Problem Solving",
    description:
      "Develop defensible CS intuition through visual tracing, complexity proofs, and edge-case defense.",
    modules: "14 Modules",
    duration: "52 hrs",
    highlight: "Algorithmic Defense",
  },
  {
    slug: "genai-llm-application-engineering",
    indexNumber: "04",
    image: "/courses/genai-llm-application-engineering.webp",
    fallbackImage: "/courses/genai-llm-application-engineering.jpg",
    badgeTrack: "Specialized",
    level: "Intermediate",
    title: "GenAI & LLM Engineering",
    description:
      "Architect autonomous agents, evaluation harnesses, and production-ready retrieval pipelines.",
    modules: "10 Modules",
    duration: "40 hrs",
    highlight: "Production AI Labs",
  },
  {
    slug: "sql-relational-database-design",
    indexNumber: "05",
    image: "/courses/sql-relational-database-design.webp",
    fallbackImage: "/courses/sql-relational-database-design.jpg",
    badgeTrack: "Core",
    level: "Beginner",
    title: "SQL & Relational Databases",
    description:
      "Design normalized schemas, tune complex queries, and verify transactional integrity under load.",
    modules: "8 Modules",
    duration: "32 hrs",
    highlight: "Schema Architecture",
  },
];

// Duplicate items twice for seamless infinite marquee loop
const SCROLLING_COURSES = [...COURSES_DATA, ...COURSES_DATA];

interface DraggableCurriculumCarouselProps {
  onExploreCourses: () => void;
  onSelectCourse?: (slug: string) => void;
}

export const DraggableCurriculumCarousel: React.FC<DraggableCurriculumCarouselProps> = ({
  onExploreCourses,
  onSelectCourse,
}) => {
  const handleNavigateToCourse = (slug: string) => {
    if (onSelectCourse) {
      onSelectCourse(slug);
    } else {
      onExploreCourses();
    }
  };

  return (
    <section
      id="courses"
      className="relative pt-12 sm:pt-16 pb-6 sm:pb-8 px-0 bg-transparent overflow-hidden"
    >
      <style>{`
        @keyframes autoCourseScroll {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
        .animate-course-scroll {
          display: flex;
          width: max-content;
          animation: autoCourseScroll 40s linear infinite;
          will-change: transform;
        }
        .animate-course-scroll:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-course-scroll {
            animation: none;
            width: 100%;
            flex-wrap: wrap;
            justify-content: center;
            gap: 1rem;
          }
        }
      `}</style>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
        {/* Editorial Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-11">
          <div className="font-['JetBrains_Mono',monospace] text-[10.5px] uppercase tracking-[0.24em] text-[#E6CAA4]/85 mb-2.5">
            Curated Tracks • 05 Courses
          </div>
          <h2 className="font-['Newsreader',Georgia,serif] text-3xl sm:text-5xl text-[#FEF5E5] font-normal leading-tight tracking-tight">
            Courses built for{" "}
            <span className="italic font-['Cormorant_Garamond',Georgia,serif] text-[#E6CAA4]">
              real understanding.
            </span>
          </h2>
          <p className="mt-2.5 font-['Inter',sans-serif] text-sm sm:text-[15px] text-zinc-400 font-normal max-w-xl mx-auto leading-relaxed">
            Explore curated courses, learn with AI, and demonstrate what you know.
          </p>
        </div>
      </div>

      {/* Infinite Horizontal Marquee Stage with Soft Edge Fade and generous vertical room for natural shadow falloff */}
      <div
        className="relative w-full overflow-hidden pt-5 pb-14"
        style={{
          maskImage:
            "linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%)",
        }}
      >
        <div className="animate-course-scroll py-2">
          {SCROLLING_COURSES.map((course, idx) => (
            <article
              key={`${course.slug}-${idx}`}
              onClick={() => handleNavigateToCourse(course.slug)}
              className="group relative w-[280px] sm:w-[306px] md:w-[322px] h-[396px] sm:h-[412px] shrink-0 mx-2.5 sm:mx-3.5 rounded-[22px] bg-[#0E0E12] border border-white/[0.08] hover:border-[#E6CAA4]/30 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] hover:shadow-[0_18px_40px_-14px_rgba(0,0,0,0.65)] hover:-translate-y-1.5 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden flex flex-col justify-between cursor-pointer"
            >
              {/* Upper Cinematic Full-Bleed Artwork Layer */}
              <CourseCardMedia
                webpSrc={course.image}
                fallbackSrc={course.fallbackImage}
                title={course.title}
                badgeTrack={course.badgeTrack}
              />

              {/* Subtle Hover Tint Inside Card */}
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-[radial-gradient(circle_at_50%_20%,rgba(230,202,164,0.07)_0%,transparent_60%)]"
                aria-hidden="true"
              />

              {/* Floating Top Metadata HUD */}
              <div className="relative z-10 p-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/[0.12] font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6CAA4]">
                  <span>{course.indexNumber}</span>
                  <span className="text-white/25">•</span>
                  <span>{course.badgeTrack}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/[0.1] font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium text-zinc-200">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      course.level === "Beginner" ? "bg-emerald-400" : "bg-[#E6CAA4]"
                    }`}
                  />
                  <span>{course.level}</span>
                </span>
              </div>

              {/* Lower Obsidian Editorial Content Layer */}
              <div className="relative z-10 px-5 pb-5 pt-2 flex flex-col gap-3.5 mt-auto">
                <div>
                  <h3 className="font-['Newsreader',Georgia,serif] text-[22px] sm:text-[24px] text-[#FEF5E5] group-hover:text-white font-normal leading-[1.16] tracking-tight transition-colors duration-300 mb-2">
                    {course.title}
                  </h3>
                  <p className="font-['Inter',sans-serif] text-[12.5px] text-zinc-400 group-hover:text-zinc-300 font-normal leading-[1.58] transition-colors duration-300">
                    {course.description}
                  </p>
                </div>

                {/* Hairline Divider & Footer Telemetry + Interactive Action */}
                <div className="pt-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-['Inter',sans-serif] text-[11px] text-zinc-400 flex items-center gap-1.5">
                      <span>{course.modules}</span>
                      <span className="text-zinc-600">•</span>
                      <span>{course.duration}</span>
                    </div>
                    <div className="font-mono text-[10.5px] text-[#E6CAA4]/90 font-medium tracking-wide mt-0.5 truncate">
                      {course.highlight}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNavigateToCourse(course.slug);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] group-hover:bg-[#EAE6DF] border border-white/[0.12] group-hover:border-transparent text-[#FEF5E5] group-hover:text-[#0B0B0E] font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-[11.5px] tracking-wide transition-all duration-300 active:scale-95 shrink-0 cursor-pointer"
                  >
                    <span>Explore</span>
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
