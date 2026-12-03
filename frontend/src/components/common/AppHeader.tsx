import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowUpRight, Bell, CheckCircle2, Moon, Search, Sparkles, Sun, X } from "lucide-react";
import type { User } from "../../types/index.js";
import { UserProfileCard } from "./UserProfileCard.js";
import { UserAvatar } from "./UserAvatar.js";
import { useTheme } from "../../context/ThemeContext.js";
import { SquishSwitch } from "./SquishSwitch.js";

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  user: User | null;
  searchValue?: string;
  onSearch?: (query: string) => void;
  breadcrumbs?: Array<{ label: string; onClick?: () => void }>;
  hideGreeting?: boolean;
  hideSearch?: boolean;
  onNavigate?: (view: string) => void;
  onLogout?: () => void;
  showThemeToggle?: boolean;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  subtitle,
  user,
  searchValue,
  onSearch,
  breadcrumbs,
  hideGreeting = false,
  hideSearch = false,
  onNavigate,
  onLogout,
  showThemeToggle = false,
}) => {
  const [internalSearchQuery, setInternalSearchQuery] = useState("");
  const searchQuery = searchValue !== undefined ? searchValue : internalSearchQuery;
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [bellRingTick, setBellRingTick] = useState(0);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const [isProfileHovered, setIsProfileHovered] = useState(false);
  const profileCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (hideSearch) return;
    const handleGlobalKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !isInput)) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleGlobalKey);
    return () => document.removeEventListener("keydown", handleGlobalKey);
  }, [hideSearch]);

  useEffect(() => {
    if (!showNotifications) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(event.target as Node)
      ) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowNotifications(false);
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
  }, [showNotifications]);

  const handleProfileEnter = () => {
    if (profileCloseTimeoutRef.current) {
      clearTimeout(profileCloseTimeoutRef.current);
      profileCloseTimeoutRef.current = null;
    }
    setIsProfileHovered(true);
  };

  const handleProfileLeave = () => {
    profileCloseTimeoutRef.current = setTimeout(() => {
      setIsProfileHovered(false);
    }, 240);
  };

  const { isLight, toggleTheme } = useTheme();
  const displayName = user?.fullName || (user?.email ? user.email.split("@")[0] : "Learner");
  const greeting = getTimeGreeting();

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (searchValue === undefined) {
      setInternalSearchQuery(val);
    }
    onSearch?.(val);
  };

  const handleClearSearch = () => {
    if (searchValue === undefined) {
      setInternalSearchQuery("");
    }
    onSearch?.("");
    searchInputRef.current?.focus();
  };

  return (
    <header
      className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 select-none transition-colors duration-300"
      data-purpose="top-navigation-bar"
    >
      {/* Editorial Greeting / Breadcrumb / Page Title */}
      {!hideGreeting && (
        <div className="min-w-0">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav
              className={`flex items-center space-x-2 font-mono text-[11px] uppercase tracking-[0.14em] mb-1.5 transition-colors duration-300 ${
                isLight ? "text-purple-950/60" : "text-zinc-400"
              }`}
            >
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="opacity-50">/</span>}
                  {crumb.onClick ? (
                    <button
                      onClick={crumb.onClick}
                      className={`hover:opacity-100 transition-opacity cursor-pointer ${
                        isLight ? "text-purple-950 font-medium" : "hover:text-white"
                      }`}
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span className={`font-semibold ${isLight ? "text-purple-950" : "text-[#E6CAA4]"}`}>
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          )}

          {title ? (
            <h1
              className={`font-['Newsreader',Georgia,serif] text-3xl lg:text-[36px] font-normal tracking-[-0.02em] leading-[1.12] transition-colors duration-300 ${
                isLight ? "text-slate-900" : "text-[#FEF5E5]"
              }`}
            >
              {title}
            </h1>
          ) : (
            <h1
              className={`font-['Newsreader',Georgia,serif] text-2xl sm:text-[31px] font-normal tracking-[-0.015em] leading-[1.15] transition-colors duration-300 ${
                isLight ? "text-slate-900" : "text-[#FEF5E5]"
              }`}
            >
              {greeting},{" "}
              <span
                className={`italic font-['Cormorant_Garamond',Georgia,serif] font-semibold tracking-normal ${
                  isLight ? "text-[#4C1D95]" : "text-[#E6CAA4]"
                }`}
              >
                {displayName}
              </span>
            </h1>
          )}

          <p
            className={`font-['Inter',sans-serif] text-[12.5px] mt-1 transition-colors duration-300 ${
              isLight ? "text-slate-700/85" : "text-zinc-400"
            }`}
          >
            {subtitle || "Keep learning. Real understanding creates real opportunities."}
          </p>
        </div>
      )}

      {/* Alive Interactive Search Bar */}
      {!hideSearch ? (
        <div className={`flex-1 ${hideGreeting ? "max-w-xl" : "max-w-md mx-2"}`}>
          <div
            onClick={() => searchInputRef.current?.focus()}
            className={`group relative flex items-center h-10 rounded-2xl border backdrop-blur-md transition-all duration-300 cursor-text ${
              isSearchFocused
                ? isLight
                  ? "bg-white border-[#5B4DF0]/45 ring-[3px] ring-[#5B4DF0]/12 shadow-[0_10px_28px_-14px_rgba(91,77,240,0.3)]"
                  : "bg-[#17171D] border-[#E6CAA4]/35 ring-[3px] ring-[#E6CAA4]/10 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.85)]"
                : isLight
                  ? "bg-white/75 hover:bg-white/95 border-black/[0.08] hover:border-black/[0.14] shadow-[0_4px_16px_-10px_rgba(15,23,42,0.12)]"
                  : "bg-[#111116]/90 hover:bg-[#15151B] border-white/[0.08] hover:border-white/[0.16] shadow-[0_8px_24px_-16px_rgba(0,0,0,0.75)]"
            }`}
          >
            <motion.span
              animate={{
                scale: isSearchFocused ? 1.08 : 1,
                rotate: isSearchFocused ? -6 : 0,
              }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className={`pl-3.5 pr-2.5 flex items-center pointer-events-none transition-colors duration-200 ${
                isSearchFocused
                  ? isLight
                    ? "text-[#5B4DF0]"
                    : "text-[#E6CAA4]"
                  : isLight
                    ? "text-slate-400 group-hover:text-slate-600"
                    : "text-zinc-500 group-hover:text-zinc-300"
              }`}
            >
              <Search className="w-3.5 h-3.5" strokeWidth={2.1} />
            </motion.span>

            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={handleSearchChange}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  if (searchQuery) {
                    handleClearSearch();
                  } else {
                    searchInputRef.current?.blur();
                  }
                }
              }}
              aria-label={title ? "Search courses, concepts or skills" : "Search courses or concepts"}
              className={`flex-1 bg-transparent pr-2 py-2 text-xs font-medium tracking-[-0.005em] focus:outline-none ${
                isLight
                  ? "text-slate-900 placeholder-slate-400"
                  : "text-[#FEF5E5] placeholder-zinc-500"
              }`}
              placeholder={title ? "Search courses, concepts or skills..." : "Search courses or concepts..."}
              type="text"
            />

            <div className="pr-2.5 flex items-center shrink-0">
              <AnimatePresence mode="wait" initial={false}>
                {searchQuery ? (
                  <motion.button
                    key="clear-search"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClearSearch();
                    }}
                    initial={{ opacity: 0, scale: 0.75 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.75 }}
                    transition={{ type: "spring", stiffness: 460, damping: 28 }}
                    aria-label="Clear search"
                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      isLight
                        ? "bg-slate-200/80 hover:bg-slate-300 text-slate-700"
                        : "bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white"
                    }`}
                  >
                    <X className="w-3 h-3" strokeWidth={2.2} />
                  </motion.button>
                ) : !isSearchFocused ? (
                  <motion.kbd
                    key="shortcut-hint"
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className={`hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-mono text-[10px] font-medium border select-none ${
                      isLight
                        ? "bg-slate-100/90 border-black/[0.06] text-slate-500"
                        : "bg-white/[0.05] border-white/[0.08] text-zinc-500"
                    }`}
                  >
                    ⌘K
                  </motion.kbd>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1" />
      )}

      {/* Header Right: Harmonized Matte Controls */}
      <div className={`flex items-center gap-2.5 shrink-0 ${hideGreeting && hideSearch ? "ml-auto" : ""}`}>
        {showThemeToggle && (
          <div
            className={`h-[38px] flex items-center gap-2 px-2.5 rounded-full border transition-colors duration-200 ${
              isLight
                ? "bg-white/85 border-black/[0.08] text-slate-800"
                : "bg-[#141418] border-white/[0.08] text-zinc-300"
            }`}
            title={`Switch to ${isLight ? "dark" : "light"} mode`}
          >
            {isLight ? (
              <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#E6CAA4] shrink-0" />
            )}
            <SquishSwitch
              checked={isLight}
              onChange={toggleTheme}
              trackColor="#1E1E24"
              trackOnColor="#4C1D95"
              thumbColor="#E6CAA4"
              thumbOnColor="#FFFFFF"
              width={44}
              height={22}
              radius={11}
              speed={55}
              stretch={28}
              hoverScale={1.04}
              colorDuration={260}
              ariaLabel="Toggle between light and dark modes"
            />
          </div>
        )}

        {/* Notification Bell with Spring Ring & Silky Popover */}
        <div className="relative" ref={notificationsRef}>
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 450, damping: 24 }}
            onClick={() => {
              setShowNotifications((prev) => !prev);
              setBellRingTick((t) => t + 1);
              if (unreadNotifications > 0) setUnreadNotifications(0);
            }}
            aria-label="Notifications"
            aria-expanded={showNotifications}
            className={`relative w-[38px] h-[38px] rounded-full border flex items-center justify-center transition-colors duration-200 cursor-pointer ${
              showNotifications
                ? isLight
                  ? "bg-white text-[#5B4DF0] border-[#5B4DF0]/35 ring-2 ring-[#5B4DF0]/15 shadow-sm"
                  : "bg-[#1B1B22] text-[#E6CAA4] border-[#E6CAA4]/30 ring-2 ring-[#E6CAA4]/10 shadow-md"
                : isLight
                  ? "bg-white/85 hover:bg-white text-slate-700 hover:text-slate-950 border-black/[0.08]"
                  : "bg-[#141418] hover:bg-[#1C1C22] text-zinc-300 hover:text-white border-white/[0.08] hover:border-white/[0.16]"
            }`}
          >
            <motion.div
              key={bellRingTick}
              initial={bellRingTick > 0 ? { rotate: 0 } : false}
              animate={bellRingTick > 0 ? { rotate: [0, -14, 12, -8, 4, 0] } : undefined}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: "top center" }}
            >
              <Bell className="w-4 h-4" strokeWidth={1.8} />
            </motion.div>

            {unreadNotifications > 0 ? (
              <span
                className={`absolute -top-0.5 -right-0.5 w-4 h-4 text-[9px] font-bold text-white bg-rose-500 rounded-full flex items-center justify-center ring-2 ${
                  isLight ? "ring-[#C5B8D6]" : "ring-[#141418]"
                }`}
              >
                {unreadNotifications}
              </span>
            ) : (
              <span
                className={`absolute top-2 right-2 w-1.5 h-1.5 rounded-full transition-opacity duration-300 ${
                  showNotifications ? "opacity-100 bg-emerald-400" : "opacity-60 bg-emerald-500"
                }`}
              />
            )}
          </motion.button>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                key="header-notifications-popover"
                initial={{ opacity: 0, scale: 0.9, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: 0.94,
                  y: -6,
                  transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] },
                }}
                transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.75 }}
                style={{ transformOrigin: "top right" }}
                className={`absolute right-0 mt-2.5 w-80 rounded-2xl border p-4 z-50 backdrop-blur-xl ${
                  isLight
                    ? "bg-[#FDFCFB]/95 border-black/[0.08] text-slate-900 shadow-[0_20px_50px_-16px_rgba(15,23,42,0.2)]"
                    : "bg-[#111114]/95 border-white/[0.1] text-[#FEF5E5] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]"
                }`}
              >
                <div
                  className={`flex items-center justify-between pb-3 border-b ${
                    isLight ? "border-black/[0.06]" : "border-white/[0.07]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-['Newsreader',Georgia,serif] text-base font-normal tracking-tight">
                      Notifications
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      isLight
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                        : "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>All caught up</span>
                  </span>
                </div>

                <div className="pt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifications(false);
                      onNavigate?.("progress");
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all duration-200 group cursor-pointer ${
                      isLight
                        ? "bg-slate-50/70 hover:bg-purple-50/70 border-black/[0.05] hover:border-purple-200"
                        : "bg-white/[0.03] hover:bg-white/[0.06] border-white/[0.06] hover:border-white/[0.12]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                            isLight
                              ? "bg-purple-100 text-[#5B4DF0]"
                              : "bg-[#E6CAA4]/12 text-[#E6CAA4]"
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </span>
                        <div>
                          <div className="text-xs font-semibold leading-tight">
                            Socratic Telemetry Active
                          </div>
                          <p
                            className={`text-[11px] leading-relaxed mt-0.5 ${
                              isLight ? "text-slate-500" : "text-zinc-400"
                            }`}
                          >
                            Checkpoints, viva readiness & streak logs sync automatically.
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                          isLight ? "text-slate-400 group-hover:text-[#5B4DF0]" : "text-zinc-500 group-hover:text-[#E6CAA4]"
                        }`}
                      />
                    </div>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User Profile Avatar with Hover Card */}
        <div
          className="relative"
          onMouseEnter={handleProfileEnter}
          onMouseLeave={handleProfileLeave}
        >
          <div
            onClick={() => onNavigate?.("profile")}
            className={`w-[38px] h-[38px] rounded-full overflow-hidden transition-all duration-200 cursor-pointer shrink-0 ${
              isProfileHovered
                ? "ring-2 ring-white/60 scale-105"
                : "ring-1 ring-white/[0.14] hover:ring-white/35 hover:scale-105 active:scale-95"
            }`}
            title={`${displayName} • ${user?.email || "learner@certify.edu"}`}
          >
            <UserAvatar user={user} alt={displayName} className="w-full h-full" textClassName="text-[19px]" />
          </div>

          <AnimatePresence>
            {isProfileHovered && (
              <motion.div
                key="header-spotlight-profile-popup"
                initial={{ opacity: 0, scale: 0.15, borderRadius: 28 }}
                animate={{ opacity: 1, scale: 1, borderRadius: 20 }}
                exit={{
                  opacity: 0,
                  scale: 0.15,
                  borderRadius: 28,
                  transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
                }}
                transition={{ type: "spring", damping: 24, stiffness: 260, mass: 0.8 }}
                style={{ transformOrigin: "top right" }}
                className="absolute right-0 top-full mt-2.5 z-50 select-none"
                data-purpose="header-user-spotlight-profile-card"
              >
                <div
                  className="absolute -top-3 -right-2 -left-2 h-4 pointer-events-auto"
                  aria-hidden="true"
                />
                <UserProfileCard
                  user={user}
                  onNavigate={onNavigate}
                  onLogout={onLogout}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};
