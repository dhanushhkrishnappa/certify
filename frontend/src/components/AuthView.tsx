import React, { useState, useEffect, useId } from "react";
import { ArrowLeft, Eye, EyeOff, Mail, Lock, User as UserIcon } from "lucide-react";
import { api } from "../services/api.js";
import type { User } from "../types/index.js";
import Silk from "./landing/Silk.js";
import CodeSlots from "./common/CodeSlots.js";

const INPUT_CLASS =
  "h-10 w-full min-w-0 rounded-xl border border-white/[0.1] bg-[#09090C] hover:border-white/[0.18] pl-9 pr-3 py-1 text-xs transition-colors outline-none focus:border-white/[0.32] text-[#F4F2ED] placeholder-[#686872]";

const PRIMARY_CTA_CLASS =
  "inline-flex w-full h-11 items-center justify-center rounded-xl border border-transparent bg-white hover:bg-[#EAEAE6] active:bg-[#DEDED8] px-4 text-[12px] font-bold uppercase tracking-[0.16em] text-[#0B0B0E] transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed";

// Handcrafted Gmail SVG matching the 4-color folded M mark
const GmailLogoSvg = () => (
  <svg className="w-7 h-auto shrink-0" viewBox="50 40 92 70" fill="none" aria-label="Gmail">
    <path fill="#4285F4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6z" />
    <path fill="#34A853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15z" />
    <path fill="#FBBC04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2z" />
    <path fill="#EA4335" d="M72 74V48l24 18 24-18v26L96 92z" />
    <path fill="#C5221F" d="M52 51v8l20 15V48l-5.6-4.2C60.46 39.35 52 43.58 52 51z" />
  </svg>
);

// Handcrafted modern Outlook SVG with layered diagonal flap bands and front "O" badge
const OutlookLogoSvg = () => {
  const uid = useId().replace(/:/g, "");
  const clipId = `outlook-clip-${uid}`;
  const backGradId = `outlook-back-${uid}`;
  const band2GradId = `outlook-band2-${uid}`;
  const band1GradId = `outlook-band1-${uid}`;
  const rightFoldGradId = `outlook-rfold-${uid}`;
  const leftFoldGradId = `outlook-lfold-${uid}`;
  const badgeGradId = `outlook-badge-${uid}`;
  const badgeShadowId = `outlook-shadow-${uid}`;

  return (
    <svg className="w-7 h-7 shrink-0" viewBox="0 0 120 120" fill="none" aria-label="Outlook">
      <defs>
        <clipPath id={clipId}>
          <path d="M62 11 C65 11 68 12.2 71 14.5 L106 39 C108.8 41 110 43.8 110 47 V92 C110 102 102 110 92 110 H32 C22 110 14 102 14 92 V47 C14 43.8 15.2 41 18 39 L53 14.5 C56 12.2 59 11 62 11 Z" />
        </clipPath>
        <linearGradient id={backGradId} x1="25%" y1="15%" x2="90%" y2="85%">
          <stop offset="0%" stopColor="#1B4AC8" />
          <stop offset="100%" stopColor="#3525B2" />
        </linearGradient>
        <linearGradient id={band2GradId} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#0E77FA" />
          <stop offset="100%" stopColor="#285DE7" />
        </linearGradient>
        <linearGradient id={band1GradId} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#34D5FF" />
          <stop offset="55%" stopColor="#5AA9FF" />
          <stop offset="100%" stopColor="#9DA7FF" />
        </linearGradient>
        <linearGradient id={rightFoldGradId} x1="20%" y1="90%" x2="95%" y2="25%">
          <stop offset="0%" stopColor="#12A7FF" />
          <stop offset="65%" stopColor="#268AFF" />
          <stop offset="100%" stopColor="#7C8BFF" />
        </linearGradient>
        <linearGradient id={leftFoldGradId} x1="15%" y1="15%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#66EDFF" />
          <stop offset="100%" stopColor="#16B2FF" />
        </linearGradient>
        <linearGradient id={badgeGradId} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#1589FA" />
          <stop offset="100%" stopColor="#0B46BB" />
        </linearGradient>
        <filter id={badgeShadowId} x="-20%" y="-20%" width="150%" height="150%">
          <feDropShadow dx="1" dy="2" stdDeviation="2.5" floodColor="#07194D" floodOpacity="0.34" />
        </filter>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Back dark-indigo envelope base */}
        <rect x="10" y="8" width="104" height="104" fill={`url(#${backGradId})`} />

        {/* Layered curved diagonal top bands */}
        <g transform="translate(14 42) rotate(-34.5)">
          <rect x="-12" y="15" width="82" height="25" rx="12.5" fill={`url(#${band2GradId})`} />
          <rect x="-12" y="-2" width="73" height="23" rx="11.5" fill={`url(#${band1GradId})`} />
        </g>

        {/* Lower-right sky-blue pocket fold */}
        <path d="M52 84 L112 41 V114 H50 Z" fill={`url(#${rightFoldGradId})`} />

        {/* Lower-left cyan curved pocket fold */}
        <path d="M10 42 L76 89 C84 95 82 106 71 112 H10 Z" fill={`url(#${leftFoldGradId})`} />
      </g>

      {/* Front bottom-left "O" badge */}
      <g filter={`url(#${badgeShadowId})`}>
        <rect x="4" y="58" width="46" height="46" rx="11" fill={`url(#${badgeGradId})`} />
        <ellipse cx="27" cy="81" rx="9" ry="11.2" stroke="#FFFFFF" strokeWidth="4.8" />
      </g>
    </svg>
  );
};

