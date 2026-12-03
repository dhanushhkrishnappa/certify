import React, { useState, useEffect } from "react";
import { AppSidebar } from "./components/common/AppSidebar.js";
import { AppHeader } from "./components/common/AppHeader.js";
import { DashboardView } from "./components/DashboardView.js";
import { CatalogView } from "./components/CatalogView.js";
import { CourseDetailsView } from "./components/CourseDetailsView.js";
import { MyLearningView } from "./components/MyLearningView.js";
import { LearningStudio } from "./components/LearningStudio.js";
import { FinalAssessmentView } from "./components/FinalAssessmentView.js";
import { CertificationResultView } from "./components/CertificationResultView.js";
import { CredentialsListView } from "./components/CredentialsListView.js";
import { CredentialDetailsView } from "./components/CredentialDetailsView.js";
import { ProgressView } from "./components/ProgressView.js";
import { ProfileView } from "./components/ProfileView.js";
import { SettingsView } from "./components/SettingsView.js";
import { LandingPageView } from "./components/LandingPageView.js";
import { AuthView } from "./components/AuthView.js";
import { api } from "./services/api.js";
import { authClient } from "./lib/authClient.js";
import type { User } from "./types/index.js";
import { prefersReducedMotion } from "./motion/motionVocabulary.js";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { ThemeProvider, useTheme } from "./context/ThemeContext.js";

export type CertifyView =
  | "dashboard"
  | "catalog"
  | "course-details"
  | "mylearning"
  | "studio"
  | "assessments"
  | "final-assessment"
  | "result"
  | "credentials"
  | "credential-details"
  | "progress"
  | "profile"
  | "settings"
  | "landing"
  | "auth";

const PUBLIC_VIEWS: CertifyView[] = ["auth", "landing"];

