import React, { useRef, useEffect, useState, useCallback } from "react";
import "./AccordionGallery.css";

export interface AccordionGalleryItem {
  id?: string;
  image: string;
  fallbackImage?: string;
  label?: string;
  sublabel?: string;
  quote?: string;
  number?: string;
  link?: string;
  alt?: string;
}

export interface AccordionGalleryProps {
  items?: AccordionGalleryItem[];
  defaultIndex?: number;
  accentColor?: string;
  overlayColor?: string;
  textColor?: string;
  height?: number;
  gap?: number;
  radius?: number;
  stretch?: number;
  expandRatio?: number;
  orientation?: "auto" | "horizontal" | "vertical";
  duration?: number;
  trigger?: "hover" | "click";
  showLabels?: boolean;
  showCount?: boolean;
  ctaLabel?: string;
  autoPlay?: boolean;
  autoPlayInterval?: number;
  shade?: number;
  className?: string;
}

export const CERTIFY_PILLARS: AccordionGalleryItem[] = [
  {
    id: "01",
    number: "01",
    image: "/pillars/pillar-01-ai-guided.webp",
    fallbackImage: "/pillars/pillar-01-ai-guided.jpg",
    label: "AI-Guided Learning",
    sublabel: "Socratic Inquiry · Adaptive Dialogue",
    quote:
      "Instead of feeding static answers, the AI tutor probes your reasoning, introduces edge cases, and challenges every decision.",
    link: "#courses",
    alt: "AI-Guided Learning with interactive Socratic dialogue",
  },
  {
    id: "02",
    number: "02",
    image: "/pillars/pillar-02-adaptive.webp",
    fallbackImage: "/pillars/pillar-02-adaptive.jpg",
    label: "Adaptive Progress",
    sublabel: "Bayesian Tracing · Concept Mastery",
    quote:
      "Your learning path adapts continuously around what you have mastered—routing practice straight to conceptual gaps.",
    link: "#courses",
    alt: "Adaptive Progress evolving dynamically with concept mastery",
  },
  {
    id: "03",
    number: "03",
    image: "/pillars/pillar-03-chapter-assessment.webp",
    fallbackImage: "/pillars/pillar-03-chapter-assessment.jpg",
    label: "Chapter Assessment",
    sublabel: "Rubric Checks · Milestone Verification",
    quote:
      "Every milestone is evaluated against structured engineering criteria before advancing, turning passive study into proof.",
    link: "#courses",
    alt: "Chapter Assessment measuring understanding through interactive checks",
  },
  {
    id: "04",
    number: "04",
    image: "/pillars/pillar-04-practical-demo.webp",
    fallbackImage: "/pillars/pillar-04-practical-demo.jpg",
    label: "Practical Demonstration",
    sublabel: "Isolated Sandboxes · Live Execution",
    quote:
      "Write, trace, and defend real code inside isolated execution runtimes evaluated against predefined test suites.",
    link: "#courses",
    alt: "Practical Demonstration applying skills in hands-on tasks",
  },
  {
    id: "05",
    number: "05",
    image: "/pillars/pillar-05-evidence-trail.webp",
    fallbackImage: "/pillars/pillar-05-evidence-trail.jpg",
    label: "Evidence Trail",
    sublabel: "Assessment Record · Auditable Proof",
    quote:
      "Code submissions, oral defense transcripts, and milestone results compile automatically into one coherent evidence trail.",
    link: "#courses",
    alt: "Evidence Trail compiling an authentic record of learning",
  },
  {
    id: "06",
    number: "06",
    image: "/pillars/pillar-06-verified-credential.webp",
    fallbackImage: "/pillars/pillar-06-verified-credential.jpg",
    label: "Verified Credential",
    sublabel: "Digital Signature · Employer-Ready",
    quote:
      "Earn a tamper-evident credential tied directly to your verified assessment evidence and unique verification ID.",
    link: "#courses",
    alt: "Verified Credential determined from accumulated proof",
  },
];

const clampIndex = (index: number, length: number) =>
  length <= 0 ? 0 : Math.min(Math.max(index, 0), length - 1);

const padTwo = (value: number) => String(value).padStart(2, "0");

