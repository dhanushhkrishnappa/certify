import React, { useState, useEffect, useRef, useCallback, useId } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";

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
  image?: string;
  fallbackImage?: string;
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
    image: "/certificate-vs-mastery.webp",
    fallbackImage: "/certificate-vs-mastery.png",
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
    image: "/socratic-dialogue.webp",
    fallbackImage: "/socratic-dialogue.png",
  },
];

// Axis Supply CMS Vertical Gallery math helpers
const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const focusBlend = (index: number, pos: number) => smoothstep(1 - Math.abs(index - pos));
const wrapMod = (i: number, n: number) => ((i % n) + n) % n;
const introEase = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);
const parenMarker = (index: number) => `(${index + 1})`;

function computeDynamicOffsets(
  pos: number,
  lo: number,
  hi: number,
  restSize: number,
  focusSize: number,
  gap: number
): Record<number, number> {
  const sizeAt = (i: number) => lerp(restSize, focusSize, focusBlend(i, pos));
  const floorIdx = Math.floor(pos);
  const frac = pos - floorIdx;
  const offsets: Record<number, number> = {};
  offsets[floorIdx] = -frac * (sizeAt(floorIdx) / 2 + gap + sizeAt(floorIdx + 1) / 2);
  for (let i = floorIdx + 1; i <= hi; i++) {
    offsets[i] = offsets[i - 1] + sizeAt(i - 1) / 2 + gap + sizeAt(i) / 2;
  }
  for (let i = floorIdx - 1; i >= lo; i--) {
    offsets[i] = offsets[i + 1] - sizeAt(i + 1) / 2 - gap - sizeAt(i) / 2;
  }
  return offsets;
}

interface CardDomRefs {
  box: HTMLDivElement;
  shell: HTMLDivElement;
  media: HTMLElement | null;
  video: HTMLVideoElement | null;
  leftMarker: HTMLDivElement | null;
  rightMarker: HTMLDivElement | null;
}

interface RowDomRefs {
  el: HTMLButtonElement;
  scale: HTMLSpanElement;
  rest: HTMLSpanElement;
  focus: HTMLSpanElement;
}

interface LightboxOriginRect {
  cx: number;
  cy: number;
  w: number;
}

interface LightboxState {
  index: number;
  from: LightboxOriginRect | null;
}

const ACCENT = "#E6CAA4";
const INK = "#FEF5E5";
const MUTED = "#7A7685";
const MARKER_COLOR = "#9E99A8";
const CARD_FILL = "#111116";
const BACKDROP = "rgba(8, 8, 12, 0.96)";

const FOCUS_RATIO = 16 / 9;
const REST_RATIO = 2.04;
const GAP = 16;
const RADIUS = 16;
const STIFFNESS = 190;
const LIFT = 1.02;
const DIM_OTHERS = 0.65;

