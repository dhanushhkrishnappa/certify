import React, { useState, useEffect, useRef, useCallback, useId } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { ChevronUp, ChevronDown } from "lucide-react";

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

// Axis Supply CMS Vertical Gallery math primitives
const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const focusBlend = (index: number, pos: number) => smoothstep(1 - Math.abs(index - pos));
const wrapMod = (i: number, n: number) => ((i % n) + n) % n;
const wrappedDist = (i: number, pos: number, n: number) =>
  Math.abs(wrapMod(i - pos + n / 2, n) - n / 2);
const introEase = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);
const rubberband = (x: number) => (x * 0.42) / (1 + x * 0.9);
const parenMarker = (index: number) => `(${index + 1})`;
const padTwo = (n: number) => String(n).padStart(2, "0");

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
const MUTED = "#71717A";
const MARKER_COLOR = "#9E99A8";
const CARD_FILL = "#111116";
const BACKDROP = "rgba(9, 9, 13, 0.96)";

const FOCUS_RATIO = 1.76;
const REST_RATIO = 2.02;
const GAP = 14;
const RADIUS = 16;
const STIFFNESS = 170;
const PARALLAX = 0.28;
const LIFT = 1.02;
const DIM_OTHERS = 0.68;

export const HeroSection: React.FC<HeroSectionProps> = () => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const scopeClass = `cvg-${uid}`;
  const count = SLIDES.length;

  const stageRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const bubbleTextRef = useRef<HTMLSpanElement>(null);

  const [bounds, setBounds] = useState({ w: 1120, h: 640 });
  const [activeDisplayIndex, setActiveDisplayIndex] = useState(0);
  const [renderedCenter, setRenderedCenter] = useState(0);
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
    inView: typeof IntersectionObserver === "undefined",
    tabOn: typeof document === "undefined" || document.visibilityState !== "hidden",
    reduce: false,
    drag: null as { id: number; y0: number; p0: number; moved: boolean; trail: [number, number][] } | null,
    suppressClick: false,
    introAt: null as number | null,
    hoverStage: false,
    hoverSlot: null as number | null,
    autoTimer: 0 as number,
  });

  const isMobile = bounds.w < 900;
  const stackX = isMobile ? 50 : 66;
  const focusW = isMobile ? 88 : 54;
  const restW = isMobile ? 64 : 35;
  const sideInset = isMobile ? 16 : 24;

  const fw = (bounds.w * focusW) / 100;
  const fh = fw / FOCUS_RATIO;
  const rw = (bounds.w * restW) / 100;
  const rh = rw / REST_RATIO;
  const boxW = Math.max(fw, rw);
  const boxH = Math.max(fh, rh);
  const reach = Math.min(6, Math.ceil(bounds.h / 2 / Math.max(36, rh + GAP)) + 1);

  const dimsRef = useRef({ fw, fh, rw, rh, boxW, boxH, cx: (bounds.w * stackX) / 100, cy: bounds.h / 2, isMobile });
  dimsRef.current = { fw, fh, rw, rh, boxW, boxH, cx: (bounds.w * stackX) / 100, cy: bounds.h / 2, isMobile };

  const lo = renderedCenter - reach;
  const hi = renderedCenter + 1 + reach;
  const rangeRef = useRef({ lo, hi });
  rangeRef.current = { lo, hi };
  const centerRef = useRef(renderedCenter);

  // Measure stage with ResizeObserver
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = el.offsetWidth || rect.width;
      const h = el.offsetHeight || rect.height;
      if (w > 0 && h > 0) {
        setBounds((prev) => (Math.abs(prev.w - w) > 0.5 || Math.abs(prev.h - h) > 0.5 ? { w, h } : prev));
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

  // Core 120fps physics & paint engine (never blocks page vertical scroll)
  const engine = useRef({
    permitted: () => simRef.current.inView && simRef.current.tabOn,
    clearAuto: () => {
      const s = simRef.current;
      if (s.autoTimer) {
        window.clearTimeout(s.autoTimer);
        s.autoTimer = 0;
      }
    },
    paint: (_now: number) => {},
    wake: () => {},
    park: () => {},
    armAuto: () => {},
    goAbsolute: (_targetIdx: number) => {},
    goItem: (_itemIdx: number) => {},
  });

  useEffect(() => {
    const isPermitted = () => simRef.current.inView && simRef.current.tabOn;

    const introAlpha = (now: number, staggerDelay: number) => {
      const s = simRef.current;
      if (s.introAt === -Infinity) return 1;
      if (s.introAt === null) return s.reduce ? 1 : 0;
      return introEase(((now - s.introAt) / 1000 - staggerDelay) / 0.85);
    };

    const paint = (now: number) => {
      const s = simRef.current;
      const d = dimsRef.current;
      const { lo: rLo, hi: rHi } = rangeRef.current;
      const pos = s.pos;
      const offsets = computeDynamicOffsets(pos, rLo, rHi, d.rh, d.fh, GAP);
      const stretch = !s.reduce ? Math.min(Math.abs(s.vel) * 0.014, 0.08) : 0;
      const visible = isPermitted() && !lightboxRef.current;

      cardsMapRef.current.forEach((card, slot) => {
        if (slot < rLo || slot > rHi || offsets[slot] === undefined) return;
        const t = focusBlend(slot, pos);
        const w = lerp(d.rw, d.fw, t);
        const h = lerp(d.rh, d.fh, t);
        const a = introAlpha(now, Math.min(6, Math.abs(Math.round(slot - pos))) * 0.075);
        const yPos = offsets[slot] + (1 - a) * d.boxH * 0.35;
        const insetX = (d.boxW - w) / 2;
        const insetY = (d.boxH - h) / 2 + ((1 - a) * h) / 2;

        card.box.style.transform = `translate3d(${d.cx - d.boxW / 2}px, ${d.cy + yPos - d.boxH / 2}px, 0)`;
        card.box.style.opacity = String(a);
        card.shell.style.clipPath = `inset(${insetY}px ${insetX}px round ${RADIUS}px)`;

        if (card.media) {
          const diff = clamp(slot - pos, -2.5, 2.5);
          const scaleBase = lerp(1.07, 1, t);
          card.media.style.transform = `translate3d(-50%, calc(-50% + ${-diff * d.boxH * 0.07 * PARALLAX}px), 0) scale(${scaleBase}, ${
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
          if (s.hoverSlot === slot && bubbleTextRef.current) {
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

      // Left index stack scaling + crossfade (hidden on mobile where bottom controls take over cleanly)
      if (!d.isMobile) {
        const restSize = 12;
        const focusSize = 21;
        const leading = 1.5;
        const restH = restSize * leading;
        const focusH = focusSize * leading;
        const ratio = restSize / focusSize;

        const blends: number[] = [];
        let totalHeight = 0;
        for (let idx = 0; idx < count; idx++) {
          const b = smoothstep(1 - wrappedDist(idx, pos, count));
          blends.push(b);
          totalHeight += lerp(restH, focusH, b);
        }

        // Shift the 4 index rows cleanly centered slightly above midpoint to leave room for editorial caption below
        let cursorY = -totalHeight / 2 - 64;
        for (let idx = 0; idx < count; idx++) {
          const b = blends[idx];
          const rowH = lerp(restH, focusH, b);
          const row = rowsMapRef.current.get(idx);
          if (row) {
            const a = introAlpha(now, 0.1 + idx * 0.045);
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

    const clearAuto = () => {
      const s = simRef.current;
      if (s.autoTimer) {
        window.clearTimeout(s.autoTimer);
        s.autoTimer = 0;
      }
    };

    const armAuto = () => {
      const s = simRef.current;
      clearAuto();
      if (!isPermitted() || s.hoverStage || lightboxRef.current || s.drag || s.reduce) return;
      s.autoTimer = window.setTimeout(() => {
        s.autoTimer = 0;
        if (!isPermitted()) return;
        s.target = Math.round(s.target) + 1;
        wake();
      }, 5500);
    };

    const tick = (now: number) => {
      const s = simRef.current;
      s.raf = 0;
      if (!isPermitted()) return;
      if (s.introAt === null) s.introAt = s.reduce ? -Infinity : now;

      const dt = clamp((now - s.last) / 1000, 0, 1 / 30);
      s.last = now;

      if (!s.drag) {
        s.target = Math.round(s.target);
        if (s.reduce) {
          s.pos = s.target;
          s.vel = 0;
        } else {
          const damp = 2 * Math.sqrt(STIFFNESS) * 0.92;
          s.vel += (STIFFNESS * (s.target - s.pos) - damp * s.vel) * dt;
          s.pos += s.vel * dt;
        }
      }

      paint(now);

      const snappedFloor = Math.floor(s.pos + 1e-4);
      if (snappedFloor !== centerRef.current) {
        centerRef.current = snappedFloor;
        setRenderedCenter(snappedFloor);
      }

      const activeNorm = wrapMod(Math.round(s.pos), count);
      setActiveDisplayIndex((prev) => (prev === activeNorm ? prev : activeNorm));

      const introDone = s.introAt === -Infinity || now - s.introAt > 1800;
      if (!s.drag && Math.abs(s.target - s.pos) < 5e-4 && Math.abs(s.vel) < 0.002 && introDone) {
        s.pos = s.target;
        s.vel = 0;
        paint(now);
        armAuto();
      } else {
        s.raf = requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      const s = simRef.current;
      clearAuto();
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
      s.drag = null;
      s.vel = 0;
      s.target = Math.round(s.pos);
      clearAuto();
      cardsMapRef.current.forEach((card) => {
        if (card.video && !card.video.paused) card.video.pause();
      });
    };

    const goAbsolute = (targetSlot: number) => {
      simRef.current.target = targetSlot;
      wake();
    };

    const goItem = (itemIdx: number) => {
      const currentTarget = Math.round(simRef.current.target);
      const shortestDelta = Math.round(wrapMod(itemIdx - currentTarget + count / 2, count) - count / 2);
      goAbsolute(currentTarget + shortestDelta);
    };

    engine.current = { permitted: isPermitted, clearAuto, paint, wake, park, armAuto, goAbsolute, goItem };
  }, [count]);

  // Intersection, visibilitychange, and reduced motion observers
  useEffect(() => {
    const el = stageRef.current;
    const s = simRef.current;
    if (!el) return;

    const syncState = () => (engine.current.permitted() ? engine.current.wake() : engine.current.park());

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          s.inView = entries.some((e) => e.isIntersecting);
          syncState();
        },
        { threshold: 0.05 }
      );
      io.observe(el);
    } else {
      s.inView = true;
    }

    const onVis = () => {
      s.tabOn = document.visibilityState !== "hidden";
      syncState();
    };
    document.addEventListener("visibilitychange", onVis);

    const mq = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const onMotion = () => {
      s.reduce = Boolean(mq?.matches);
      if (s.reduce && s.introAt === null) s.introAt = -Infinity;
      engine.current.paint(performance.now());
      syncState();
    };
    s.reduce = Boolean(mq?.matches);
    mq?.addEventListener?.("change", onMotion);

    engine.current.paint(performance.now());
    syncState();

    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      mq?.removeEventListener?.("change", onMotion);
      engine.current.park();
    };
  }, []);

  // Repaint on bounds/range change
  useEffect(() => {
    engine.current.paint(performance.now());
  }, [bounds, renderedCenter]);

  const setBubbleHover = useCallback((show: boolean) => {
    const stage = stageRef.current;
    const bubble = bubbleRef.current;
    if (stage) stage.dataset.hover = show ? "1" : "0";
    if (bubble) bubble.dataset.on = show ? "1" : "0";
  }, []);

  const openLightboxForSlot = useCallback((slot: number) => {
    const s = simRef.current;
    const itemIdx = wrapMod(slot, count);
    const nearestSlot = Math.round(s.pos);
    if (slot !== nearestSlot) {
      engine.current.goAbsolute(slot);
      return;
    }

    const card = cardsMapRef.current.get(slot);
    let from: LightboxOriginRect | null = null;
    if (card?.shell) {
      const r = card.shell.getBoundingClientRect();
      if (r.width > 0) {
        from = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width };
      }
    }
    engine.current.clearAuto();
    setBubbleHover(false);
    setLightbox({ index: itemIdx, from });
  }, [count, setBubbleHover]);

  // Drag vertical stack gestures (only captures vertical drag inside the stage cleanly)
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;

    const s = simRef.current;
    const stage = stageRef.current;
    s.suppressClick = false;
    s.drag = { id: e.pointerId, y0: e.clientY, p0: s.pos, moved: false, trail: [[performance.now(), s.pos]] };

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

      const d = dimsRef.current;
      const stepPx = Math.max(40, (d.fh + d.rh) / 2 + GAP);
      const nextPos = drag.p0 - dy / stepPx;
      const now = performance.now();
      drag.trail.push([now, nextPos]);
      while (drag.trail.length > 2 && now - drag.trail[0][0] > 110) {
        drag.trail.shift();
      }
      const [t0, p0] = drag.trail[0];
      const dt = Math.max(0.008, (now - t0) / 1000);
      s.vel = clamp((nextPos - p0) / dt, -8, 8);
      s.pos = nextPos;
      s.target = nextPos;

      const snappedFloor = Math.floor(s.pos + 1e-4);
      if (snappedFloor !== centerRef.current) {
        centerRef.current = snappedFloor;
        setRenderedCenter(snappedFloor);
      }
      const activeNorm = wrapMod(Math.round(s.pos), count);
      setActiveDisplayIndex((prev) => (prev === activeNorm ? prev : activeNorm));

      engine.current.paint(now);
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
        const projected = s.pos + rubberband(Math.abs(s.vel) * 0.14) * Math.sign(s.vel);
        s.target = Math.round(projected);
        engine.current.wake();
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

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      engine.current.goAbsolute(Math.round(simRef.current.target) + 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      engine.current.goAbsolute(Math.round(simRef.current.target) - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openLightboxForSlot(Math.round(simRef.current.pos));
    }
  };

  // Lightbox step / close handlers
  const handleLightboxStep = useCallback((delta: number) => {
    setLightbox((prev) => (prev ? { index: wrapMod(prev.index + delta, count), from: null } : null));
    engine.current.goAbsolute(Math.round(simRef.current.target) + delta);
  }, [count]);

  const handleLightboxClose = useCallback(() => {
    setLightbox(null);
    engine.current.wake();
  }, []);

  const slots: number[] = [];
  for (let s = lo; s <= hi; s++) slots.push(s);

  const activeItem = SLIDES[activeDisplayIndex];

  return (
    <section
      id="how-it-works"
      className="relative w-full py-12 sm:py-20 bg-transparent select-none overflow-hidden"
      style={{ isolation: "isolate" }}
    >
      <style>{`
        .${scopeClass} { cursor: grab; }
        .${scopeClass}[data-drag="1"] { cursor: grabbing; }
        .${scopeClass} .${scopeClass}-shell {
          transition: opacity 0.45s ease, transform 0.7s cubic-bezier(0.16, 0.84, 0.24, 1);
          cursor: none;
        }
        @media (hover: none) and (pointer: coarse) {
          .${scopeClass} .${scopeClass}-shell { cursor: pointer; }
          .${scopeClass}-bubble { display: none; }
        }
        .${scopeClass}[data-drag="1"] .${scopeClass}-shell { cursor: grabbing; }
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
        .${scopeClass}-bubble { transition: transform 0.14s cubic-bezier(0.2, 0.7, 0.3, 1); }
        .${scopeClass}-pill {
          transition: opacity 0.22s ease, transform 0.32s cubic-bezier(0.16, 0.84, 0.24, 1);
          opacity: 0;
          transform: translate(-50%, -50%) scale(0.65);
        }
        .${scopeClass}-bubble[data-on="1"] .${scopeClass}-pill {
          opacity: 1;
          transform: translate(-50%, -50%) scale(1);
        }
      `}</style>

      {/* Main CMS Vertical Gallery Interactive Container */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        <div
          ref={stageRef}
          className={`${scopeClass} relative w-full h-[540px] sm:h-[630px] lg:h-[670px] overflow-hidden touch-pan-y`}
          tabIndex={0}
          role="region"
          aria-roledescription="vertical gallery"
          aria-label="How Certify Works Vertical Gallery"
          data-drag="0"
          data-hover="0"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerEnter={() => {
            simRef.current.hoverStage = true;
            engine.current.clearAuto();
          }}
          onPointerLeave={() => {
            simRef.current.hoverStage = false;
            setBubbleHover(false);
            engine.current.armAuto();
          }}
          onKeyDown={handleStageKeyDown}
        >
          {/* Floating Vertical Card Stack (with Parallax, Clip-Path Morph, & (1)..(4) Markers) */}
          {slots.map((slot) => {
            const itemIdx = wrapMod(slot, count);
            const slide = SLIDES[itemIdx];
            const marker = parenMarker(itemIdx);

            return (
              <div
                key={slot}
                ref={(el) => {
                  if (el) {
                    const part = <T extends HTMLElement>(name: string) =>
                      el.querySelector<T>(`[data-part="${name}"]`);
                    const mediaEl = part<HTMLElement>("media");
                    cardsMapRef.current.set(slot, {
                      box: el,
                      shell: part<HTMLDivElement>("shell")!,
                      media: mediaEl,
                      video: mediaEl && mediaEl.tagName === "VIDEO" ? (mediaEl as HTMLVideoElement) : null,
                      leftMarker: part<HTMLDivElement>("left"),
                      rightMarker: part<HTMLDivElement>("right"),
                    });
                  } else {
                    cardsMapRef.current.delete(slot);
                  }
                }}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: boxW,
                  height: boxH,
                  opacity: 0,
                  willChange: "transform",
                  pointerEvents: "none",
                }}
              >
                {/* Flanking Bottom-Right & Active Bottom-Left Index Markers */}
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

                {/* Clipped Interactive Shell */}
                <div
                  data-part="shell"
                  data-on="0"
                  role="button"
                  aria-label={`${slide.title} — ${slide.headline}`}
                  className={`${scopeClass}-shell`}
                  onPointerEnter={() => {
                    simRef.current.hoverSlot = slot;
                    if (bubbleTextRef.current) {
                      const isOn = cardsMapRef.current.get(slot)?.shell.dataset.on === "1";
                      bubbleTextRef.current.textContent = isOn ? "Expand" : "Focus";
                    }
                    setBubbleHover(true);
                  }}
                  onPointerLeave={() => {
                    if (simRef.current.hoverSlot === slot) simRef.current.hoverSlot = null;
                    setBubbleHover(false);
                  }}
                  onClick={() => {
                    if (!simRef.current.suppressClick) openLightboxForSlot(slot);
                  }}
                  style={{
                    position: "absolute",
                    inset: 0,
                    overflow: "hidden",
                    background: CARD_FILL,
                    clipPath: "inset(50% 50%)",
                    pointerEvents: "auto",
                    boxShadow: "0 24px 60px -16px rgba(0, 0, 0, 0.85)",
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
                        height: boxH * (1 + 0.32 * PARALLAX),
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
                        height: boxH * (1 + 0.32 * PARALLAX),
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

          {/* Left Desktop Editorial Index Stack */}
          {!isMobile && (
            <div aria-label="Slide index">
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
                  onClick={() => engine.current.goItem(idx)}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: sideInset,
                    height: 31,
                    display: "flex",
                    alignItems: "center",
                    opacity: 0,
                    maxWidth: `calc(${stackX}% - ${boxW / 2 + sideInset + 16}px)`,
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
                          fontSize: 21,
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
                          fontSize: 21,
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
            </div>
          )}

          {/* Bottom-Left Fixed Editorial Details & Step Controls (Desktop) */}
          {!isMobile && (
            <div
              className="absolute z-20 flex flex-col justify-end pointer-events-none"
              style={{
                left: sideInset,
                bottom: 24,
                width: `calc(${stackX}% - ${boxW / 2 + sideInset + 24}px)`,
              }}
            >
              <div className="h-[156px] flex items-end overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeDisplayIndex}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full"
                  >
                    <div className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#E6CAA4] mb-1.5">
                      {activeItem.number} / {padTwo(count)}
                    </div>
                    <h3 className="font-['Newsreader',Georgia,serif] text-[22px] lg:text-[25px] text-[#FEF5E5] font-normal leading-[1.18] mb-1.5">
                      {activeItem.headline}
                    </h3>
                    <p className="font-['Inter',sans-serif] text-[12.5px] text-zinc-400 leading-relaxed">
                      {activeItem.supporting}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-3 flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => engine.current.goAbsolute(Math.round(simRef.current.target) - 1)}
                  aria-label="Previous slide"
                  className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => engine.current.goAbsolute(Math.round(simRef.current.target) + 1)}
                  aria-label="Next slide"
                  className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500 ml-1">
                  Drag or click frame
                </span>
              </div>
            </div>
          )}

          {/* Floating Custom Cursor Pill ("Expand" / "Focus") */}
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

        {/* Clean Compact Mobile Caption & Controls Below Stack (< 768px) */}
        {isMobile && (
          <div className="mt-4 text-center px-2">
            <div className="h-[118px] flex items-start justify-center overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeDisplayIndex}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="w-full"
                >
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#E6CAA4] mb-1">
                    {activeItem.eyebrow} / {activeItem.number} — {padTwo(count)}
                  </div>
                  <h3 className="font-['Newsreader',Georgia,serif] text-xl text-[#FEF5E5] font-normal leading-snug mb-1">
                    {activeItem.headline}
                  </h3>
                  <p className="font-['Inter',sans-serif] text-xs text-zinc-400 leading-relaxed">
                    {activeItem.supporting}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="mt-2 flex items-center justify-center gap-2">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => engine.current.goItem(idx)}
                  aria-label={`Jump to ${s.title}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    activeDisplayIndex === idx ? "w-6 bg-[#E6CAA4]" : "w-1.5 bg-white/25"
                  }`}
                />
              ))}
            </div>
          </div>
        )}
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
                onClose={handleLightboxClose}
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
  const targetW = Math.min(viewport.w * (narrow ? 0.92 : 0.72), viewport.h * 0.62 * FOCUS_RATIO);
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
          background: CARD_FILL,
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