// Paired Gmail + Outlook provider showcase for verification / reset headers
const MailProvidersMark = () => (
  <div className="inline-flex items-center justify-center gap-2.5 mx-auto mb-1.5" aria-hidden="true">
    <div className="size-11 rounded-xl bg-[#18181D] border border-white/[0.09] flex items-center justify-center p-2">
      <GmailLogoSvg />
    </div>
    <div className="size-11 rounded-xl bg-[#18181D] border border-white/[0.09] flex items-center justify-center p-2">
      <OutlookLogoSvg />
    </div>
  </div>
);

const GoogleIcon = () => (
  <svg className="size-4 shrink-0 grayscale opacity-75" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.9c2.28-2.1 3.6-5.2 3.6-9.15z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.95-2.91l-3.9-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.24v3.15C3.26 21.36 7.33 24 12 24z" />
    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.24C.45 8.15 0 9.99 0 12s.45 3.85 1.24 5.42l4.04-3.15z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.24 6.58l4.04 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
  </svg>
);

const GoogleAuthButton: React.FC<{ label: string }> = ({ label }) => (
  <div className="relative group w-full cursor-not-allowed">
    <div
      role="tooltip"
      className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/[0.12] bg-[#16161B] px-2.5 py-1 text-[11px] font-medium text-neutral-200 shadow-lg opacity-0 translate-y-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 z-20"
    >
      This feature will be developed soon.
    </div>
    <button
      type="button"
      disabled
      aria-disabled="true"
      title="This feature will be developed soon."
      className="inline-flex w-full h-10 items-center justify-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-xs font-medium text-neutral-400 opacity-60 pointer-events-none select-none"
    >
      <GoogleIcon />
      <span>{label}</span>
    </button>
  </div>
);

interface AuthViewProps {
  onLoginSuccess: (user: User, token: string) => void;
  onCancel?: () => void;
  initialMode?: "signin" | "signup";
}

// Curated Minimalist Monochrome Avatars
import { PRESET_AVATARS } from "../constants/avatars.js";
export { PRESET_AVATARS };

export const PERSONA_OPTIONS = [
  {
    id: "student",
    title: "University Student",
    description: "CS or STEM Degree",
    icon: "🎓",
  },
  {
    id: "engineer",
    title: "Software Engineer",
    description: "Practicing Developer",
    icon: "💻",
  },
  {
    id: "switcher",
    title: "Career Switcher",
    description: "Transitioning to Tech",
    icon: "🚀",
  },
  {
    id: "researcher",
    title: "Researcher / Academic",
    description: "Faculty & Scientist",
    icon: "🔬",
  },
  {
    id: "self-taught",
    title: "Self-Directed Learner",
    description: "Independent Builder",
    icon: "📚",
  },
];

export const AuthView: React.FC<AuthViewProps> = ({
  onLoginSuccess,
  onCancel,
  initialMode = "signin",
}) => {
  // Mode: "signin" | "signup"
  const [isSignUp, setIsSignUp] = useState(initialMode === "signup");

  // Multi-step signup flow:
  // 1 = Account Credentials, 2 = Email OTP Verification
  const [signUpStep, setSignUpStep] = useState<1 | 2>(1);

  // Form states - Step 1: Credentials
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Form states - Step 2: OTP Verification
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [resendCooldown, setResendCooldown] = useState(30);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  // Forgot Password flow states:
  // 1 = Request Reset (Enter Email)
  // 2 = Verify Code (Enter 6-Digit Code via CodeSlots)
  // 3 = Create & Confirm New Password
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [resetOtpCode, setResetOtpCode] = useState("");
  const [verifiedResetCode, setVerifiedResetCode] = useState("");
  const [resetSlotsStatus, setResetSlotsStatus] = useState<"idle" | "error" | "success">("idle");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [resetCooldown, setResetCooldown] = useState(30);
  const [resetStatus, setResetStatus] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState("");

  // Signup OTP status
  const [signupSlotsStatus, setSignupSlotsStatus] = useState<"idle" | "error" | "success">("idle");

  // App & session state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // OTP Resend cooldown timer
  useEffect(() => {
    if (signUpStep === 2 && resendCooldown > 0) {
      const timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [signUpStep, resendCooldown]);

  // Forgot Password OTP Resend cooldown timer
  useEffect(() => {
    if (isForgotPassword && forgotStep === 2 && resetCooldown > 0) {
      const timer = setInterval(() => {
        setResetCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isForgotPassword, forgotStep, resetCooldown]);

  // ─── Sign In Handler ────────────────────────────────────────────────────────
  const handleSignIn = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isLoading) return;

    setIsLoading(true);
    setErrorMessage("");

    try {
      const userEmail = email.trim();
      const userPassword = password;

      if (!userEmail || !userPassword) {
        setErrorMessage("Please enter both email and password.");
        setIsLoading(false);
        return;
      }

      const data = await api.login(userEmail, userPassword);
      localStorage.setItem("certify_token", data.token);

      const enrichedUser: User = {
        ...data.user,
        fullName: data.user.fullName || data.user.name || userEmail.split("@")[0],
      };

      onLoginSuccess(enrichedUser, data.token);
    } catch (err: any) {
      setErrorMessage(err.message || "Invalid email or password.");
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Forgot Password Handlers (3-Step Flow) ─────────────────────────────────
  // Step 1: Submit account email to receive 6-digit reset code
  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage("");
    setResetStatus(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage("Please enter your account email address.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.forgotPassword(cleanEmail);
      setResetOtpCode("");
      setVerifiedResetCode("");
      setResetSlotsStatus("idle");
      setResetCooldown(30);
      setResetStatus(res.message || "A 6-digit reset code has been dispatched to your email.");
      setForgotStep(2);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to send reset code. Please check your email.");
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Validate 6-digit code via CodeSlots
  const handleVerifyResetOtp = async (codeToVerify?: string) => {
    const code = (codeToVerify || resetOtpCode).trim();
    if (code.length < 6) {
      setErrorMessage("Please enter all 6 digits of the reset code.");
      setResetSlotsStatus("error");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");
    try {
      await api.verifyResetOtp(email.trim(), code);
      setResetSlotsStatus("success");
      setVerifiedResetCode(code);
      setResetStatus("Verification successful! Now set your new password.");
      setTimeout(() => {
        setForgotStep(3);
        setResetSlotsStatus("idle");
        setIsLoading(false);
      }, 500);
    } catch (err: any) {
      setResetSlotsStatus("error");
      setErrorMessage(err.message || "Invalid or expired verification code.");
      setIsLoading(false);
    }
  };

  const handleResendResetOtp = async () => {
    if (resetCooldown > 0 || isLoading) return;
    setIsLoading(true);
    setErrorMessage("");
    setResetStatus(null);
    setResetSlotsStatus("idle");

    try {
      const res = await api.forgotPassword(email.trim());
      setResetStatus(res.message || "Fresh 6-digit reset code dispatched to your email!");
      setResetCooldown(30);
      setResetOtpCode("");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to resend reset code.");
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3: Set and confirm new password (Only accessible after Step 2 verification)
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage("");
    setResetStatus(null);

    if (resetNewPassword.length < 6) {
      setErrorMessage("New password must be at least 6 characters.");
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setErrorMessage("Passwords do not match. Please verify.");
      return;
    }

    setIsLoading(true);
    try {
      await api.resetPassword(email.trim(), verifiedResetCode, resetNewPassword);
      setResetSuccessMessage("Password reset successfully! Please sign in with your new password.");
      setIsForgotPassword(false);
      setForgotStep(1);
      setPassword(resetNewPassword);
      setResetNewPassword("");
      setResetConfirmPassword("");
      setResetOtpCode("");
      setVerifiedResetCode("");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to reset password. Please check the code and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Sign Up Step 1: Submit Credentials & Dispatch OTP ─────────────────────
  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!trimmedEmail) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please verify.");
      return;
    }
    setIsLoading(true);
    try {
      await api.register(trimmedEmail, password, trimmedName);

      // Reset OTP states and start 30s cooldown — user must enter the 6-digit code from their email
      setOtpDigits(["", "", "", "", "", ""]);
      setSignupSlotsStatus("idle");
      setResendCooldown(30);
      setResendStatus(null);

      // Advance directly to Step 2: Email OTP Verification
      setSignUpStep(2);
    } catch (err: any) {
      setErrorMessage(err.message || "Registration failed. Email may already be in use.");
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Sign Up Step 2: Verification Handler (React Bits CodeSlots) ────────────
  const handleVerifyOtp = async (codeToVerify?: string) => {
    const code = codeToVerify || otpDigits.join("");
    if (code.length < 6) {
      setErrorMessage("Please enter all 6 digits of the verification code.");
      setSignupSlotsStatus("error");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await api.verifyOtp(email.trim(), code);
      setSignupSlotsStatus("success");

      const finalUser: User = res.user || {
        id: "u-" + Date.now(),
        email: email.trim(),
        fullName: fullName.trim(),
        role: "STUDENT",
        emailVerified: true,
      };

      if (res.token) {
        localStorage.setItem("certify_token", res.token);
      }
      localStorage.setItem("certify_user", JSON.stringify(finalUser));

      setTimeout(() => {
        onLoginSuccess(finalUser, res.token || "");
      }, 400);
    } catch (err: any) {
      setIsLoading(false);
      setSignupSlotsStatus("error");
      setErrorMessage(err.message || "Invalid or expired verification code. Please check your inbox or click Resend.");
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isLoading) return;
    setIsLoading(true);
    setErrorMessage("");
    setResendStatus(null);
    setSignupSlotsStatus("idle");

    try {
      const res = await api.resendOtp(email.trim());
      setResendStatus(res.message || "Fresh 6-digit code dispatched to your email!");
      setResendCooldown(30);
      setOtpDigits(["", "", "", "", "", ""]);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to resend verification code.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full relative flex flex-col items-center justify-center px-4 py-4 sm:py-6 bg-black font-['Plus_Jakarta_Sans',sans-serif] text-[#FEF5E5] antialiased selection:bg-[#E6CAA4] selection:text-[#2A170E] overflow-x-hidden">
      {/* Full-Page Silk Background */}
      <div className="fixed inset-0 z-0 pointer-events-none w-screen h-screen">
        <Silk
          speed={2.9}
          scale={0.4}
          color="#514369"
          noiseIntensity={1.7}
          rotation={3.2}
        />
      </div>

      {/* Top Left Navigation Back Button */}
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="fixed top-4 left-4 sm:top-5 sm:left-5 z-20 inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#FEF5E5] transition-colors cursor-pointer group font-medium px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] backdrop-blur-md"
        >
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span>Back to home</span>
        </button>
      )}

      {/* Unified Compact Card Container */}
      <div
        className="relative z-10 flex w-full transition-all duration-300 flex-col items-center justify-center gap-2.5 my-auto max-w-sm sm:max-w-[420px]"
      >
        {/* Brand Logo */}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onCancel?.();
          }}
          className="flex items-center justify-center cursor-pointer group transition-transform hover:scale-[1.02]"
          aria-label="Certify Home"
        >
          <img
            src="/certify-logo.webp"
            alt="Certify"
            fetchPriority="high"
            decoding="async"
            className="h-7 sm:h-8 w-auto object-contain brightness-110"
          />
        </a>

        {/* Clean Matte Obsidian Card */}
        <div
          data-slot="card"
          className="flex w-full flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 text-[#F5F3EE] shadow-[0_18px_40px_rgba(0,0,0,0.65)] relative overflow-hidden"
        >

          {/* ════════════════════════════════════════════════════════════════════
              MODE A: FORGOT PASSWORD / PASSWORD RESET (3-STEP FLOW)
             ════════════════════════════════════════════════════════════════════ */}
          {isForgotPassword ? (
            <>
              {/* ── STEP 1: Enter Account Email ── */}
              {forgotStep === 1 && (
                <>
                  <div className="grid auto-rows-min gap-1.5 text-center relative z-10">
                    <MailProvidersMark />
                    <h1 className="font-semibold text-lg sm:text-xl text-[#FEF5E5] tracking-tight">
                      Reset your password
                    </h1>
                    <p className="text-xs text-[#A1A1AA] leading-snug">
                      Enter your account email and we'll dispatch a 6-digit verification code.
                    </p>
                  </div>

                  <div className="relative z-10">
                    <form onSubmit={handleForgotPasswordSubmit} className="flex flex-col gap-3">
                      <div className="flex flex-col gap-1.5 text-left">
                        <label className="text-xs font-medium text-neutral-200" htmlFor="forgot-email">
                          Account Email
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                          <input
                            type="email"
                            id="forgot-email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="learner@certify.edu"
                            required
                            autoFocus
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      {errorMessage && (
                        <p className="text-xs text-red-400 font-medium bg-red-500/10 border border-red-500/20 py-2 px-3 rounded-md text-left">
                          {errorMessage}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading}
                        className={`${PRIMARY_CTA_CLASS} mt-1`}
                      >
                        {isLoading ? "SENDING CODE..." : "SEND VERIFICATION CODE"}
                      </button>

                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsForgotPassword(false);
                            setErrorMessage("");
                          }}
                          className="text-xs text-[#A1A1AA] hover:text-[#FEF5E5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <ArrowLeft className="size-3" /> Back to Sign In
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              )}

              {/* ── STEP 2: Verify 6-Digit Code via React Bits CodeSlots ── */}
              {forgotStep === 2 && (
                <>
                  <div className="grid auto-rows-min gap-1.5 text-center relative z-10">
                    <MailProvidersMark />
                    <h1 className="font-semibold text-lg sm:text-xl text-[#FEF5E5] tracking-tight">
                      Enter Verification Code
                    </h1>
                    <p className="text-xs text-[#A1A1AA] leading-snug">
                      We sent a 6-digit code to <span className="font-semibold text-white">{email}</span>.
                    </p>
                  </div>

                  <div className="relative z-10 flex flex-col gap-3">
                    <div className="flex flex-col gap-1 text-center">
                      <label className="text-xs font-medium text-[#FEF5E5] mb-1">
                        6-Digit Verification Code
                      </label>
                      <div className="flex justify-center py-1">
                        <CodeSlots
                          length={6}
                          value={resetOtpCode}
                          status={resetSlotsStatus}
                          onChange={(code) => {
                            setResetOtpCode(code);
                            if (resetSlotsStatus === "error") setResetSlotsStatus("idle");
                          }}
                          onComplete={async (code) => {
                            await handleVerifyResetOtp(code);
                          }}
                          autoFocus={true}
                          accentColor="#ffffff"
                          inkColor="#CEA4F2"
                          slotColor="#181724"
                          digitColor="#0c0c10"
                          dangerColor="#ff3b30"
                          slotSize={44}
                          gap={8}
                          radius={12}
                          bounce={0.2}
                          settle={0.3}
                          rise={8}
                          cascade={20}
                        />
                      </div>
                    </div>

                    {errorMessage && (
                      <p className="text-xs text-red-400 font-medium bg-red-500/10 border border-red-500/20 py-2 px-3 rounded-md text-left">
                        {errorMessage}
                      </p>
                    )}

                    {resetStatus && (
                      <p className="text-xs text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 py-2 px-3 rounded-md text-left">
                        {resetStatus}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => handleVerifyResetOtp()}
                      disabled={isLoading || resetOtpCode.length < 6}
                      className={`${PRIMARY_CTA_CLASS} mt-1`}
                    >
                      {isLoading ? "VERIFYING..." : "VERIFY CODE"}
                    </button>

                    {/* Resend & Change Email Row */}
                    <div className="flex items-center justify-between gap-3 text-xs text-[#A1A1AA] pt-1">
                      {resetCooldown > 0 ? (
                        <span className="text-[#71717A] text-[11px]">
                          Resend code in {resetCooldown}s
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendResetOtp}
                          disabled={isLoading}
                          className="text-[#CEA4F2] hover:underline font-semibold cursor-pointer disabled:opacity-50 text-[11px]"
                        >
                          Resend Code
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setForgotStep(1);
                          setErrorMessage("");
                        }}
                        className="text-[#A1A1AA] hover:text-[#FEF5E5] text-[11px] cursor-pointer"
                      >
                        Change Email
                      </button>
                    </div>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsForgotPassword(false);
                          setForgotStep(1);
                          setErrorMessage("");
                        }}
                        className="text-xs text-[#A1A1AA] hover:text-[#FEF5E5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <ArrowLeft className="size-3" /> Back to Sign In
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* ── STEP 3: Create & Confirm New Password ── */}
              {forgotStep === 3 && (
                <>
                  <div className="grid auto-rows-min gap-1.5 text-center relative z-10">
                    <div className="inline-flex items-center justify-center size-11 rounded-2xl bg-white/[0.04] border border-white/[0.1] text-white shadow-inner mb-1 mx-auto">
                      <Lock className="size-5 text-[#FEF5E5]" />
                    </div>
                    <h1 className="font-semibold text-lg sm:text-xl text-[#FEF5E5] tracking-tight">
                      Create New Password
                    </h1>
                    <p className="text-xs text-[#A1A1AA] leading-snug">
                      Enter and confirm your new password to regain access to your account.
                    </p>
                  </div>

                  <div className="relative z-10">
                    <form onSubmit={handleResetPasswordSubmit} className="flex flex-col gap-3">
                      {/* New Password */}
                      <div className="flex flex-col gap-1.5 text-left">
                        <label className="text-xs font-medium text-neutral-200" htmlFor="reset-new-password">
                          New Password
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                          <input
                            type="password"
                            id="reset-new-password"
                            value={resetNewPassword}
                            onChange={(e) => setResetNewPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            required
                            autoFocus
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      {/* Confirm New Password */}
                      <div className="flex flex-col gap-1.5 text-left">
                        <label className="text-xs font-medium text-neutral-200" htmlFor="reset-confirm-password">
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                          <input
                            type="password"
                            id="reset-confirm-password"
                            value={resetConfirmPassword}
                            onChange={(e) => setResetConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                            required
                            className={`h-10 w-full min-w-0 rounded-xl border bg-[#09090C] pl-9 pr-3 py-1 text-xs transition-colors outline-none text-[#F4F2ED] placeholder-[#686872] ${
                              resetConfirmPassword && resetConfirmPassword !== resetNewPassword
                                ? "border-rose-500/70"
                                : "border-white/[0.1] hover:border-white/[0.18] focus:border-white/[0.32]"
                            }`}
                          />
                        </div>
                      </div>

                      {errorMessage && (
                        <p className="text-xs text-red-400 font-medium bg-red-500/10 border border-red-500/20 py-2 px-3 rounded-md text-left">
                          {errorMessage}
                        </p>
                      )}

                      {resetStatus && (
                        <p className="text-xs text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 py-2 px-3 rounded-md text-left">
                          {resetStatus}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading}
                        className={`${PRIMARY_CTA_CLASS} mt-1`}
                      >
                        {isLoading ? "UPDATING PASSWORD..." : "RESET PASSWORD"}
                      </button>

                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsForgotPassword(false);
                            setForgotStep(1);
                            setErrorMessage("");
                          }}
                          className="text-xs text-[#A1A1AA] hover:text-[#FEF5E5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <ArrowLeft className="size-3" /> Back to Sign In
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              )}
            </>
          ) : !isSignUp ? (
            <>
              {/* Header */}
              <div className="grid auto-rows-min gap-1 text-center relative z-10">
                <h1 className="font-semibold text-lg sm:text-xl text-[#FEF5E5] tracking-tight">
                  Welcome back
                </h1>
                <p className="text-xs sm:text-[13px] text-[#A1A1AA] leading-snug">
                  Sign in to access your Socratic workspace and verified ledger.
                </p>
              </div>

              {/* Form Content */}
              <div className="relative z-10">
                <form onSubmit={handleSignIn} className="flex flex-col gap-3.5">
                  <GoogleAuthButton label="Continue with Google" />

                  <div className="flex items-center gap-2.5 my-0.5">
                    <div className="h-px flex-1 bg-white/[0.08]" />
                    <span className="text-[10px] font-medium text-[#71717A] uppercase tracking-[0.14em]">
                      or continue with email
                    </span>
                    <div className="h-px flex-1 bg-white/[0.08]" />
                  </div>

                  <div className="flex flex-col gap-1.5 text-left">
                    <label className="text-xs font-medium text-neutral-200" htmlFor="signin-email">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                      <input
                        type="email"
                        id="signin-email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="learner@certify.edu"
                        required
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 text-left">
                    <label className="text-xs font-medium text-neutral-200" htmlFor="signin-password">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                      <input
                        type={showPassword ? "text" : "password"}
                        id="signin-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className={`${INPUT_CLASS} pr-9`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-3 text-[#71717A] hover:text-neutral-200 transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      </button>
                    </div>
                  </div>

                  {resetSuccessMessage && (
                    <p className="text-xs text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 py-2 px-3 rounded-xl text-left">
                      {resetSuccessMessage}
                    </p>
                  )}

                  {errorMessage && (
                    <p className="text-xs text-red-400 font-medium bg-red-500/10 border border-red-500/20 py-2 px-3 rounded-xl text-left">
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`${PRIMARY_CTA_CLASS} mt-1`}
                  >
                    {isLoading ? "SIGNING IN..." : "SIGN IN"}
                  </button>

                  <div className="flex flex-col items-center gap-1.5 pt-1.5">
                    <p className="text-xs text-[#A1A1AA] text-center">
                      Don&apos;t have an account?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setIsSignUp(true);
                          setSignUpStep(1);
                          setErrorMessage("");
                        }}
                        className="underline underline-offset-4 hover:text-white cursor-pointer text-[#E5E5EA] font-bold uppercase tracking-wider text-[11px] transition-colors"
                      >
                        SIGN UP
                      </button>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(true);
                        setForgotStep(1);
                        setErrorMessage("");
                        setResetSuccessMessage("");
                      }}
                      className="text-[11px] text-[#8E8E98] hover:text-[#FEF5E5] cursor-pointer transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : (
            /* ════════════════════════════════════════════════════════════════════
               MODE B: MINIMAL SIGN UP (STEP 1: DETAILS | STEP 2: VERIFY OTP)
               ════════════════════════════════════════════════════════════════════ */
            <>
              {signUpStep === 1 ? (
                <>
                  {/* Header */}
                  <div className="grid auto-rows-min gap-1 text-center relative z-10">
                    <h1 className="font-semibold text-lg sm:text-xl text-[#FEF5E5] tracking-tight">
                      Create an account
                    </h1>
                    <p className="text-xs sm:text-[13px] text-[#A1A1AA] leading-snug">
                      Enter your details to register your workspace.
                    </p>
                  </div>

                  <div className="relative z-10">
                    <form onSubmit={handleStep1Submit} className="flex flex-col gap-3.5">
                      <GoogleAuthButton label="Sign up with Google" />

                      <div className="flex items-center gap-2.5 my-0.5">
                        <div className="h-px flex-1 bg-white/[0.08]" />
                        <span className="text-[10px] font-medium text-[#71717A] uppercase tracking-[0.14em]">
                          or register with email
                        </span>
                        <div className="h-px flex-1 bg-white/[0.08]" />
                      </div>

                      {/* Full Name */}
                      <div className="flex flex-col gap-1.5 text-left">
                        <label className="text-xs font-medium text-neutral-200" htmlFor="signup-name">
                          Full Name
                        </label>
                        <div className="relative">
                          <UserIcon className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                          <input
                            type="text"
                            id="signup-name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Alex Chen"
                            required
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      {/* Email Address */}
                      <div className="flex flex-col gap-1.5 text-left">
                        <label className="text-xs font-medium text-neutral-200" htmlFor="signup-email">
                          Email address
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                          <input
                            type="email"
                            id="signup-email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="learner@certify.edu"
                            required
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      {/* Password */}
                      <div className="flex flex-col gap-1.5 text-left">
                        <label className="text-xs font-medium text-neutral-200" htmlFor="signup-password">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                          <input
                            type={showPassword ? "text" : "password"}
                            id="signup-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            required
                            className={`${INPUT_CLASS} pr-9`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="absolute right-3 top-3 text-[#71717A] hover:text-neutral-200 transition-colors cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                          </button>
                        </div>
                      </div>

                      {/* Confirm Password */}
                      <div className="flex flex-col gap-1.5 text-left">
                        <label className="text-xs font-medium text-neutral-200" htmlFor="signup-confirm">
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-3 size-3.5 text-[#71717A]" />
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            id="signup-confirm"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter password"
                            required
                            className={`h-10 w-full min-w-0 rounded-xl border bg-[#09090C] pl-9 pr-9 py-1 text-xs transition-colors outline-none text-[#F4F2ED] placeholder-[#686872] ${
                              confirmPassword && confirmPassword !== password
                                ? "border-rose-500/70"
                                : "border-white/[0.1] hover:border-white/[0.18] focus:border-white/[0.32]"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                            className="absolute right-3 top-3 text-[#71717A] hover:text-neutral-200 transition-colors cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                          </button>
                        </div>
                      </div>

                      {errorMessage && (
                        <p className="text-xs text-red-400 font-medium bg-red-500/10 border border-red-500/20 py-2 px-3 rounded-xl text-left">
                          {errorMessage}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading}
                        className={`${PRIMARY_CTA_CLASS} mt-1`}
                      >
                        {isLoading ? "CREATING ACCOUNT..." : "SIGN UP"}
                      </button>

                      <div className="flex flex-col items-center gap-1.5 pt-1.5">
                        <p className="text-xs text-[#A1A1AA] text-center">
                          Already have an account?{" "}
                          <button
                            type="button"
                            onClick={() => {
                              setIsSignUp(false);
                              setErrorMessage("");
                            }}
                            className="underline underline-offset-4 hover:text-white cursor-pointer text-[#E5E5EA] font-bold uppercase tracking-wider text-[11px] transition-colors"
                          >
                            SIGN IN
                          </button>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSignUp(false);
                            setIsForgotPassword(true);
                            setForgotStep(1);
                            setErrorMessage("");
                            setResetSuccessMessage("");
                          }}
                          className="text-[11px] text-[#8E8E98] hover:text-[#FEF5E5] cursor-pointer transition-colors"
                        >
                          Forgot password?
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              ) : (
                <>
                  {/* Step 2: Verification Code */}
                  <div className="grid auto-rows-min gap-1.5 text-center relative z-10">
                    <MailProvidersMark />
                    <h1 className="font-semibold text-lg sm:text-xl text-[#FEF5E5] tracking-tight">
                      Enter Verification Code
                    </h1>
                    <p className="text-xs text-[#A1A1AA] leading-snug">
                      We sent a 6-digit code to <span className="font-semibold text-white">{email}</span>.
                    </p>
                  </div>

                  <div className="relative z-10 flex flex-col gap-3">
                    <div className="flex flex-col gap-1 text-center">
                      <label className="text-xs font-medium text-[#FEF5E5] mb-1">
                        6-Digit Verification Code
                      </label>
                      <div className="flex justify-center py-1">
                        <CodeSlots
                          length={6}
                          value={otpDigits.join("")}
                          status={signupSlotsStatus}
                          onChange={(code) => {
                            const arr = Array.from({ length: 6 }, (_, i) => code[i] || "");
                            setOtpDigits(arr);
                            if (signupSlotsStatus === "error") setSignupSlotsStatus("idle");
                          }}
                          onComplete={async (code) => {
                            await handleVerifyOtp(code);
                          }}
                          autoFocus={true}
                          accentColor="#ffffff"
                          inkColor="#CEA4F2"
                          slotColor="#181724"
                          digitColor="#0c0c10"
                          dangerColor="#ff3b30"
                          slotSize={44}
                          gap={8}
                          radius={12}
                          bounce={0.2}
                          settle={0.3}
                          rise={8}
                          cascade={20}
                        />
                      </div>
                    </div>

                    {errorMessage && (
                      <p className="text-xs text-red-400 font-medium bg-red-500/10 border border-red-500/20 py-2 px-3 rounded-md text-left">
                        {errorMessage}
                      </p>
                    )}

                    {resendStatus && (
                      <p className="text-xs text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 py-2 px-3 rounded-md text-left">
                        {resendStatus}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => handleVerifyOtp()}
                      disabled={isLoading || otpDigits.join("").length < 6}
                      className={`${PRIMARY_CTA_CLASS} mt-1`}
                    >
                      {isLoading ? "VERIFYING..." : "VERIFY ACCOUNT"}
                    </button>

                    {/* Resend & Change Email Row */}
                    <div className="flex items-center justify-between gap-3 text-xs text-[#A1A1AA] pt-1">
                      {resendCooldown > 0 ? (
                        <span className="text-[#71717A] text-[11px]">
                          Resend code in {resendCooldown}s
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendOtp}
                          disabled={isLoading}
                          className="text-[#CEA4F2] hover:underline font-semibold cursor-pointer disabled:opacity-50 text-[11px]"
                        >
                          Resend Code
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSignUpStep(1);
                          setErrorMessage("");
                        }}
                        className="text-[#A1A1AA] hover:text-[#FEF5E5] text-[11px] cursor-pointer"
                      >
                        Change Email
                      </button>
                    </div>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSignUp(false);
                          setSignUpStep(1);
                          setErrorMessage("");
                        }}
                        className="text-xs text-[#A1A1AA] hover:text-[#FEF5E5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <ArrowLeft className="size-3" /> Back to Sign In
                      </button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
};
