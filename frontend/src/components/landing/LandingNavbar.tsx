import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";

interface LandingNavbarProps {
  onExploreCourses: () => void;
  onSignIn: () => void;
  onRegister?: () => void;
  onContactClick?: () => void;
}

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  onExploreCourses,
  onSignIn,
  onRegister,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [menuOrigin, setMenuOrigin] = useState<{ top: number; left: number; size: number }>({
    top: 20,
    left: 24,
    size: 48,
  });

  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // Scroll listener (keeps navbar completely transparent)
  useEffect(() => {
    const handleScroll = () => {
      const isScrolled = window.scrollY > 30;
      setScrolled(isScrolled);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleOpenMenu = () => {
    if (menuButtonRef.current) {
      const rect = menuButtonRef.current.getBoundingClientRect();
      setMenuOrigin({
        top: rect.top,
        left: rect.left,
        size: rect.width || 48,
      });
    }
    setSideMenuOpen(true);
  };

  const sideMenuItems = [
    { label: "About", href: "#manifesto" },
    { label: "How It Works", href: "#how-it-works" },
    { label: "Courses", href: "#courses", onClick: onExploreCourses },
    { label: "FAQ", href: "#faq" },
  ];

  // Close expanding side menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sideMenuOpen) {
        setSideMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sideMenuOpen]);

  return (
    <>
      {/* Completely Transparent Top Header - No Division, Floating Controls */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 bg-transparent transition-all duration-300 ease-out px-4 sm:px-6 lg:px-8 pointer-events-none ${
          scrolled ? "py-3 sm:py-4" : "py-4 sm:py-5"
        }`}
      >
        <div className="w-full flex items-center justify-between relative">
          {/* Left: Expanding Menu Circular Shape + Certify Logo (Aligned to extreme left) */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0 pointer-events-auto">
            {/* Dark Black Circular Burger Menu Button with 3 White Horizontal Lines */}
            <button
              ref={menuButtonRef}
              onClick={handleOpenMenu}
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-black hover:bg-neutral-900 border border-white/15 hover:border-white/25 shadow-lg shadow-black/60 flex flex-col items-center justify-center gap-[4.5px] transition-all duration-200 active:scale-95 cursor-pointer group shrink-0"
              aria-label="Open expanding side menu"
            >
              <span className="w-5 h-[2px] bg-white rounded-full transition-transform duration-200 group-hover:scale-x-110" />
              <span className="w-5 h-[2px] bg-white rounded-full transition-transform duration-200 group-hover:scale-x-110" />
              <span className="w-5 h-[2px] bg-white rounded-full transition-transform duration-200 group-hover:scale-x-110" />
            </button>

            {/* Brand Logo Wordmark */}
            <a
              href="#"
              className="flex items-center cursor-pointer select-none group"
              aria-label="Certify Home"
            >
              <img
                src="/certify-logo.webp"
                alt="Certify"
                fetchPriority="high"
                decoding="async"
                className="h-[30px] sm:h-[38px] w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </a>
          </div>

          {/* Right: Flat Sign In & Register Buttons adjusted to theme (Extreme Right) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 pointer-events-auto">
            {/* Flat Sign In Button */}
            <button
              onClick={onSignIn}
              className="h-[38px] sm:h-[40px] px-4 sm:px-5 inline-flex items-center justify-center rounded-full text-[13.5px] sm:text-[14px] font-medium text-[#D1D5DB] hover:text-[#FEF5E5] hover:bg-white/[0.08] transition-colors cursor-pointer select-none shrink-0"
            >
              Sign In
            </button>

            {/* Flat Register Button */}
            <button
              onClick={onRegister || onSignIn}
              className="h-[38px] sm:h-[40px] px-4 sm:px-5 inline-flex items-center justify-center gap-1.5 rounded-full text-[13.5px] sm:text-[14px] font-medium text-[#FEF5E5] bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 hover:border-white/25 transition-all cursor-pointer select-none shrink-0 active:scale-95 group"
            >
              <span>Register</span>
              <span className="text-[13px] opacity-80 group-hover:translate-x-0.5 transition-transform text-[#E6CAA4]">
                →
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Expanding Side Menu - Grows directly from the Menu Button */}
      <AnimatePresence>
        {sideMenuOpen && (
          <>
            {/* Backdrop Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setSideMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 cursor-pointer"
              aria-hidden="true"
            />

            {/* Expanding Side Menu Card */}
            <motion.div
              initial={{
                opacity: 0,
                scale: 0.25,
                borderRadius: 28,
              }}
              animate={{
                opacity: 1,
                scale: 1,
                borderRadius: 20,
              }}
              exit={{
                opacity: 0,
                scale: 0.25,
                borderRadius: 28,
              }}
              transition={{
                type: "spring",
                damping: 26,
                stiffness: 320,
                mass: 0.75,
              }}
              style={{
                top: `${menuOrigin.top}px`,
                left: `${menuOrigin.left}px`,
                transformOrigin: `${menuOrigin.size / 2}px ${menuOrigin.size / 2}px`,
              }}
              className="fixed z-50 w-[260px] sm:w-[276px] max-w-[calc(100vw-32px)] bg-[#111111] border border-white/[0.08] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.9)] p-4 flex flex-col gap-3 text-neutral-100 overflow-hidden"
              role="dialog"
              aria-modal="true"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, delay: 0.05 }}
                className="flex flex-col gap-3"
              >
                {/* Compact Header */}
                <div className="flex items-center justify-between px-2 pt-0.5">
                  <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                    Menu
                  </span>

                  <button
                    onClick={() => setSideMenuOpen(false)}
                    className="w-7 h-7 rounded-full bg-white/[0.06] text-neutral-300 border border-white/[0.08] flex items-center justify-center hover:bg-white/[0.12] hover:text-white transition-colors duration-150 active:scale-95 cursor-pointer"
                    aria-label="Close menu"
                  >
                    <span className="text-xs leading-none">✕</span>
                  </button>
                </div>

                {/* Minimal Navigation Links */}
                <ul className="flex flex-col gap-0.5">
                  {sideMenuItems.map((item, index) => (
                    <motion.li
                      key={item.label}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.06 + index * 0.03, duration: 0.18 }}
                    >
                      <a
                        href={item.href}
                        onClick={(e) => {
                          if (item.onClick) {
                            e.preventDefault();
                            item.onClick();
                          }
                          setSideMenuOpen(false);
                        }}
                        className="flex items-center justify-between px-3 py-2 rounded-xl font-['Plus_Jakarta_Sans',sans-serif] text-[14px] font-medium text-neutral-200 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <span>{item.label}</span>
                      </a>
                    </motion.li>
                  ))}
                </ul>

                {/* Compact Auth Actions */}
                <div className="pt-2.5 border-t border-white/[0.08] flex items-center gap-2 font-['Plus_Jakarta_Sans',sans-serif]">
                  <button
                    onClick={() => {
                      onSignIn();
                      setSideMenuOpen(false);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-[12px] font-medium text-neutral-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => {
                      (onRegister || onSignIn)();
                      setSideMenuOpen(false);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-[12px] font-semibold bg-white text-[#111111] hover:bg-neutral-200 transition-colors cursor-pointer"
                  >
                    Get Started
                  </button>
                </div>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default LandingNavbar;
