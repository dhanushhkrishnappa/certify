import React, { useState } from "react";
import { motion, AnimatePresence, LayoutGroup, MotionConfig } from "motion/react";
import { ChevronDown } from "lucide-react";
import { SpotlightCard } from "../common/SpotlightCard.js";
import { GmailLogoSvg } from "../common/BrandMailIcons.js";

export interface FaqItem {
  id: string;
  number: string;
  category: "learning" | "security" | "platform";
  question: string;
  answer: string;
}

const FAQ_FILTERS: { id: "all" | FaqItem["category"]; label: string }[] = [
  { id: "all", label: "All" },
  { id: "learning", label: "Learning & AI" },
  { id: "security", label: "Security & Credentials" },
  { id: "platform", label: "Workflow & Licensing" },
];

const CERTIFY_FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-01",
    number: "01",
    category: "learning",
    question: "How does the Socratic dialogue method evaluate engineering competence?",
    answer:
      "Guided questions probe why you chose an approach and introduce unexpected edge cases, evaluating reasoning against defined criteria rather than memorized answers.",
  },
  {
    id: "faq-02",
    number: "02",
    category: "learning",
    question: "How does the Oral AI Viva Defense work?",
    answer:
      "Students defend their solutions in a voice conversation with follow-up questions that test independent technical reasoning rather than accent or speaking style.",
  },
  {
    id: "faq-03",
    number: "03",
    category: "security",
    question: "How is code execution verified for safety and consistency?",
    answer:
      "Submissions run inside isolated environments with controlled permissions, timeouts, and predefined test cases so untrusted code never runs on the main server.",
  },
  {
    id: "faq-04",
    number: "04",
    category: "security",
    question: "What evidence is made available to employers and academic institutions?",
    answer:
      "Verified credentials link the completed course, outcomes, assessment results, practical evaluations, and date via a unique ID—shared only with student permission.",
  },
  {
    id: "faq-05",
    number: "05",
    category: "security",
    question: "What cryptographic methods protect the issued credentials?",
    answer:
      "Unique credential IDs, tamper-evident hashes, and authorized CERTIFY digital signatures verify authenticity, with support for invalidating credentials when required.",
  },
  {
    id: "faq-06",
    number: "06",
    category: "learning",
    question: "What role does Bayesian Knowledge Tracing (BKT) play in learning?",
    answer:
      "BKT updates concept-level mastery estimates after each attempt—accounting for guesses and slips—to guide targeted practice instead of relying on one course score.",
  },
  {
    id: "faq-07",
    number: "07",
    category: "platform",
    question: "What is the required workflow to access the AI Learning Studio?",
    answer:
      "Sign in, enroll, complete a baseline check, and progress through modules, multi-level practice, and AI tutoring until eligible for final evaluation and certification.",
  },
  {
    id: "faq-08",
    number: "08",
    category: "platform",
    question: "Can academic departments or enterprises license the CERTIFY platform?",
    answer:
      "Academic departments and enterprises can leverage structured courses, evaluations, and progress reports, with institutional pilots and licensing options planned.",
  },
];

