import React, { useId } from "react";

interface IconProps {
  className?: string;
}

/** Handcrafted Gmail SVG matching the 4-color folded M mark. */
export const GmailLogoSvg: React.FC<IconProps> = ({ className = "w-7 h-auto shrink-0" }) => (
  <svg className={className} viewBox="50 40 92 70" fill="none" aria-hidden="true">
    <path fill="#4285F4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6z" />
    <path fill="#34A853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15z" />
    <path fill="#FBBC04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2z" />
    <path fill="#EA4335" d="M72 74V48l24 18 24-18v26L96 92z" />
    <path fill="#C5221F" d="M52 51v8l20 15V48l-5.6-4.2C60.46 39.35 52 43.58 52 51z" />
  </svg>
);

/** Handcrafted modern Outlook SVG with layered diagonal flap bands and front "O" badge. */
export const OutlookLogoSvg: React.FC<IconProps> = ({ className = "w-7 h-7 shrink-0" }) => {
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
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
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
        <rect x="10" y="8" width="104" height="104" fill={`url(#${backGradId})`} />
        <g transform="translate(14 42) rotate(-34.5)">
          <rect x="-12" y="15" width="82" height="25" rx="12.5" fill={`url(#${band2GradId})`} />
          <rect x="-12" y="-2" width="73" height="23" rx="11.5" fill={`url(#${band1GradId})`} />
        </g>
        <path d="M52 84 L112 41 V114 H50 Z" fill={`url(#${rightFoldGradId})`} />
        <path d="M10 42 L76 89 C84 95 82 106 71 112 H10 Z" fill={`url(#${leftFoldGradId})`} />
      </g>

      <g filter={`url(#${badgeShadowId})`}>
        <rect x="4" y="58" width="46" height="46" rx="11" fill={`url(#${badgeGradId})`} />
        <ellipse cx="27" cy="81" rx="9" ry="11.2" stroke="#FFFFFF" strokeWidth="4.8" />
      </g>
    </svg>
  );
};

/** Paired Gmail + Outlook provider showcase for verification / reset headers. */
export const MailProvidersMark: React.FC = () => (
  <div className="inline-flex items-center justify-center gap-2.5 mx-auto mb-1.5" aria-hidden="true">
    <div className="size-11 rounded-xl bg-[#18181D] border border-white/[0.09] flex items-center justify-center p-2">
      <GmailLogoSvg />
    </div>
    <div className="size-11 rounded-xl bg-[#18181D] border border-white/[0.09] flex items-center justify-center p-2">
      <OutlookLogoSvg />
    </div>
  </div>
);
