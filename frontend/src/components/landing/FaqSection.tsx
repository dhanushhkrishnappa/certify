import React, { useState } from "react";
import { motion, AnimatePresence, LayoutGroup, MotionConfig } from "motion/react";
import { Mail, Plus, ArrowUpRight } from "lucide-react";
import { SpotlightCard } from "../common/SpotlightCard.js";

export interface FaqItem {
  id: string;
  number: string;
  category: "learning" | "security" | "platform";
  categoryLabel: string;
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
    categoryLabel: "Learning & AI",
    question: "How does the Socratic dialogue method evaluate engineering competence?",
    answer:
      "Instead of simply asking students to select the correct answer, CERTIFY uses guided questions to understand how they think. The AI tutor can ask why a particular approach was chosen, introduce unexpected situations, and ask students to explain their decisions. This helps evaluate their understanding, problem-solving ability, and reasoning rather than just their ability to memorize answers. Assessment is based on defined evaluation criteria, not just the final response.",
  },
  {
    id: "faq-02",
    number: "02",
    category: "learning",
    categoryLabel: "Learning & AI",
    question: "How does the Oral AI Viva Defense work?",
    answer:
      "Students explain their solutions and answer questions through a voice-based conversation with an AI tutor. The tutor can ask follow-up questions based on their responses, challenge assumptions, and introduce related problems to check their understanding. The goal is to determine whether students can independently explain and defend what they have learned. Evaluation should focus on technical knowledge and reasoning, not accent or speaking style.",
  },
  {
    id: "faq-03",
    number: "03",
    category: "security",
    categoryLabel: "Security & Execution",
    question: "How is code execution verified for safety and consistency?",
    answer:
      "Running code from students without proper protection can expose a system to security risks. CERTIFY is designed to execute submitted code in isolated environments with controlled permissions, execution time, and resource limits. Each assessment can use a predefined runtime, dependencies, and test cases so that submissions are evaluated consistently. Untrusted student code should never run directly on the main application server.",
  },
  {
    id: "faq-04",
    number: "04",
    category: "security",
    categoryLabel: "Credentials",
    question: "What evidence is made available to employers and academic institutions?",
    answer:
      "CERTIFY aims to provide more than a simple course-completion certificate. A verified credential can be linked to the course completed, learning outcomes, assessment results, practical evaluations, and the date of achievement. A unique credential ID and verification page can help institutions and employers confirm its authenticity. Personal learning records should only be shared with the student's permission.",
  },
  {
    id: "faq-05",
    number: "05",
    category: "security",
    categoryLabel: "Credentials",
    question: "What cryptographic methods protect the issued credentials?",
    answer:
      "CERTIFY's planned credential-verification system uses digital signatures and unique credential identifiers to help prevent forged certificates. A cryptographic hash can reveal whether credential data has been changed, while a digital signature helps verify that it was issued by an authorized CERTIFY signing key. Verification should also support invalidation of credentials when necessary. The exact cryptographic algorithms and credential standards will be documented as the implementation is finalized.",
  },
  {
    id: "faq-06",
    number: "06",
    category: "learning",
    categoryLabel: "Knowledge Tracing",
    question: "What role does Bayesian Knowledge Tracing (BKT) play in learning?",
    answer:
      "Bayesian Knowledge Tracing estimates how likely a student is to understand a particular concept based on their previous attempts. A correct or incorrect response updates this estimate while accounting for factors such as guessing and careless mistakes. Instead of treating the entire course as one score, CERTIFY can track mastery at the individual concept level. This helps identify topics that need more practice and guides the student's next learning steps. The estimate is a learning indicator, not absolute proof of mastery.",
  },
  {
    id: "faq-07",
    number: "07",
    category: "platform",
    categoryLabel: "Studio Workflow",
    question: "What is the required workflow to access the AI Learning Studio?",
    answer:
      "Students first sign in and enroll in an available course. They begin with a baseline assessment that helps identify their existing knowledge. They can then follow structured modules, practise questions at different difficulty levels, and use the AI tutor to understand difficult concepts. Their progress is tracked as they learn. Once they meet the required assessment criteria, they can attempt the final evaluation and become eligible for certification.",
  },
  {
    id: "faq-08",
    number: "08",
    category: "platform",
    categoryLabel: "Licensing",
    question: "Can academic departments or enterprises license the CERTIFY platform?",
    answer:
      "CERTIFY is being designed to support both individual learners and institutional learning programmes. Academic departments could use structured courses, assessments, and student progress reports to support their existing teaching process. Enterprises could use it to organize technical training and evaluate employee skills. Institutional pilots, course customization, and licensing options are part of the planned direction, with specific pricing and integration arrangements to be finalized.",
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

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="faq"
        className="relative pt-20 sm:pt-28 pb-24 sm:pb-32 px-4 sm:px-6 lg:px-12 bg-transparent overflow-x-clip"
      >
        <div className="relative z-10 max-w-7xl mx-auto">
          {/* Editorial Section Header + Interactive Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-14">
            <div className="text-left max-w-2xl">
              <h2 className="font-['Newsreader',Georgia,serif] text-3xl sm:text-5xl lg:text-[56px] text-[#FEF5E5] font-normal tracking-tight leading-[1.08]">
                Frequently Asked Questions
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 mt-3.5 leading-relaxed font-sans">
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
                    className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer select-none ${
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

          {/* 2-Column Layout: Minimal Sticky Inquiry Card (Left) & Fluid Accordion Stack (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* LEFT: Clean Minimal Inquiry Card */}
            <aside className="lg:col-span-4 lg:sticky lg:top-28 self-start">
              <SpotlightCard
                theme="dark"
                spotlightColor="#E6CAA4"
                intensity={0.08}
                borderGlow={0.32}
                spotlightSize={260}
                className="rounded-2xl p-6 sm:p-7"
              >
                <div className="space-y-4">
                  <h3 className="font-['Newsreader',Georgia,serif] text-2xl sm:text-[28px] text-[#FEF5E5] font-normal leading-snug">
                    Academic &amp; Institutional Inquiries
                  </h3>

                  <p className="text-[13.5px] sm:text-sm text-zinc-400 leading-relaxed font-sans font-normal">
                    For academic collaborations, faculty participation, institutional pilots, or technical enquiries, contact the CERTIFY team. We welcome suggestions from educators and institutions interested in improving how technical skills are taught, assessed, and verified.
                  </p>

                  <div className="pt-3 border-t border-white/[0.07]">
                    <a
                      href="mailto:contact@certify.edu?subject=Academic%20%26%20Institutional%20Inquiry"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white hover:bg-[#EAE6DF] text-[#0B0B0E] font-semibold text-[13px] transition-colors duration-150 cursor-pointer group/btn"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#0B0B0E]" />
                      <span>Contact CERTIFY Team</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-600 transition-transform duration-200 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                    </a>
                  </div>
                </div>
              </SpotlightCard>
            </aside>

            {/* RIGHT: Fluid Single-Column Editorial Accordion */}
            <div className="lg:col-span-8">
              <LayoutGroup id="certify-faq-accordion">
                <div
                  className="flex flex-col gap-3"
                  onMouseLeave={() => setHoveredId(null)}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    {visibleItems.map((item) => {
                      const isOpen = openId === item.id;
                      const isHovered = hoveredId === item.id;

                      return (
                        <motion.div
                          key={item.id}
                          layout="position"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{
                            layout: { type: "spring", stiffness: 360, damping: 32 },
                            opacity: { duration: 0.2 },
                            y: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
                          }}
                          onMouseEnter={() => setHoveredId(item.id)}
                          className={`relative rounded-2xl border transition-colors duration-200 overflow-hidden ${
                            isOpen
                              ? "bg-[#131317] border-white/[0.15]"
                              : "bg-[#111114]/85 border-white/[0.07] hover:border-white/[0.13]"
                          }`}
                        >
                          {/* Subtle shared hover tint gliding across closed items */}
                          {isHovered && !isOpen && (
                            <motion.div
                              layoutId="faq-hover-bg"
                              transition={{ type: "spring", stiffness: 450, damping: 36 }}
                              className="absolute inset-0 bg-white/[0.025] pointer-events-none"
                              aria-hidden="true"
                            />
                          )}

                          {/* Active vertical left indicator bar gliding smoothly between open cards */}
                          {isOpen && (
                            <motion.span
                              layoutId="faq-active-rail"
                              transition={{ type: "spring", stiffness: 380, damping: 32 }}
                              className="absolute left-0 top-4 bottom-4 w-[2.5px] rounded-full bg-[#E6CAA4]"
                              aria-hidden="true"
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => toggleItem(item.id)}
                            aria-expanded={isOpen}
                            className="relative z-10 w-full px-5 py-4.5 sm:px-6 sm:py-5 text-left flex items-start justify-between gap-4 cursor-pointer focus:outline-none select-none"
                          >
                            <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                              <span
                                className={`font-mono text-[11px] pt-1 shrink-0 transition-colors duration-200 ${
                                  isOpen
                                    ? "text-[#E6CAA4] font-semibold"
                                    : isHovered
                                    ? "text-zinc-300"
                                    : "text-zinc-600"
                                }`}
                              >
                                {item.number}
                              </span>

                              <div className="min-w-0">
                                <span className="font-['Plus_Jakarta_Sans',sans-serif] block text-[15px] sm:text-base font-medium text-[#FEF5E5] leading-snug">
                                  {item.question}
                                </span>
                                <span
                                  className={`block text-[11px] font-mono uppercase tracking-[0.14em] mt-1 transition-colors duration-200 ${
                                    isOpen ? "text-[#E6CAA4]/75" : "text-zinc-500"
                                  }`}
                                >
                                  {item.categoryLabel}
                                </span>
                              </div>
                            </div>

                            <motion.span
                              animate={{ rotate: isOpen ? 45 : 0 }}
                              transition={{ type: "spring", stiffness: 380, damping: 26 }}
                              className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors duration-200 ${
                                isOpen
                                  ? "bg-[#EAE6DF] border-transparent text-[#0B0B0E]"
                                  : "bg-white/[0.03] border-white/[0.08] text-zinc-400"
                              }`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </motion.span>
                          </button>

                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                key="answer"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                                className="overflow-hidden relative z-10"
                              >
                                <motion.div
                                  initial={{ opacity: 0, y: 6 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{ duration: 0.22, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                                  className="px-5 pb-5 sm:px-6 sm:pb-6 pl-12 sm:pl-14"
                                >
                                  <div className="pt-3 border-t border-white/[0.06] text-[13.5px] sm:text-[14.5px] text-zinc-300/90 leading-relaxed font-sans">
                                    {item.answer}
                                  </div>
                                </motion.div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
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