export const FaqSection: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<"all" | FaqItem["category"]>("all");
  const [openId, setOpenId] = useState<string | null>("faq-01");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const visibleItems =
    activeFilter === "all"
      ? CERTIFY_FAQ_ITEMS
      : CERTIFY_FAQ_ITEMS.filter((item) => item.category === activeFilter);

  const midpoint = Math.ceil(visibleItems.length / 2);
  const column1 = visibleItems.slice(0, midpoint);
  const column2 = visibleItems.slice(midpoint);

  const handleFilterChange = (nextFilter: "all" | FaqItem["category"]) => {
    setActiveFilter(nextFilter);
    const nextList =
      nextFilter === "all"
        ? CERTIFY_FAQ_ITEMS
        : CERTIFY_FAQ_ITEMS.filter((item) => item.category === nextFilter);
    if (nextList.length > 0 && !nextList.some((item) => item.id === openId)) {
      setOpenId(nextList[0].id);
    }
  };

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const renderCard = (item: FaqItem) => {
    const isOpen = openId === item.id;
    const isHovered = hoveredId === item.id;

    return (
      <motion.div
        key={item.id}
        layout="position"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{
          layout: { type: "spring", stiffness: 380, damping: 34 },
          opacity: { duration: 0.18 },
          y: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
        }}
        onMouseEnter={() => setHoveredId(item.id)}
        className={`relative rounded-xl border transition-colors duration-200 overflow-hidden ${
          isOpen
            ? "bg-[#141418] border-white/[0.15]"
            : "bg-[#111114]/85 border-white/[0.07] hover:border-white/[0.13]"
        }`}
      >
        {isHovered && !isOpen && (
          <motion.div
            layoutId="faq-hover-bg"
            transition={{ type: "spring", stiffness: 460, damping: 36 }}
            className="absolute inset-0 bg-white/[0.025] pointer-events-none"
            aria-hidden="true"
          />
        )}

        {isOpen && (
          <motion.span
            layoutId="faq-active-rail"
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="absolute left-0 top-3 bottom-3 w-[2px] rounded-full bg-[#E6CAA4]"
            aria-hidden="true"
          />
        )}

        <button
          type="button"
          onClick={() => toggleItem(item.id)}
          aria-expanded={isOpen}
          className="relative z-10 w-full px-4 py-3.5 text-left flex items-start justify-between gap-3 cursor-pointer focus:outline-none select-none"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`font-['Cormorant_Garamond',Georgia,serif] italic font-semibold text-[15px] leading-none pt-0.5 shrink-0 transition-colors duration-200 ${
                isOpen
                  ? "text-[#E6CAA4]"
                  : isHovered
                  ? "text-zinc-300"
                  : "text-zinc-600"
              }`}
            >
              {item.number}
            </span>

            <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[13.5px] font-medium tracking-[-0.01em] text-[#F5EFE6] leading-[1.38]">
              {item.question}
            </span>
          </div>

          <motion.span
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className={`shrink-0 mt-1 transition-colors duration-200 ${
              isOpen ? "text-[#E6CAA4]" : "text-zinc-500"
            }`}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="answer"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden relative z-10"
            >
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, delay: 0.03, ease: [0.16, 1, 0.3, 1] }}
                className="px-4 pb-3.5"
              >
                <div className="pt-2 pl-6 border-t border-white/[0.06] font-['Inter',sans-serif] text-[12.5px] text-zinc-300/85 leading-[1.6]">
                  {item.answer}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="faq"
        className="relative pt-20 sm:pt-28 pb-24 sm:pb-32 px-4 sm:px-6 lg:px-12 bg-transparent overflow-x-clip"
      >
        <div className="relative z-10 max-w-7xl mx-auto">
          {/* Editorial Section Header + Compact Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-12">
            <div className="text-left max-w-2xl">
              <h2 className="font-['Newsreader',Georgia,serif] text-3xl sm:text-5xl lg:text-[54px] text-[#FEF5E5] font-normal tracking-tight leading-[1.08]">
                Frequently Asked{" "}
                <span className="italic font-['Cormorant_Garamond',Georgia,serif] text-[#E6CAA4]">
                  Questions
                </span>
              </h2>
              <p className="font-['Inter',sans-serif] text-[13.5px] sm:text-[15px] text-zinc-400 mt-3 leading-relaxed">
                Authoritative details about CERTIFY&apos;s learning approach, AI-powered assessments, knowledge tracking, secure code execution, and verifiable certifications.
              </p>
            </div>

            {/* Sliding Filter Pills */}
            <div
              role="tablist"
              aria-label="Filter FAQ categories"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111114] border border-white/[0.08] self-start lg:self-end"
            >
              {FAQ_FILTERS.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleFilterChange(tab.id)}
                    className={`relative px-3 py-1.5 rounded-lg text-[11.5px] font-['Plus_Jakarta_Sans',sans-serif] font-medium transition-colors duration-200 cursor-pointer select-none ${
                      isActive ? "text-[#0B0B0E]" : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="faq-filter-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-[#EAE6DF]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Column Layout: Sticky Minimal Inquiry Card (Left) & Compact 2-Column FAQ Grid (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-start">
            {/* LEFT: Clean Minimal Inquiry Card */}
            <aside className="lg:col-span-4 lg:sticky lg:top-28 self-start">
              <SpotlightCard
                theme="dark"
                spotlightColor="#E6CAA4"
                intensity={0.08}
                borderGlow={0.32}
                spotlightSize={250}
                className="rounded-2xl p-6"
              >
                <div className="space-y-4">
                  <h3 className="font-['Newsreader',Georgia,serif] text-2xl sm:text-[27px] text-[#FEF5E5] font-normal leading-snug">
                    Academic &amp; Institutional{" "}
                    <span className="italic font-['Cormorant_Garamond',Georgia,serif] text-[#E6CAA4]">
                      Inquiries
                    </span>
                  </h3>

                  <p className="font-['Inter',sans-serif] text-[13px] text-zinc-400 leading-[1.68] font-normal">
                    For academic collaborations, faculty participation, institutional pilots, or technical enquiries, contact the CERTIFY team. We welcome suggestions from educators and institutions interested in improving how technical skills are taught, assessed, and verified.
                  </p>

                  <div className="pt-3 border-t border-white/[0.07]">
                    <a
                      href="mailto:contact@certify.edu?subject=Academic%20%26%20Institutional%20Inquiry"
                      className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white hover:bg-[#EAE6DF] text-[#0B0B0E] font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-[12.5px] tracking-wide transition-colors duration-150 cursor-pointer"
                    >
                      <GmailLogoSvg className="w-4 h-auto shrink-0" />
                      <span>Contact CERTIFY Team</span>
                    </a>
                  </div>
                </div>
              </SpotlightCard>
            </aside>

            {/* RIGHT: Compact 2 Independent Columns Matching Original Alignment */}
            <div className="lg:col-span-8">
              <LayoutGroup id="certify-faq-accordion">
                <div
                  className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start"
                  onMouseLeave={() => setHoveredId(null)}
                >
                  <div className="flex flex-col gap-3.5">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {column1.map(renderCard)}
                    </AnimatePresence>
                  </div>

                  <div className="flex flex-col gap-3.5">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {column2.map(renderCard)}
                    </AnimatePresence>
                  </div>
                </div>
              </LayoutGroup>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
};

export default FaqSection;
