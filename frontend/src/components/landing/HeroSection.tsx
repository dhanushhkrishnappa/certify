import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { prefersReducedMotion } from "../../motion/motionVocabulary.js";
import { StorySlideGap } from "./story/StorySlideGap.js";
import { StorySlideSocraticMethod } from "./story/StorySlideSocraticMethod.js";

interface HeroSectionProps {
  onExploreCourses: () => void;
}

interface SlideMeta {
  id: number;
  number: string;
  eyebrow: string;
  title: string;
  headline: string;
  supporting: string;
  type: "video" | "graphic";
  videoSrc?: string;
  poster?: string;
}

const SLIDES: SlideMeta[] = [
  {
    id: 0,
    number: "01",
    eyebrow: "THE PROBLEM",
    title: "THE PROBLEM",
    headline: "You watched the lesson. Can you solve it yourself?",
    supporting:
      "A lesson can make a concept feel familiar. Applying it on your own reveals what you truly understand.",
    type: "video",
    videoSrc: "/videos/certify-passive-learning.mp4",
    poster: "/videos/poster-passive-learning.webp",
  },
  {
    id: 1,
    number: "02",
    eyebrow: "THE GAP",
    title: "THE GAP",
    headline: "Completion isn't the same as understanding.",
    supporting: "Watching introduces an idea. Practice reveals whether you can use it.",
    type: "graphic",
  },
  {
    id: 2,
    number: "03",
    eyebrow: "THE SHIFT",
    title: "THE SHIFT",
    headline: "Understanding begins when you try.",
    supporting: "Move from watching to working through an idea yourself.",
    type: "video",
    videoSrc: "/videos/certify-practical-learning.mp4",
    poster: "/videos/poster-practical-learning.webp",
  },
  {
    id: 3,
    number: "04",
    eyebrow: "THE SOLUTION",
    title: "THE SOLUTION",
    headline: "Learning should respond to you.",
    supporting:
      "An AI tutor asks questions, explores your reasoning, and helps you work through what you don't yet understand.",
    type: "graphic",
  },
];