export const HeroSection: React.FC<HeroSectionProps> = () => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const scopeClass = `cvg-${uid}`;
  const count = SLIDES.length;

  const runwayRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const bubbleTextRef = useRef<HTMLSpanElement>(null);

  const [bounds, setBounds] = useState({ w: 1280, h: 760 });
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  const lightboxRef = useRef<LightboxState | null>(null);
  lightboxRef.current = lightbox;

  const cardsMapRef = useRef<Map<number, CardDomRefs>>(new Map());
  const rowsMapRef = useRef<Map<number, RowDomRefs>>(new Map());

  const simRef = useRef({
    pos: 0,
    vel: 0,
    target: 0,
    raf: 0,
    last: 0,
    inView: false,
    tabOn: typeof document === "undefined" || document.visibilityState !== "hidden",
    reduce: false,
    introAt: null as number | null,
    hoverSlot: null as number | null,
    drag: null as { id: number; y0: number; scrollY0: number; moved: boolean } | null,
    suppressClick: false,
  });

  const isMobile = bounds.w < 900;
  const maxStageWidth = Math.min(bounds.w, 1340);
  const stageLeftOffset = (bounds.w - maxStageWidth) / 2;
  const stackX = isMobile ? bounds.w * 0.5 : stageLeftOffset + maxStageWidth * 0.63;
  const focusW = isMobile ? Math.min(bounds.w * 0.86, 560) : Math.min(maxStageWidth * 0.54, bounds.h * 0.54 * FOCUS_RATIO);
  const focusH = focusW / FOCUS_RATIO;
  const restW = isMobile ? focusW * 0.72 : focusW * 0.64;
  const restH = restW / REST_RATIO;
  const boxW = Math.max(focusW, restW);
  const boxH = Math.max(focusH, restH);
  const navInset = isMobile ? 16 : Math.max(24, stageLeftOffset + 40);

  const dimsRef = useRef({
    fw: focusW,
    fh: focusH,
    rw: restW,
    rh: restH,
    boxW,
    boxH,
    cx: stackX,
    cy: bounds.h / 2,
    isMobile,
    navInset,
  });
  dimsRef.current = {
    fw: focusW,
    fh: focusH,
    rw: restW,
    rh: restH,
    boxW,
    boxH,
    cx: stackX,
    cy: bounds.h / 2,
    isMobile,
    navInset,
  };

  // Measure sticky viewport dimensions cleanly
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = el.offsetWidth || rect.width;
      const h = el.offsetHeight || rect.height;
      if (w > 0 && h > 0) {
        setBounds((prev) =>
          Math.abs(prev.w - w) > 0.5 || Math.abs(prev.h - h) > 0.5 ? { w, h } : prev
        );
      }
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Scroll smoothly to any slide index along the sticky runway (single source of truth)
  const scrollToSlide = useCallback(
    (index: number) => {
      const runway = runwayRef.current;
      if (!runway) return;
      const clampedIdx = clamp(index, 0, count - 1);
      const rect = runway.getBoundingClientRect();
      const scrollSpan = Math.max(1, runway.offsetHeight - window.innerHeight);
      const runwayTop = window.scrollY + rect.top;
      const targetY = runwayTop + (clampedIdx / Math.max(1, count - 1)) * scrollSpan;

      const lenis = (window as any).__lenis;
      if (lenis) {
        lenis.scrollTo(targetY, { duration: 0.85 });
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    },
    [count]
  );

  // Core 120fps spring physics & GPU paint loop
  const engine = useRef({
    paint: (_now: number) => {},
    wake: () => {},
    park: () => {},
  });

  useEffect(() => {
    const isPermitted = () => simRef.current.inView && simRef.current.tabOn;

    const introAlpha = (now: number, delaySec: number) => {
      const s = simRef.current;
      if (s.introAt === -Infinity) return 1;
      if (s.introAt === null) return s.reduce ? 1 : 0;
      return introEase(((now - s.introAt) / 1000 - delaySec) / 0.85);
    };

    const paint = (now: number) => {
      const s = simRef.current;
      const d = dimsRef.current;
      const pos = s.pos;
      const offsets = computeDynamicOffsets(pos, 0, count - 1, d.rh, d.fh, GAP);
      const stretch = !s.reduce ? Math.min(Math.abs(s.vel) * 0.014, 0.07) : 0;
      const visible = isPermitted() && !lightboxRef.current;

      SLIDES.forEach((slide, idx) => {
        const card = cardsMapRef.current.get(idx);
        if (!card || offsets[idx] === undefined) return;

        const t = focusBlend(idx, pos);
        const w = lerp(d.rw, d.fw, t);
        const h = lerp(d.rh, d.fh, t);
        const a = introAlpha(now, idx * 0.07);
        const yPos = offsets[idx] + (1 - a) * d.boxH * 0.35;
        const insetX = (d.boxW - w) / 2;
        const insetY = (d.boxH - h) / 2 + ((1 - a) * h) / 2;

        card.box.style.transform = `translate3d(${d.cx - d.boxW / 2}px, ${d.cy + yPos - d.boxH / 2}px, 0)`;
        card.box.style.opacity = String(a);
        card.shell.style.clipPath = `inset(${insetY}px ${insetX}px round ${RADIUS}px)`;

        if (card.media) {
          const diff = clamp(idx - pos, -2.5, 2.5);
          const parallaxShift =
            slide.type === "graphic" ? 0 : -diff * d.boxH * 0.06;
          const scaleBase = slide.type === "graphic" ? lerp(1.04, 1, t) : lerp(1.07, 1, t);
          card.media.style.transform = `translate3d(-50%, calc(-50% + ${parallaxShift}px), 0) scale(${scaleBase}, ${
            scaleBase * (1 + stretch)
          })`;
        }

        if (card.rightMarker) {
          card.rightMarker.style.transform = `translate3d(${w / 2 + 12}px, ${h / 2}px, 0) translateY(-100%)`;
          card.rightMarker.style.opacity = String((1 - t) * a);
        }
        if (card.leftMarker) {
          card.leftMarker.style.transform = `translate3d(${-w / 2 - 12}px, ${h / 2}px, 0) translate(-100%, -100%)`;
          card.leftMarker.style.opacity = String(t * a);
        }

        const activeFlag = t > 0.5 ? "1" : "0";
        if (card.shell.dataset.on !== activeFlag) {
          card.shell.dataset.on = activeFlag;
          if (s.hoverSlot === idx && bubbleTextRef.current) {
            bubbleTextRef.current.textContent = activeFlag === "1" ? "Expand" : "Focus";
          }
        }

        if (card.video) {
          const shouldPlay = visible && activeFlag === "1" && a > 0.5;
          if (shouldPlay && card.video.paused) {
            card.video.play()?.catch(() => {});
          } else if (!shouldPlay && !card.video.paused) {
            card.video.pause();
          }
        }
      });

      // Left vertical typographic navigation stack (clean & uncluttered)
      if (!d.isMobile) {
        const restSize = 13;
        const focusSize = 24;
        const leading = 1.65;
        const restH = restSize * leading;
        const focusH = focusSize * leading;
        const ratio = restSize / focusSize;

        const blends: number[] = [];
        let totalH = 0;
        for (let idx = 0; idx < count; idx++) {
          const b = focusBlend(idx, pos);
          blends.push(b);
          totalH += lerp(restH, focusH, b);
        }

        let cursorY = -totalH / 2;
        for (let idx = 0; idx < count; idx++) {
          const b = blends[idx];
          const rowH = lerp(restH, focusH, b);
          const row = rowsMapRef.current.get(idx);
          if (row) {
            const a = introAlpha(now, 0.08 + idx * 0.05);
            const slideX = (1 - a) * -8;
            row.el.style.height = `${rowH}px`;
            row.el.style.transform = `translate3d(${slideX}px, ${d.cy + cursorY}px, 0)`;
            row.el.style.opacity = String(a);
            row.scale.style.transform = `scale(${lerp(ratio, 1, b)})`;
            row.focus.style.opacity = String(smoothstep(b));
            row.rest.style.opacity = String(1 - smoothstep(b));
          }
          cursorY += rowH;
        }
      }
    };

    const tick = (now: number) => {
      const s = simRef.current;
      s.raf = 0;
      if (!isPermitted()) return;
      if (s.introAt === null) s.introAt = s.reduce ? -Infinity : now;

      const dt = clamp((now - s.last) / 1000, 0, 1 / 30);
      s.last = now;

      if (s.reduce) {
        s.pos = s.target;
        s.vel = 0;
      } else {
        const damp = 2 * Math.sqrt(STIFFNESS) * 0.92;
        s.vel += (STIFFNESS * (s.target - s.pos) - damp * s.vel) * dt;
        s.pos += s.vel * dt;
      }

      paint(now);

      const snapped = clamp(Math.round(s.pos), 0, count - 1);
      setActiveIndex((prev) => (prev === snapped ? prev : snapped));

      const introDone = s.introAt === -Infinity || now - s.introAt > 1200;
      if (Math.abs(s.target - s.pos) < 5e-4 && Math.abs(s.vel) < 0.002 && introDone) {
        s.pos = s.target;
        s.vel = 0;
        paint(now);
      } else {
        s.raf = requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      const s = simRef.current;
      if (isPermitted() && !s.raf) {
        s.last = performance.now();
        s.raf = requestAnimationFrame(tick);
      }
    };

    const park = () => {
      const s = simRef.current;
      if (s.raf) {
        cancelAnimationFrame(s.raf);
        s.raf = 0;
      }
      s.vel = 0;
      cardsMapRef.current.forEach((card) => {
        if (card.video && !card.video.paused) card.video.pause();
      });
    };

    engine.current = { paint, wake, park };
  }, [count]);

  // Synchronize scroll progress naturally along the sticky runway -> spring target
  useEffect(() => {
    const syncFromScroll = () => {
      const runway = runwayRef.current;
      if (!runway) return;
      const rect = runway.getBoundingClientRect();
      const scrollSpan = Math.max(1, runway.offsetHeight - window.innerHeight);
      const progress = clamp(-rect.top / scrollSpan, 0, 1);
      simRef.current.target = progress * (count - 1);
      engine.current.wake();
    };

    syncFromScroll();
    window.addEventListener("scroll", syncFromScroll, { passive: true });
    return () => window.removeEventListener("scroll", syncFromScroll);
  }, [count]);

  // Auto-pop-up trigger on the 100vh sticky stage (fires immediately on scroll entry)
  useEffect(() => {
    const el = stageRef.current;
    const s = simRef.current;
    if (!el) return;

    const sync = () => (s.inView && s.tabOn ? engine.current.wake() : engine.current.park());

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const intersecting = entries.some((e) => e.isIntersecting);
          s.inView = intersecting;
          if (intersecting && s.introAt === null) {
            s.introAt = s.reduce ? -Infinity : performance.now();
          }
          sync();
        },
        { threshold: 0.04 }
      );
      io.observe(el);
    } else {
      s.inView = true;
    }

    const onVis = () => {
      s.tabOn = document.visibilityState !== "hidden";
      sync();
    };
    document.addEventListener("visibilitychange", onVis);

    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    const onMotion = () => {
      s.reduce = Boolean(mq?.matches);
      if (s.reduce) s.introAt = -Infinity;
      engine.current.paint(performance.now());
      sync();
    };
    s.reduce = Boolean(mq?.matches);
    mq?.addEventListener?.("change", onMotion);

    engine.current.paint(performance.now());
    sync();

    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      mq?.removeEventListener?.("change", onMotion);
      engine.current.park();
    };
  }, []);

  // Repaint on bounds resize
  useEffect(() => {
    engine.current.paint(performance.now());
  }, [bounds]);

  const setBubbleHover = useCallback((show: boolean) => {
    const stage = stageRef.current;
    const bubble = bubbleRef.current;
    if (stage) stage.dataset.hover = show ? "1" : "0";
    if (bubble) bubble.dataset.on = show ? "1" : "0";
  }, []);

  const handleCardClick = useCallback(
    (idx: number) => {
      const currentNearest = clamp(Math.round(simRef.current.pos), 0, count - 1);
      if (idx !== currentNearest) {
        scrollToSlide(idx);
        return;
      }

      const card = cardsMapRef.current.get(idx);
      let from: LightboxOriginRect | null = null;
      if (card?.shell) {
        const r = card.shell.getBoundingClientRect();
        if (r.width > 0) {
          from = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width };
        }
      }
      setBubbleHover(false);
      setLightbox({ index: idx, from });
    },
    [count, scrollToSlide, setBubbleHover]
  );

  // Smooth touch/pointer vertical drag scrolls the sticky runway natively without trapping
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;

    const s = simRef.current;
    const stage = stageRef.current;
    s.suppressClick = false;
    s.drag = { id: e.pointerId, y0: e.clientY, scrollY0: window.scrollY, moved: false };

    const onMove = (ev: PointerEvent) => {
      const drag = s.drag;
      if (!drag || ev.pointerId !== drag.id) return;
      const dy = ev.clientY - drag.y0;
      if (!drag.moved) {
        if (Math.abs(dy) < 6) return;
        drag.moved = true;
        s.suppressClick = true;
        if (stage) stage.dataset.drag = "1";
        setBubbleHover(false);
      }
      window.scrollTo({ top: drag.scrollY0 - dy * 1.35, behavior: "instant" as ScrollBehavior });
    };

    const onUp = (ev: PointerEvent) => {
      const drag = s.drag;
      if (!drag || ev.pointerId !== drag.id) return;
      s.drag = null;
      if (stage) stage.dataset.drag = "0";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (drag.moved) {
        requestAnimationFrame(() => {
          s.suppressClick = false;
        });
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const bubble = bubbleRef.current;
    const stage = stageRef.current;
    if (!bubble || !stage || simRef.current.drag) return;
    const rect = stage.getBoundingClientRect();
    bubble.style.transform = `translate3d(${e.clientX - rect.left}px, ${e.clientY - rect.top}px, 0)`;
  };

  const handleLightboxStep = useCallback(
    (delta: number) => {
      setLightbox((prev) => {
        if (!prev) return null;
        const nextIdx = wrapMod(prev.index + delta, count);
        scrollToSlide(nextIdx);
        return { index: nextIdx, from: null };
      });
    },
    [count, scrollToSlide]
  );

  return (
    <section
      id="how-it-works"
      ref={runwayRef}
      className="relative w-full h-[250vh] bg-transparent select-none"
      style={{ isolation: "isolate" }}
    >
      <style>{`
        .${scopeClass} { outline: none; cursor: default; }
        .${scopeClass}:focus, .${scopeClass}:focus-visible { outline: none; }
        .${scopeClass}[data-drag="1"] { cursor: grabbing; }
        .${scopeClass} .${scopeClass}-shell {
          transition: opacity 0.45s ease, transform 0.65s cubic-bezier(0.16, 0.84, 0.24, 1);
          cursor: none;
        }
        @media (hover: none) and (pointer: coarse) {
          .${scopeClass} .${scopeClass}-shell { cursor: pointer; }
          .${scopeClass}-bubble { display: none; }
        }
        .${scopeClass}:not([data-drag="1"]) .${scopeClass}-shell:hover { transform: scale(${LIFT}); }
        .${scopeClass}[data-hover="1"]:not([data-drag="1"]) .${scopeClass}-shell:not(:hover) { opacity: ${DIM_OTHERS}; }
        .${scopeClass}-row {
          cursor: pointer;
          background: none;
          border: 0;
          padding: 0;
          margin: 0;
          color: inherit;
          text-align: left;
          outline: none;
        }
        .${scopeClass}-nudge {
          display: inline-block;
          transition: transform 0.6s cubic-bezier(0.22, 0.61, 0.36, 1);
        }
        .${scopeClass}-row:hover .${scopeClass}-nudge,
        .${scopeClass}-row:focus-visible .${scopeClass}-nudge {
          transform: translateX(4px);
        }
        .${scopeClass}-bubble { transition: transform 0.12s cubic-bezier(0.2, 0.7, 0.3, 1); }
        .${scopeClass}-pill {
          transition: opacity 0.22s ease, transform 0.3s cubic-bezier(0.16, 0.84, 0.24, 1);
          opacity: 0;
          transform: translate(-50%, -50%) scale(0.65);
        }
        .${scopeClass}-bubble[data-on="1"] .${scopeClass}-pill {
          opacity: 1;
          transform: translate(-50%, -50%) scale(1);
        }
      `}</style>

      {/* Unboxed Full-Viewport Sticky Gallery Stage (seamlessly pops up & releases without scroll locks) */}
      <div
        ref={stageRef}
        className={`${scopeClass} sticky top-0 h-screen w-full overflow-hidden`}
        data-drag="0"
        data-hover="0"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerLeave={() => setBubbleHover(false)}
      >
        {/* Soft Vertical Edge Fade Mask so flanking frames melt effortlessly into Silk background */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 11%, black 89%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 11%, black 89%, transparent 100%)",
          }}
        >
          {/* Floating Right Vertical Gallery Stack */}
          {SLIDES.map((slide, idx) => {
            const marker = parenMarker(idx);
            const isGraphic = slide.type === "graphic";

            return (
              <div
                key={slide.id}
                ref={(el) => {
                  if (el) {
                    const part = <T extends HTMLElement>(name: string) =>
                      el.querySelector<T>(`[data-part="${name}"]`);
                    const mediaEl = part<HTMLElement>("media");
                    cardsMapRef.current.set(idx, {
                      box: el,
                      shell: part<HTMLDivElement>("shell")!,
                      media: mediaEl,
                      video:
                        mediaEl && mediaEl.tagName === "VIDEO"
                          ? (mediaEl as HTMLVideoElement)
                          : null,
                      leftMarker: part<HTMLDivElement>("left"),
                      rightMarker: part<HTMLDivElement>("right"),
                    });
                  } else {
                    cardsMapRef.current.delete(idx);
                  }
                }}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: boxW,
                  height: boxH,
                  opacity: 0,
                  willChange: "transform, opacity",
                  pointerEvents: "none",
                }}
              >
                {/* Signature (1)..(4) Markers beside active bottom-left and flanking bottom-right */}
                <div
                  data-part="left"
                  className="font-mono select-none"
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    fontSize: 11,
                    lineHeight: 1,
                    color: ACCENT,
                    whiteSpace: "nowrap",
                    pointerEvents: "none",
                    opacity: 0,
                  }}
                >
                  {marker}
                </div>
                <div
                  data-part="right"
                  className="font-mono select-none"
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    fontSize: 11,
                    lineHeight: 1,
                    color: MARKER_COLOR,
                    whiteSpace: "nowrap",
                    pointerEvents: "none",
                    opacity: 0,
                  }}
                >
                  {marker}
                </div>

                {/* Clipped Smoothly Morphing Card Frame */}
                <div
                  data-part="shell"
                  data-on="0"
                  role="button"
                  tabIndex={0}
                  aria-label={`${slide.title} — ${slide.headline}`}
                  className={`${scopeClass}-shell`}
                  onPointerEnter={() => {
                    simRef.current.hoverSlot = idx;
                    if (bubbleTextRef.current) {
                      const isOn = cardsMapRef.current.get(idx)?.shell.dataset.on === "1";
                      bubbleTextRef.current.textContent = isOn ? "Expand" : "Focus";
                    }
                    setBubbleHover(true);
                  }}
                  onPointerLeave={() => {
                    if (simRef.current.hoverSlot === idx) simRef.current.hoverSlot = null;
                    setBubbleHover(false);
                  }}
                  onClick={() => {
                    if (!simRef.current.suppressClick) handleCardClick(idx);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleCardClick(idx);
                    }
                  }}
                  style={{
                    position: "absolute",
                    inset: 0,
                    overflow: "hidden",
                    background: isGraphic ? "#FEFCF8" : CARD_FILL,
                    clipPath: "inset(50% 50%)",
                    pointerEvents: "auto",
                    boxShadow: "0 24px 60px -18px rgba(0, 0, 0, 0.85)",
                  }}
                >
                  {slide.type === "video" && slide.videoSrc ? (
                    <video
                      data-part="media"
                      src={slide.videoSrc}
                      poster={slide.poster}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        width: boxW,
                        height: boxH * 1.1,
                        objectFit: "cover",
                        pointerEvents: "none",
                      }}
                    />
                  ) : (
                    <img
                      data-part="media"
                      src={slide.image || slide.fallbackImage}
                      alt={slide.headline}
                      draggable={false}
                      decoding="async"
                      onError={(e) => {
                        if (slide.fallbackImage && e.currentTarget.src !== slide.fallbackImage) {
                          e.currentTarget.src = slide.fallbackImage;
                        }
                      }}
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        width: boxW,
                        height: boxH,
                        objectFit: "cover",
                        pointerEvents: "none",
                        display: "block",
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Clean Left Vertical Nav Stack (Zero clutter, zero box borders) */}
        {!isMobile ? (
          <nav aria-label="How It Works Slide Navigation">
            {SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                className={`${scopeClass}-row`}
                aria-label={slide.title}
                ref={(el) => {
                  if (el) {
                    const part = <T extends HTMLElement>(name: string) =>
                      el.querySelector<T>(`[data-part="${name}"]`)!;
                    rowsMapRef.current.set(idx, {
                      el,
                      scale: part<HTMLSpanElement>("scale"),
                      rest: part<HTMLSpanElement>("rest"),
                      focus: part<HTMLSpanElement>("focus"),
                    });
                  } else {
                    rowsMapRef.current.delete(idx);
                  }
                }}
                onClick={() => scrollToSlide(idx)}
                style={{
                  position: "absolute",
                  top: 0,
                  left: navInset,
                  height: 36,
                  display: "flex",
                  alignItems: "center",
                  opacity: 0,
                  maxWidth: `${Math.max(160, stackX - boxW / 2 - navInset - 28)}px`,
                  zIndex: 20,
                }}
              >
                <span className={`${scopeClass}-nudge`}>
                  <span
                    data-part="scale"
                    style={{
                      display: "inline-block",
                      position: "relative",
                      transformOrigin: "left center",
                    }}
                  >
                    <span
                      data-part="rest"
                      className="font-mono uppercase tracking-[0.12em]"
                      style={{
                        display: "block",
                        fontSize: 24,
                        lineHeight: 1,
                        fontWeight: 400,
                        color: MUTED,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {slide.title}
                    </span>
                    <span
                      data-part="focus"
                      aria-hidden="true"
                      className="font-mono uppercase tracking-[0.1em]"
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        fontSize: 24,
                        lineHeight: 1,
                        fontWeight: 700,
                        color: INK,
                        whiteSpace: "nowrap",
                        opacity: 0,
                      }}
                    >
                      {slide.title}
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </nav>
        ) : (
          /* Clean Mobile Top Nav Pills (< 900px) */
          <div className="absolute top-20 inset-x-4 z-20 flex items-center justify-center gap-2 flex-wrap">
            {SLIDES.map((slide, idx) => {
              const isCur = activeIndex === idx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => scrollToSlide(idx)}
                  className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    isCur
                      ? "bg-[#FEF5E5] text-[#0B0B0E] font-semibold"
                      : "bg-white/[0.06] text-zinc-400 border border-white/[0.08]"
                  }`}
                >
                  {slide.title}
                </button>
              );
            })}
          </div>
        )}

        {/* Custom Cursor Pill Bubble ("Expand" / "Focus") */}
        <div
          ref={bubbleRef}
          className={`${scopeClass}-bubble`}
          data-on="0"
          style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", zIndex: 30 }}
        >
          <div
            className={`${scopeClass}-pill font-mono uppercase tracking-[0.12em] font-semibold`}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              padding: "7px 12px",
              borderRadius: 999,
              background: ACCENT,
              color: "#0B0B0E",
              fontSize: 10,
              lineHeight: 1,
              whiteSpace: "nowrap",
              boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
            }}
          >
            <span ref={bubbleTextRef}>Expand</span>
          </div>
        </div>
      </div>

      {/* Fullscreen Portal Lightbox Viewer */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {lightbox && (
              <LightboxModal
                items={SLIDES}
                index={lightbox.index}
                from={lightbox.from}
                onClose={() => setLightbox(null)}
                onStep={handleLightboxStep}
              />
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
};

interface LightboxModalProps {
  items: SlideMeta[];
  index: number;
  from: LightboxOriginRect | null;
  onClose: () => void;
  onStep: (delta: number) => void;
}

const LightboxModal: React.FC<LightboxModalProps> = ({ items, index, from, onClose, onStep }) => {
  const total = items.length;
  const item = items[index];
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 800,
  }));
  const originRef = useRef(from);

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") onStep(1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") onStep(-1);
    };
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = prevOverflow;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, onStep]);

  const narrow = viewport.w < 640;
  const targetW = Math.min(viewport.w * (narrow ? 0.92 : 0.74), viewport.h * 0.62 * FOCUS_RATIO);
  const targetH = targetW / FOCUS_RATIO;
  const left = (viewport.w - targetW) / 2;
  const top = (viewport.h - targetH) / 2 - viewport.h * 0.04;
  const origin = originRef.current;
  const initialAnim = origin
    ? {
        x: origin.cx - (left + targetW / 2),
        y: origin.cy - (top + targetH / 2),
        scale: origin.w / targetW,
        opacity: 1,
      }
    : { x: 0, y: 24, scale: 0.94, opacity: 0 };

  const pad = narrow ? 18 : 32;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.3, 0.7, 0.2, 1] }}
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label={item.headline}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483000,
        background: BACKDROP,
        userSelect: "none",
      }}
    >
      {/* Spring-Animated Media Stage */}
      <motion.div
        initial={initialAnim}
        animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0, transition: { duration: 0.25 } }}
        transition={{ type: "spring", stiffness: 210, damping: 30, mass: 0.9 }}
        onClick={(e) => {
          e.stopPropagation();
          if (total > 1) onStep(1);
        }}
        style={{
          position: "absolute",
          left,
          top,
          width: targetW,
          height: targetH,
          overflow: "hidden",
          borderRadius: RADIUS,
          background: item.type === "graphic" ? "#FEFCF8" : CARD_FILL,
          border: "1px solid rgba(255, 255, 255, 0.1)",
          cursor: total > 1 ? "e-resize" : "default",
          transformOrigin: "50% 50%",
        }}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ position: "absolute", inset: 0 }}
          >
            {item.type === "video" && item.videoSrc ? (
              <video
                src={item.videoSrc}
                poster={item.poster}
                autoPlay
                muted
                loop
                playsInline
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            ) : (
              <img
                src={item.image || item.fallbackImage}
                alt={item.headline}
                draggable={false}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Top Bar: Counter & Close */}
      <div
        style={{
          position: "absolute",
          top: pad - 6,
          left: pad,
          right: pad,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          pointerEvents: "none",
        }}
      >
        <span className="font-mono text-xs tracking-wider text-zinc-400">
          {parenMarker(index)} <span className="opacity-50">/</span> {parenMarker(total - 1)}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="font-mono text-xs uppercase tracking-[0.14em] text-[#FEF5E5] hover:text-[#E6CAA4] px-2 py-1.5 cursor-pointer pointer-events-auto transition-colors"
        >
          Close ✕
        </button>
      </div>

      {/* Side Prev / Next Controls on Desktop */}
      {total > 1 && !narrow && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStep(-1);
            }}
            className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-300 hover:text-[#E6CAA4] px-2 py-2 cursor-pointer transition-colors"
            style={{ position: "absolute", left: pad, top: "50%", transform: "translateY(-50%)" }}
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStep(1);
            }}
            className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-300 hover:text-[#E6CAA4] px-2 py-2 cursor-pointer transition-colors"
            style={{ position: "absolute", right: pad, top: "50%", transform: "translateY(-50%)" }}
          >
            Next →
          </button>
        </>
      )}

      {/* Bottom Caption Panel */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          left: pad,
          right: pad,
          bottom: pad,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 24,
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ maxWidth: 560 }}
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E6CAA4] mb-1">
              {item.eyebrow}
            </div>
            <div className="font-['Newsreader',Georgia,serif] text-xl sm:text-3xl text-[#FEF5E5] font-normal leading-tight">
              {item.headline}
            </div>
            <p className="font-['Inter',sans-serif] text-xs sm:text-sm text-zinc-400 mt-2 leading-relaxed">
              {item.supporting}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default HeroSection;