const getViewFromPath = (): CertifyView => {
  const p = window.location.pathname.replace(/^\//, "").toLowerCase();

  // Root and landing always resolve directly to the main landing page
  if (p === "" || p === "/" || p === "landing") {
    return "landing";
  }

  const token = localStorage.getItem("certify_token");
  const validViews: Record<string, CertifyView> = {
    landing: "landing",
    auth: "auth",
    login: "auth",
    register: "auth",
    catalog: "catalog",
    "course-details": "course-details",
    mylearning: "mylearning",
    dashboard: "dashboard",
    studio: "studio",
    "final-assessment": "final-assessment",
    assessments: "final-assessment",
    result: "result",
    credentials: "credentials",
    "credential-details": "credential-details",
    progress: "progress",
    profile: "profile",
    settings: "settings",
  };

  const requestedView = validViews[p];

  // Unauthenticated entry defaults to landing page (or auth if explicitly visited)
  if (!token) {
    if (requestedView === "auth") return "auth";
    return "landing";
  }

  // Authenticated user opening auth route goes straight to Dashboard
  if (requestedView === "auth") return "dashboard";

  return requestedView || "landing";
};

const AppContent: React.FC = () => {
  const { theme } = useTheme();
  const [currentView, setCurrentView] = useState<CertifyView>(getViewFromPath);
  const [selectedCourseSlug, setSelectedCourseSlug] = useState("python-fundamentals");
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [selectedCredentialId, setSelectedCredentialId] = useState("");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [sidebarPinned, setSidebarPinned] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<"signin" | "signup">("signin");
  const [enrolledCourseSlugs, setEnrolledCourseSlugs] = useState<string[]>([]);
  const [headerSearchQuery, setHeaderSearchQuery] = useState("");

  /**
   * Navigation with View Transition API and instant fallback
   */
  const navigateWithTransition = (newView: CertifyView) => {
    setHeaderSearchQuery("");
    if (
      typeof document !== "undefined" &&
      "startViewTransition" in document &&
      !prefersReducedMotion()
    ) {
      (document as any).startViewTransition(() => {
        setCurrentView(newView);
      });
    } else {
      setCurrentView(newView);
    }
  };

  useEffect(() => {
    (window as any).__certifyNavigate = (view: CertifyView) => navigateWithTransition(view);

    const handlePopState = () => {
      navigateWithTransition(getViewFromPath());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const path = currentView === "landing" ? "/" : `/${currentView}`;
    if (window.location.pathname !== path) {
      window.history.pushState(null, "", path);
    }
  }, [currentView]);

  // Strict workflow barrier: Cannot access studio without enrolling in that course first
  useEffect(() => {
    if (currentView === "studio" && !enrolledCourseSlugs.includes(selectedCourseSlug)) {
      setCurrentView("course-details");
    }
  }, [currentView, selectedCourseSlug, enrolledCourseSlugs]);

  useEffect(() => {
    const token = localStorage.getItem("certify_token");

    // Query active profile either via stored token or active Better Auth session cookie (e.g. after Google OAuth)
    api.getMe()
      .then((data) => {
        if (data.user) {
          setCurrentUser(data.user);
          localStorage.setItem("certify_user", JSON.stringify(data.user));

          // Ensure session token is stored in localStorage for subsequent API calls
          if (!token) {
            authClient.getSession().then(({ data: sess }) => {
              if (sess?.session?.token) {
                localStorage.setItem("certify_token", sess.session.token);
              }
            }).catch(() => {});
          }

          // If user landed on auth page, redirect into app
          if (currentView === "auth") {
            setCurrentView("catalog");
          }
        }
      })
      .catch((err: any) => {
        if (err?.status === 401 || err?.status === 404) {
          localStorage.removeItem("certify_token");
          localStorage.removeItem("certify_user");
          localStorage.removeItem("certify_enrolled_courses");
          setCurrentUser(null);
          return;
        }
        if (!token) return; // Unauthenticated guest, remain on landing/auth
        const savedUserStr = localStorage.getItem("certify_user");
        if (savedUserStr) {
          try {
            setCurrentUser(JSON.parse(savedUserStr));
          } catch {}
        }
      });
  }, []);

  // Sync enrolled courses strictly from backend per authenticated user (zero cross-user localStorage bleed)
  useEffect(() => {
    let mounted = true;
    setEnrolledCourseSlugs([]);
    setSelectedChapterId(null);
    if (!currentUser?.id) return;

    api
      .getProgression("python-fundamentals")
      .then((res) => {
        if (mounted && res?.progression) {
          setEnrolledCourseSlugs(["python-fundamentals"]);
        }
      })
      .catch(() => {
        if (mounted) setEnrolledCourseSlugs([]);
      });

    return () => {
      mounted = false;
    };
  }, [currentUser?.id]);

  // Only Python Fundamentals is live; all other tracks are locked as Coming Soon
  const AVAILABLE_COURSE_SLUGS = new Set(["python-fundamentals"]);

  const handleEnrollAndLaunchStudio = async (slug: string, chapterId?: string) => {
    if (!AVAILABLE_COURSE_SLUGS.has(slug)) return;
    setSelectedCourseSlug(slug);
    setSelectedChapterId(chapterId || null);
    setEnrolledCourseSlugs((prev) => Array.from(new Set([...prev, slug])));
    try {
      await api.enrollCourse(slug);
    } catch (err: any) {
      console.info("Backend enrollment status:", err?.message || err);
    }
    navigateWithTransition("studio");
  };

  const handleSelectCourse = (slug: string) => {
    if (!AVAILABLE_COURSE_SLUGS.has(slug)) return;
    setSelectedCourseSlug(slug);
    setSelectedChapterId(null);
    // Strict enrollment barrier: If enrolled, go to studio; otherwise explore curriculum in course-details
    if (enrolledCourseSlugs.includes(slug)) {
      navigateWithTransition("studio");
    } else {
      navigateWithTransition("course-details");
    }
  };

  const handleViewCourseDetails = (slug: string) => {
    if (!AVAILABLE_COURSE_SLUGS.has(slug)) return;
    setSelectedCourseSlug(slug);
    setSelectedChapterId(null);
    navigateWithTransition("course-details");
  };

  const handleNavigateVerify = (credId?: string) => {
    if (credId) setSelectedCredentialId(credId);
    navigateWithTransition("credential-details");
  };

  const handleViewCredential = (credId: string) => {
    setSelectedCredentialId(credId);
    navigateWithTransition("credential-details");
  };

  const handleLogout = async () => {
    const activeToken = localStorage.getItem("certify_token");
    localStorage.removeItem("certify_token");
    localStorage.removeItem("certify_user");
    localStorage.removeItem("certify_enrolled_courses");
    setCurrentUser(null);
    setEnrolledCourseSlugs([]);
    setSelectedChapterId(null);
    setSelectedCredentialId("");
    navigateWithTransition("landing");
    await api.logout(activeToken).catch(() => {});
  };

  const handleLoginSuccess = (user: User, token: string) => {
    localStorage.removeItem("certify_enrolled_courses");
    localStorage.setItem("certify_token", token);
    localStorage.setItem("certify_user", JSON.stringify(user));
    setEnrolledCourseSlugs([]);
    setSelectedChapterId(null);
    setSelectedCredentialId("");
    setCurrentUser(user);
    navigateWithTransition("dashboard");
  };

  const handleUserUpdated = (updatedUser: User) => {
    setCurrentUser((prev) => {
      const merged = prev ? { ...prev, ...updatedUser } : updatedUser;
      localStorage.setItem("certify_user", JSON.stringify(merged));
      return merged;
    });
  };

  // Full-bleed views without standard learner sidebar (Landing & Auth)
  if (currentView === "landing") {
    return (
      <LandingPageView
        onExploreCourses={() => navigateWithTransition(currentUser ? "catalog" : "auth")}
        onSignIn={() => {
          setAuthInitialMode("signin");
          navigateWithTransition("auth");
        }}
        onRegister={() => {
          setAuthInitialMode("signup");
          navigateWithTransition("auth");
        }}
        onSelectCourse={(slug) => {
          setSelectedCourseSlug(slug);
          navigateWithTransition(currentUser ? "course-details" : "auth");
        }}
      />
    );
  }

  if (currentView === "auth") {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key="auth-view"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-full h-screen overflow-hidden"
        >
          <AuthView
            initialMode={authInitialMode}
            onLoginSuccess={handleLoginSuccess}
            onCancel={() => navigateWithTransition("landing")}
          />
        </motion.div>
      </AnimatePresence>
    );
  }

  // Security barrier: Ensure unauthenticated users cannot access protected views
  if (!currentUser && !PUBLIC_VIEWS.includes(currentView)) {
    return (
      <LandingPageView
        onExploreCourses={() => navigateWithTransition("auth")}
        onSignIn={() => {
          setAuthInitialMode("signin");
          navigateWithTransition("auth");
        }}
        onRegister={() => {
          setAuthInitialMode("signup");
          navigateWithTransition("auth");
        }}
        onSelectCourse={(slug) => {
          setSelectedCourseSlug(slug);
          navigateWithTransition("auth");
        }}
      />
    );
  }

  // Determine header titles
  const getHeaderTitle = () => {
    switch (currentView) {
      case "catalog":
        return "Explore Courses";
      case "mylearning":
        return "My Learning";
      case "progress":
        return "Learning Progress";
      case "credentials":
        return "My Credentials";
      case "assessments":
      case "final-assessment":
        return "Comprehensive Final Assessment";
      default:
        return undefined;
    }
  };

  const getHeaderSubtitle = () => {
    switch (currentView) {
      case "catalog":
        return "Learn with AI. Demonstrate understanding. Earn verified credentials.";
      case "mylearning":
        return "Track your active tracks, daily habits, and module mastery.";
      case "progress":
        return "Inspect Bayesian knowledge tracing parameters across your active syllabus.";
      default:
        return undefined;
    }
  };

  const isFullscreenWorkflow = [
    "studio",
    "final-assessment",
    "result",
    "credential-details",
    "verify",
  ].includes(currentView);

  return (
    <div
      className={`flex transition-colors duration-400 relative ${
        currentView === "studio"
          ? "h-screen overflow-hidden bg-[#030304] text-[#f5f5f7]"
          : theme === "light"
          ? "min-h-screen overflow-x-hidden bg-[#C5B8D6] text-slate-900"
          : "min-h-screen overflow-x-hidden bg-[#15062B] text-slate-100"
      }`}
    >
      {/* Background Doodle Art Overlay (Hidden on AI Tutor studio view for strict minimalism) */}
      <div
        className={`fixed inset-0 pointer-events-none z-0 transition-opacity duration-500 ${
          currentView === "studio" ? "opacity-0" : ""
        }`}
        style={{
          backgroundImage: "url('/doodle-bg.webp')",
          backgroundRepeat: "no-repeat",
          backgroundSize: "cover",
          backgroundPosition: "center center",
          transform: "scale(1.02)",
          opacity: currentView === "studio" ? 0 : theme === "light" ? 0.035 : 0.032,
          filter: theme === "light" ? "contrast(1.25)" : "invert(1) contrast(1.4) brightness(0.95)",
          mixBlendMode: theme === "light" ? "multiply" : "screen",
        }}
        aria-hidden="true"
      />

      {/* Global Canonical App Sidebar (Floating Card Dock) */}
      <AppSidebar
        currentView={currentView}
        onNavigate={(view) => navigateWithTransition(view as CertifyView)}
        user={currentUser}
        onLogout={handleLogout}
        collapsed={!sidebarPinned}
        onToggleCollapse={() => setSidebarPinned(!sidebarPinned)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 transition-all duration-300 relative z-10 ${
          currentView === "studio"
            ? "h-screen overflow-hidden flex flex-col"
            : "min-h-screen"
        } ${
          sidebarPinned ? "ml-[256px]" : "ml-[84px] md:ml-[92px]"
        }`}
      >
        <main
          className={
            currentView === "studio"
              ? "p-0 w-full h-full min-h-0 flex flex-col overflow-hidden bg-[#030304]"
              : currentView === "settings" || currentView === "profile" || currentView === "catalog"
              ? "p-6 md:p-8 w-full min-h-screen"
              : "p-6 md:p-8 max-w-[1600px] mx-auto min-h-screen"
          }
        >
          {/* Global Header (hidden on focused immersive views like Studio/Certificate) */}
          {!isFullscreenWorkflow && (
            <AppHeader
              title={getHeaderTitle()}
              subtitle={getHeaderSubtitle()}
              user={currentUser}
              hideGreeting={currentView === "course-details" || currentView === "settings" || currentView === "profile"}
              hideSearch={currentView === "dashboard" || currentView === "settings" || currentView === "profile"}
              searchValue={headerSearchQuery}
              onSearch={setHeaderSearchQuery}
              onNavigate={(view) => navigateWithTransition(view as CertifyView)}
              onLogout={handleLogout}
              showThemeToggle={currentView === "dashboard"}
            />
          )}

          {/* Active View Container — keyed strictly by user ID to guarantee zero cross-user component state bleed */}
          <div
            key={currentUser?.id || "anon"}
            className={currentView === "studio" ? "flex-1 min-h-0 h-full flex flex-col overflow-hidden" : isFullscreenWorkflow ? "pt-0" : "pt-2"}
          >
            {/* Screen 1: Dashboard */}
            {currentView === "dashboard" && (
              <DashboardView
                user={currentUser}
                onContinueCourse={handleSelectCourse}
                onViewCourseDetails={handleViewCourseDetails}
                onNavigate={(v) => setCurrentView(v as CertifyView)}
              />
            )}

            {/* Screen 2: Catalog */}
            {currentView === "catalog" && (
              <CatalogView
                user={currentUser}
                searchQuery={headerSearchQuery}
                onClearSearch={() => setHeaderSearchQuery("")}
                onSelectCourse={handleViewCourseDetails}
                onViewCourseDetails={handleViewCourseDetails}
              />
            )}

            {/* Screen 3: Course Details */}
            {currentView === "course-details" && (
              <CourseDetailsView
                courseSlug={selectedCourseSlug}
                onStartCourse={handleEnrollAndLaunchStudio}
                onNavigate={(v) => setCurrentView(v as CertifyView)}
                onSelectRelatedCourse={(slug) => {
                  setSelectedCourseSlug(slug);
                  setCurrentView("course-details");
                }}
                user={currentUser}
              />
            )}

            {/* Screen 4: My Learning */}
            {currentView === "mylearning" && (
              <MyLearningView
                user={currentUser}
                onContinueCourse={handleSelectCourse}
                onViewCourseDetails={handleViewCourseDetails}
                onNavigate={(v) => setCurrentView(v as CertifyView)}
              />
            )}


            {/* Screen 5: AI Learning Studio */}
            {currentView === "studio" && (
              <LearningStudio
                courseSlug={selectedCourseSlug}
                initialChapterId={selectedChapterId}
                user={currentUser}
                onNavigateVerify={handleNavigateVerify}
                onNavigate={(v) => setCurrentView(v as CertifyView)}
                onLogout={handleLogout}
              />
            )}

            {/* Screen 9 & Screen 10: Final Assessment */}
            {(currentView === "assessments" || currentView === "final-assessment") && (
              <FinalAssessmentView
                courseSlug={selectedCourseSlug}
                onNavigate={(v) => setCurrentView(v as CertifyView)}
                onSubmitForViva={() => setCurrentView("result")}
                onSubmitAssessment={() => setCurrentView("result")}
                onCancel={() => setCurrentView("dashboard")}
              />
            )}

            {/* Screen 12: Certification Result */}
            {currentView === "result" && (
              <CertificationResultView
                courseSlug={selectedCourseSlug}
                onNavigate={(v) => setCurrentView(v as CertifyView)}
                onViewCredential={() => setCurrentView("credential-details")}
                onReturnDashboard={() => setCurrentView("dashboard")}
              />
            )}

            {/* Screen 13: My Credentials */}
            {currentView === "credentials" && (
              <CredentialsListView
                user={currentUser}
                onNavigate={(v) => setCurrentView(v as CertifyView)}
                onViewCredential={handleViewCredential}
              />
            )}


            {/* Screen 14: Credential Details / Certificate */}
            {currentView === "credential-details" && (
              <CredentialDetailsView
                user={currentUser}
                credentialId={selectedCredentialId}
                onBack={() => setCurrentView("credentials")}
              />
            )}

            {/* Screen 19: Progress View */}
            {currentView === "progress" && (
              <ProgressView
                user={currentUser}
                onNavigateToStudio={() => setCurrentView("studio")}
              />
            )}

            {/* Screen 19: Profile View */}
            {currentView === "profile" && (
              <ProfileView
                user={currentUser}
                onNavigateCredentials={() => setCurrentView("credentials")}
                onNavigateCatalog={() => setCurrentView("catalog")}
                onNavigateSettings={() => setCurrentView("settings")}
                onSelectCourse={handleSelectCourse}
                onUserUpdated={handleUserUpdated}
              />
            )}

            {/* Screen 19: Settings View */}
            {currentView === "settings" && (
              <SettingsView
                user={currentUser}
                onLogout={handleLogout}
                onNavigateProfile={() => setCurrentView("profile")}
                onUserUpdated={handleUserUpdated}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <AppContent />
      </MotionConfig>
    </ThemeProvider>
  );
};

export default App;
