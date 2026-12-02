import React, { useEffect, useState } from "react";
import type { User } from "../../types/index.js";

export interface UserAvatarProps {
  user?: User | null;
  imageOverride?: string | null;
  alt?: string;
  className?: string;
  textClassName?: string;
}

/**
 * Extracts the uppercase first initial from a registered user's fullName, name, or email.
 */
export function getUserInitial(user?: User | null, fallbackName?: string): string {
  const raw = (
    user?.fullName ||
    user?.name ||
    user?.email ||
    fallbackName ||
    "L"
  ).trim();
  const match = raw.match(/[A-Za-z0-9]/);
  return (match ? match[0] : raw.charAt(0) || "L").toUpperCase();
}

/**
 * Resolves a custom uploaded or OAuth profile image URL, ignoring legacy default placeholder paths.
 */
export function resolveCustomAvatarSrc(
  user?: User | null,
  imageOverride?: string | null
): string | null {
  const candidate = imageOverride !== undefined ? imageOverride : user?.image;
  if (!candidate || typeof candidate !== "string") return null;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed === "/user-avatar.jpg") return null;
  return trimmed;
}

/**
 * Reads a local image file and downscales large raster images to 256x256 JPEG/WebP
 * so profile uploads persist cleanly in PostgreSQL and sync instantaneously.
 */
export function readAndNormalizeAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file (PNG, JPG, GIF, or WebP)."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error("File size exceeds 5MB limit. Please choose a smaller image."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read selected image file."));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      // Preserve small images & animated GIFs directly under 250KB
      if (file.type === "image/gif" || dataUrl.length <= 250_000) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL("image/webp", 0.88));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Unified User Avatar rendering either the user's custom image or their uppercase first initial.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  imageOverride,
  alt,
  className = "w-full h-full",
  textClassName = "text-sm",
}) => {
  const src = resolveCustomAvatarSrc(user, imageOverride);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const initial = getUserInitial(user, alt);
  const displayAlt = alt || user?.fullName || user?.name || user?.email || "Learner";

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={displayAlt}
        onError={() => setImgFailed(true)}
        className={`object-cover ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={displayAlt}
      style={{
        background:
          "radial-gradient(circle at 28% 20%, #4b2788 0%, #241145 48%, #0d0718 100%)",
        boxShadow:
          "inset 0 1px 1.5px rgba(255, 255, 255, 0.52), inset 0 -2px 4px rgba(167, 139, 250, 0.3)",
      }}
      className={`relative overflow-hidden flex items-center justify-center select-none ${className}`}
    >
      {/* Top glossy glass specular dome */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[8%] top-[4%] h-[46%] rounded-full bg-gradient-to-b from-white/35 via-white/10 to-transparent"
      />
      {/* Subtle diagonal metallic shimmer sweep */}
      <span
        aria-hidden="true"
        className="certify-monogram-sheen pointer-events-none absolute inset-y-0 left-0 w-[55%] bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />
      {/* Stylish shiny serif monogram letter */}
      <span
        className={`relative z-10 font-monogram certify-monogram-letter leading-none tracking-tight translate-y-[-0.02em] ${textClassName}`}
      >
        {initial}
      </span>
    </div>
  );
};