export const HeroSection: React.FC<HeroSectionProps> = () => {
  const sectionRef = useRef<HTMLElement>(null);

  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isInView, setIsInView] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  const video1Ref = useRef<HTMLVideoElement>(null);
  const video2Ref = useRef<HTMLVideoElement>(null);

  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const startXRef = useRef(0);
  const currentDragOffsetRef = useRef(0);

  const isReduced = prefersReducedMotion();

  // Track viewport visibility for video playback & non-blocking keyboard focus
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsInView(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsInView(entry.isIntersecting);
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Synchronize video playback strictly with visibility + active slide index
  useEffect(() => {
    if (isInView && activeSlide === 0) {
      video1Ref.current?.play().catch(() => {});
    } else if (video1Ref.current && !video1Ref.current.paused) {
      video1Ref.current.pause();
    }

    if (isInView && activeSlide === 2) {
      video2Ref.current?.play().catch(() => {});
    } else if (video2Ref.current && !video2Ref.current.paused) {
      video2Ref.current.pause();
    }
  }, [activeSlide, isInView]);

  const goToSlide = useCallback((index: number) => {
    const target = ((index % SLIDES.length) + SLIDES.length) % SLIDES.length;
    setActiveSlide(target);
  }, []);

  // Gentle auto-advance only when visible & idle; pauses immediately on hover/drag
  useEffect(() => {
    if (isReduced || !isInView || isInteracting || isDragging) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isReduced, isInView, isInteracting, isDragging]);

  // Keyboard navigation only while section is visible in viewport
  useEffect(() => {
    if (!isInView) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        goToSlide(activeSlide + 1);
      } else if (e.key === "ArrowLeft") {
        goToSlide(activeSlide - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeSlide, goToSlide, isInView]);

  // Fluid 1:1 pointer drag handlers without scroll-jacking
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    isDraggingRef.current = true;
    didDragRef.current = false;
    setIsDragging(true);
    setIsInteracting(true);
    startXRef.current = e.clientX;
    currentDragOffsetRef.current = 0;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - startXRef.current;
    if (Math.abs(deltaX) > 6) {
      didDragRef.current = true;
    }
    currentDragOffsetRef.current = deltaX;
    setDragOffset(deltaX);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release pointer errors
    }

    const deltaX = currentDragOffsetRef.current;
    setDragOffset(0);

    if (deltaX < -42) {
      goToSlide(activeSlide + 1);
    } else if (deltaX > 42) {
      goToSlide(activeSlide - 1);
    }

    // Clear didDrag flag cleanly on next frame so click suppression applies only to drag-release
    requestAnimationFrame(() => {
      didDragRef.current = false;
    });
  };

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      onMouseEnter={() => setIsInteracting(true)}
      onMouseLeave={() => setIsInteracting(false)}
      className="relative w-full py-16 sm:py-24 bg-transparent select-none overflow-hidden"
      style={{ isolation: "isolate" }}
    >
      {/* Subtle Ambient Top Glow */}
      <div
        className="absolute -top-24 left-1/2 -translate-x-1/2 w-[720px] h-[320px] pointer-events-none z-0 rounded-full blur-[120px] opacity-20"
        style={{
          background:
            "radial-gradient(circle, rgba(230, 202, 164, 0.16) 0%, rgba(206, 164, 242, 0.12) 45%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      {/* Smooth Viewport Entrance Wrapper (Unpinned for seamless scroll entry/exit) */}
      <motion.div
        initial={isReduced ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8"
      >
        {/* Top Right Interaction Cue */}
        <div className="w-full max-w-6xl flex justify-end mb-4 sm:mb-6 pointer-events-none">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-[#CFC2B4]/60">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E6CAA4]" />
            <span>DRAG OR CLICK</span>
          </div>
        </div>

        {/* 3D Perspective Gallery Stage */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full flex items-center justify-center cursor-grab active:cursor-grabbing touch-pan-y shrink-0"
          style={{
            perspective: "1300px",
            perspectiveOrigin: "50% 50%",
            transformStyle: "preserve-3d",
          }}
        >
          {/* Card Deck Container (~1.69 : 1 aspect ratio) */}
          <div className="relative w-[92vw] sm:w-[540px] md:w-[600px] lg:w-[650px] h-[275px] sm:h-[325px] md:h-[360px] lg:h-[385px] flex items-center justify-center">
            {SLIDES.map((slide, index) => {
              const diff = index - activeSlide - dragOffset / 340;
              const absDiff = Math.abs(diff);
              const sign = Math.sign(diff);

              let translateX = 0;
              if (isReduced) {
                translateX = diff * 105;
              } else if (absDiff <= 1) {
                translateX = sign * absDiff * 275;
              } else if (absDiff <= 2) {
                translateX = sign * (275 + (absDiff - 1) * 195);
              } else {
                translateX = sign * (470 + (absDiff - 2) * 175);
              }

              const translateZ = isReduced ? 0 : -absDiff * 130;
              const rotateY = isReduced ? 0 : -sign * Math.min(absDiff * 30, 36);
              const scale = isReduced
                ? absDiff < 0.5 ? 1 : 0.86
                : Math.max(0.68, 1 - absDiff * 0.11);
              const opacity = Math.max(0, 1 - Math.max(0, absDiff - 0.8) * 0.34);
              const shadeOpacity = isReduced ? 0 : Math.min(0.52, absDiff * 0.24);
              const zIndex = Math.round(1000 - absDiff * 50);

              const isCurrent = activeSlide === index;

              return (
                <div
                  key={slide.id}
                  onClick={() => {
                    if (!didDragRef.current && !isCurrent) {
                      goToSlide(index);
                    }
                  }}
                  className={`absolute inset-0 rounded-xl overflow-hidden border transition-colors duration-300 ${
                    isCurrent
                      ? "border-white/20 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.9)]"
                      : "border-white/[0.08] shadow-[0_14px_34px_rgba(0,0,0,0.65)] cursor-pointer"
                  }`}
                  style={{
                    transform: isReduced
                      ? `translate3d(${translateX}%, 0, 0) scale(${scale})`
                      : `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    opacity,
                    zIndex,
                    transformStyle: "preserve-3d",
                    willChange: "transform, opacity",
                    transition: isDragging
                      ? "none"
                      : "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease",
                  }}
                >
                  {slide.type === "video" ? (
                    <div className="relative w-full h-full bg-[#0D0D10] overflow-hidden select-none">
                      {slide.poster && (
                        <img
                          src={slide.poster}
                          alt={slide.headline}
                          loading="eager"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
                        />
                      )}
                      <video
                        ref={slide.id === 0 ? video1Ref : video2Ref}
                        src={slide.videoSrc}
                        poster={slide.poster}
                        muted
                        playsInline
                        loop
                        preload="auto"
                        className="relative z-10 w-full h-full object-cover"
                      />
                    </div>
                  ) : slide.id === 1 ? (
                    <StorySlideGap isActive={isCurrent} />
                  ) : (
                    <StorySlideSocraticMethod isActive={isCurrent} />
                  )}

                  {/* GPU-friendly depth dimming on inactive side panels instead of heavy blur repaints */}
                  <div
                    className="absolute inset-0 bg-black pointer-events-none z-20"
                    style={{
                      opacity: shadeOpacity,
                      transition: isDragging ? "none" : "opacity 0.45s ease",
                    }}
                    aria-hidden="true"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Synchronized Editorial Caption & Interactive Deck Navigation */}
        <div className="relative z-20 mt-6 sm:mt-7 w-full max-w-2xl mx-auto text-center px-4 flex flex-col items-center shrink-0">
          {/* Fixed-height caption stage guarantees zero vertical bounce between 1-line and 2-line slides */}
          <div className="w-full h-[156px] sm:h-[118px] flex items-start justify-center overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center w-full"
              >
                {/* Eyebrow & Slide Counter */}
                <div className="flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.22em] text-[#E6CAA4] mb-1.5 font-medium">
                  <span>{SLIDES[activeSlide].eyebrow}</span>
                  <span className="text-white/20">/</span>
                  <span className="text-[#CFC2B4]/80">
                    {SLIDES[activeSlide].number} — {String(SLIDES.length).padStart(2, "0")}
                  </span>
                </div>

                {/* Editorial Headline */}
                <h3 className="font-['Newsreader',Georgia,serif] text-xl sm:text-2xl md:text-[26px] font-normal leading-[1.2] text-[#FEF5E5] mb-1.5">
                  {activeSlide === 2 ? (
                    <>
                      Understanding begins{" "}
                      <span className="italic font-['Cormorant_Garamond',Georgia,serif] text-[#E6CAA4] leading-none">
                        when you try
                      </span>
                      .
                    </>
                  ) : (
                    SLIDES[activeSlide].headline
                  )}
                </h3>

                {/* Short Supporting Description */}
                <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#CFC2B4] font-normal max-w-xl">
                  {SLIDES[activeSlide].supporting}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Clean Prev / Dots / Next Controls locked at fixed Y position */}
          <div className="flex items-center justify-center gap-3 mt-2">
            <button
              type="button"
              onClick={() => goToSlide(activeSlide - 1)}
              aria-label="Previous slide"
              className="w-7 h-7 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center justify-center gap-1.5">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`transition-all duration-300 cursor-pointer rounded-full ${
                    activeSlide === idx
                      ? "w-6 h-1.5 bg-[#E6CAA4]"
                      : "w-1.5 h-1.5 bg-white/20 hover:bg-white/40"
                  }`}
                  aria-label={`Jump to slide ${s.number}`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => goToSlide(activeSlide + 1)}
              aria-label="Next slide"
              className="w-7 h-7 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default HeroSection;