export const AccordionGallery: React.FC<AccordionGalleryProps> = ({
  items = CERTIFY_PILLARS,
  defaultIndex = 0,
  accentColor = "#E6CAA4",
  textColor = "#FEF5E5",
  height = 460,
  gap = 10,
  radius = 18,
  stretch,
  expandRatio = 0.48,
  orientation = "auto",
  duration = 0.65,
  trigger = "hover",
  showLabels = true,
  showCount = true,
  ctaLabel = "Explore",
  autoPlay = true,
  autoPlayInterval = 5200,
  shade = 0.84,
  className = "",
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const count = items.length;
  const [active, setActive] = useState(() => clampIndex(defaultIndex, count));
  const [bounds, setBounds] = useState({ w: 1120, h: height });
  const [isPointerInside, setIsPointerInside] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabActive, setIsTabActive] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Convert legacy expandRatio to exact Framer Expand Accordion flex-grow stretch factor
  const effectiveStretch =
    stretch ?? (count > 1 ? Math.max(2.2, (expandRatio * (count - 1)) / (1 - Math.min(0.85, expandRatio))) : 4);

  const isVertical =
    orientation === "vertical" || (orientation === "auto" && bounds.w < 640);

  // Track container dimensions so expanded text width never reflows or squishes mid-transition
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const updateSize = () => {
      setBounds({ w: el.clientWidth, h: el.clientHeight });
    };
    updateSize();

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track viewport intersection, tab focus, and reduced-motion preference
  useEffect(() => {
    const el = rootRef.current;
    let io: IntersectionObserver | null = null;

    if (el && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            setIsVisible(entry.isIntersecting);
          }
        },
        { threshold: 0.1 }
      );
      io.observe(el);
    }

    const onVisibility = () => {
      setIsTabActive(document.visibilityState !== "hidden");
    };
    if (typeof document !== "undefined") {
      onVisibility();
      document.addEventListener("visibilitychange", onVisibility);
    }

    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    const updateMotion = () => setReducedMotion(Boolean(mq?.matches));
    updateMotion();
    mq?.addEventListener?.("change", updateMotion);

    return () => {
      io?.disconnect();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
      mq?.removeEventListener?.("change", updateMotion);
    };
  }, []);

  // Gentle pause-on-hover autoplay cycling when component is visible
  useEffect(() => {
    if (!autoPlay || count <= 1 || !isVisible || !isTabActive || reducedMotion || isPointerInside) {
      return;
    }

    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, Math.max(2000, autoPlayInterval));

    return () => window.clearInterval(timer);
  }, [autoPlay, autoPlayInterval, count, isVisible, isTabActive, reducedMotion, isPointerInside]);

  const activateCard = useCallback(
    (index: number) => {
      setActive(clampIndex(index, count));
    },
    [count]
  );

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLDivElement>) => {
    const nextKey = isVertical ? "ArrowDown" : "ArrowRight";
    const prevKey = isVertical ? "ArrowUp" : "ArrowLeft";

    if (e.key === nextKey) {
      e.preventDefault();
      const target = (index + 1) % count;
      activateCard(target);
      const tiles = rootRef.current?.querySelectorAll<HTMLElement>("[data-ea-tile]");
      tiles?.[target]?.focus();
    } else if (e.key === prevKey) {
      e.preventDefault();
      const target = (index - 1 + count) % count;
      activateCard(target);
      const tiles = rootRef.current?.querySelectorAll<HTMLElement>("[data-ea-tile]");
      tiles?.[target]?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activateCard(index);
    }
  };

  // Pre-calculate exact expanded panel width (E) matching Framer Expand Accordion
  const axisTotal = isVertical ? bounds.h : bounds.w;
  const usableAxis = Math.max(0, axisTotal - gap * Math.max(0, count - 1));
  const expandedAxisWidth =
    count > 0 ? (usableAxis * effectiveStretch) / (effectiveStretch + Math.max(0, count - 1)) : usableAxis;
  const textBoxWidth = isVertical ? bounds.w : Math.max(260, expandedAxisWidth);

  const speed = reducedMotion ? 0 : duration;
  const curve = "cubic-bezier(0.65, 0.05, 0.2, 1)";
  const revealDelay = speed * 0.42;
  const exitSpeed = speed * 0.35;

  return (
    <div
      ref={rootRef}
      role="list"
      aria-label="Six Pillars of Defensible Understanding Accordion Gallery"
      onPointerEnter={() => setIsPointerInside(true)}
      onPointerLeave={() => setIsPointerInside(false)}
      className={`expand-accordion${isVertical ? " expand-accordion--vertical" : ""}${
        className ? ` ${className}` : ""
      }`}
      style={
        {
          "--ea-accent": accentColor,
          "--ea-ink": textColor,
          "--ea-gap": `${gap}px`,
          "--ea-radius": `${radius}px`,
          "--ea-speed": `${speed}s`,
          height: isVertical ? `${Math.round(height * 1.48)}px` : `${height}px`,
        } as React.CSSProperties
      }
    >
      {items.map((item, idx) => {
        const isActive = idx === active;
        const numberStr = item.number || padTwo(idx + 1);
        const totalStr = padTwo(count);
        const hasLink = isActive && Boolean(item.link);
        const statement = item.quote || item.sublabel || "";

        const staggeredReveal = (step: number, offsetY = 14): React.CSSProperties => ({
          opacity: isActive ? 1 : 0,
          transform: isActive ? "translateY(0)" : `translateY(${offsetY}px)`,
          filter: isActive ? "blur(0px)" : "blur(6px)",
          transition: isActive
            ? `opacity ${speed * 0.7}s ease ${revealDelay + step * 0.07}s, transform ${
                speed * 0.8
              }s ${curve} ${revealDelay + step * 0.07}s, filter ${speed * 0.7}s ease ${
                revealDelay + step * 0.07
              }s`
            : `opacity ${exitSpeed}s ease, transform ${exitSpeed}s ease, filter ${exitSpeed}s ease`,
        });

        return (
          <div
            key={item.id || idx}
            role="listitem"
            tabIndex={0}
            data-ea-tile
            aria-expanded={isActive}
            aria-label={`${numberStr} - ${item.label || ""}`}
            onPointerEnter={(e) => {
              if (trigger === "hover" && e.pointerType === "mouse") {
                activateCard(idx);
              }
            }}
            onClick={() => activateCard(idx)}
            onFocus={() => activateCard(idx)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className={`ea-tile${isActive ? " ea-tile--active" : ""}`}
            style={{
              flexGrow: isActive ? effectiveStretch : 1,
            }}
          >
            {/* Full-Bleed Background Media */}
            <picture>
              <source srcSet={item.image} type="image/webp" />
              <img
                src={item.fallbackImage || item.image}
                alt={item.alt || item.label || ""}
                draggable={false}
                loading="lazy"
                decoding="async"
                className="ea-pic"
              />
            </picture>

            {/* Atmospheric Multi-Stop Shade Overlay */}
            <div
              className="ea-shade"
              aria-hidden="true"
              style={{
                background: `linear-gradient(180deg, rgba(10,10,14,0.28) 0%, rgba(10,10,14,0) 24%, rgba(10,10,14,0.06) 44%, rgba(10,10,14,${shade}) 100%)`,
                opacity: isActive ? 1 : 0.78,
              }}
            />

            {/* Top-Right Morphing Pill (+ <-> Explore ↗) */}
            <a
              href={hasLink ? item.link : undefined}
              tabIndex={hasLink ? 0 : -1}
              aria-hidden={!hasLink}
              aria-label={hasLink ? `${ctaLabel} — ${item.label || ""}` : undefined}
              onClick={(e) => {
                e.stopPropagation();
                if (!hasLink) {
                  e.preventDefault();
                  activateCard(idx);
                }
              }}
              onKeyDown={(e) => e.stopPropagation()}
              className="ea-pill"
              style={{
                padding: isActive ? "0 4px 0 14px" : "4px",
                cursor: hasLink ? "pointer" : "inherit",
              }}
            >
              <span
                className="ea-pill__label"
                style={{
                  maxWidth: isActive ? 140 : 0,
                  marginRight: isActive ? 10 : 0,
                  opacity: isActive ? 1 : 0,
                }}
              >
                {ctaLabel}
              </span>

              <span
                className="ea-knob"
                style={{
                  background: isActive ? accentColor : "transparent",
                  color: isActive ? "#0B0B0E" : textColor,
                }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <g
                    style={{
                      transformOrigin: "12px 12px",
                      transform: isActive ? "rotate(-45deg)" : "none",
                      transition: `transform ${speed * 0.6}s ${curve}`,
                    }}
                  >
                    <path
                      d="M12 7v10"
                      style={{
                        opacity: isActive ? 0 : 1,
                        transition: `opacity ${speed * 0.3}s ease`,
                      }}
                    />
                    <path d="M7 12h10" />
                    <path
                      d="M13.5 8.5L17 12l-3.5 3.5"
                      style={{
                        opacity: isActive ? 1 : 0,
                        transition: `opacity ${speed * 0.3}s ease ${isActive ? speed * 0.25 : 0}s`,
                      }}
                    />
                  </g>
                </svg>
              </span>
            </a>

            {/* Collapsed Strip Chrome: Top-Left Number & Bottom-Left Title */}
            {showCount && (
              <div
                aria-hidden="true"
                className="font-mono text-xs tabular-nums pointer-events-none"
                style={{
                  position: "absolute",
                  top: 18,
                  left: 14,
                  color: textColor,
                  opacity: isActive ? 0 : 0.88,
                  transition: isActive
                    ? `opacity ${exitSpeed}s ease`
                    : `opacity ${speed * 0.6}s ease ${speed * 0.4}s`,
                }}
              >
                {numberStr}
              </div>
            )}

            {showLabels && item.label && (
              <div
                aria-hidden="true"
                className="font-['Plus_Jakarta_Sans',sans-serif] text-[13px] font-semibold pointer-events-none truncate"
                style={{
                  position: "absolute",
                  left: 14,
                  bottom: 16,
                  maxWidth: "calc(100% - 28px)",
                  color: textColor,
                  opacity: isActive ? 0 : 0.94,
                  textShadow: "0 1px 10px rgba(0,0,0,0.85)",
                  transition: isActive
                    ? `opacity ${exitSpeed}s ease`
                    : `opacity ${speed * 0.6}s ease ${speed * 0.4}s`,
                }}
              >
                {item.label}
              </div>
            )}

            {/* Expanded Card Content Layer (Fixed Width = textBoxWidth so text never wraps mid-slide) */}
            {showLabels && (
              <div
                aria-hidden={!isActive}
                style={{
                  position: "absolute",
                  left: 0,
                  bottom: 0,
                  width: textBoxWidth,
                  padding: "0 22px 22px",
                  boxSizing: "border-box",
                  color: textColor,
                  pointerEvents: "none",
                  zIndex: 3,
                }}
              >
                {statement && (
                  <p
                    className="font-['Newsreader',Georgia,serif] text-lg sm:text-[21px] leading-[1.35] font-normal m-0"
                    style={{
                      ...staggeredReveal(1, 14),
                      textWrap: "pretty",
                      textShadow: "0 2px 16px rgba(0,0,0,0.75)",
                    }}
                  >
                    {statement}
                  </p>
                )}

                <div
                  style={{
                    ...staggeredReveal(2, 12),
                    marginTop: 16,
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div className="min-w-0 font-['Plus_Jakarta_Sans',sans-serif]">
                    <div
                      style={{
                        width: isActive ? 24 : 0,
                        height: 2,
                        borderRadius: 2,
                        background: accentColor,
                        marginBottom: 9,
                        transition: `width ${speed * 0.8}s ${curve} ${revealDelay + 0.16}s`,
                      }}
                    />
                    <div className="text-[14px] font-semibold tracking-tight text-[#FEF5E5]">
                      {item.label}
                    </div>
                    {item.sublabel && (
                      <div className="text-[12px] text-[#CFC2B4]/85 mt-0.5">
                        {item.sublabel}
                      </div>
                    )}
                  </div>

                  {showCount && (
                    <div className="font-mono text-xs tabular-nums whitespace-nowrap text-[#FEF5E5]/75">
                      {numberStr} / {totalStr}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default AccordionGallery;
