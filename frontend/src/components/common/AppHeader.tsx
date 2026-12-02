import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Bell, Moon, Search, Sun } from "lucide-react";
import type { User } from "../../types/index.js";
import { UserProfileCard } from "./UserProfileCard.js";
import { UserAvatar } from "./UserAvatar.js";
import { useTheme } from "../../context/ThemeContext.js";
import { SquishSwitch } from "./SquishSwitch.js";

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  user: User | null;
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
  onSearch,
  breadcrumbs,
  hideGreeting = false,
  hideSearch = false,
  onNavigate,
  onLogout,
  showThemeToggle = false,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const [isProfileHovered, setIsProfileHovered] = useState(false);
  const profileCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    setSearchQuery(e.target.value);
    if (onSearch) {
      onSearch(e.target.value);
    }
  };

  return (
    <header
      className={`flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-2 border-b select-none transition-colors duration-300 ${
        isLight ? "border-black/[0.08]" : "border-white/[0.07]"
      }`}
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

      {/* Search Bar (only shown on non-dashboard views where hideSearch is false) */}
      {!hideSearch ? (
        <div className={`flex-1 ${hideGreeting ? "max-w-xl" : "max-w-md mx-2"}`}>
          <div className="relative">
            <span
              className={`absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none transition-colors duration-300 ${
                isLight ? "text-purple-900/60" : "text-zinc-500"
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </span>
            <input
              value={searchQuery}
              onChange={handleSearchChange}
              className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs transition-colors duration-200 focus:outline-none ${
                isLight
                  ? "bg-white/85 border border-black/[0.08] text-slate-900 placeholder-slate-400 focus:bg-white focus:border-purple-600/40"
                  : "bg-[#111115] border border-white/[0.08] text-[#FEF5E5] placeholder-zinc-500 focus:border-white/[0.22]"
              }`}
              placeholder={title ? "Search courses, concepts or skills..." : "Search courses or concepts..."}
              type="text"
            />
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

        {/* Notification Bell */}
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
              if (unreadNotifications > 0) setUnreadNotifications(0);
            }}
            aria-label="Notifications"
            className={`relative w-[38px] h-[38px] rounded-full border flex items-center justify-center transition-colors duration-200 cursor-pointer ${
              isLight
                ? "bg-white/85 hover:bg-white text-slate-700 border-black/[0.08]"
                : "bg-[#141418] hover:bg-[#1C1C22] text-zinc-300 hover:text-white border-white/[0.08]"
            }`}
          >
            <Bell className="w-4 h-4" strokeWidth={1.8} />
            {unreadNotifications > 0 && (
              <span
                className={`absolute -top-0.5 -right-0.5 w-4 h-4 text-[9px] font-bold text-white bg-rose-500 rounded-full flex items-center justify-center ring-2 ${
                  isLight ? "ring-[#C5B8D6]" : "ring-[#141418]"
                }`}
              >
                {unreadNotifications}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              className={`absolute right-0 mt-2.5 w-72 rounded-2xl border p-3.5 z-50 transition-all duration-200 ${
                isLight
                  ? "bg-white border-black/[0.08] text-slate-900 shadow-[0_12px_36px_rgba(0,0,0,0.12)]"
                  : "bg-[#111114] border-white/[0.08] text-white shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
              }`}
            >
              <div
                className={`flex items-center justify-between pb-2.5 border-b ${
                  isLight ? "border-slate-100" : "border-white/[0.08]"
                }`}
              >
                <span className="text-xs font-semibold">Notifications</span>
                <span className={`text-[10px] ${isLight ? "text-slate-500" : "text-zinc-400"}`}>
                  All caught up
                </span>
              </div>
              <div className="pt-3 pb-1 text-center">
                <p className={`text-[11px] leading-relaxed ${isLight ? "text-slate-500" : "text-zinc-400"}`}>
                  No new notifications. Progress updates and unlocked checkpoints appear on your course details page.
                </p>
              </div>
            </div>
          )}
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
