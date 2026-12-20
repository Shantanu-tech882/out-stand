"use client";

import { useMemo } from "react";
import Image from "next/image";
import { AVATAR_PRESETS, isSafeAvatarImageSource } from "@/lib/avatar-storage";
import { AppIcon } from "@/components/ui/app-icon";

interface UserAvatarProps {
  avatar?: string | null;
  name?: string | null;
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-14 h-14 text-lg",
  xl: "w-20 h-20 text-2xl",
  "2xl": "w-24 h-24 text-3xl",
};

const ICON_SIZE_CLASSES = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-2xl",
  xl: "text-4xl",
  "2xl": "text-5xl",
};

export function UserAvatar({
  avatar,
  name,
  size = "md",
  className = "",
}: UserAvatarProps) {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const iconSizeClass = ICON_SIZE_CLASSES[size] || ICON_SIZE_CLASSES.md;

  const initial = useMemo(() => {
    if (!name || !name.trim()) return "S";
    return name.trim().charAt(0).toUpperCase();
  }, [name]);

  const preset = useMemo(() => {
    if (!avatar || !avatar.startsWith("preset:")) return null;
    return AVATAR_PRESETS.find((p) => p.id === avatar) || AVATAR_PRESETS[0];
  }, [avatar]);

  // 1. Custom uploaded image (validated Data URL or safe image URL)
  if (
    avatar &&
    !avatar.startsWith("preset:") &&
    isSafeAvatarImageSource(avatar)
  ) {
    return (
      <span
        suppressHydrationWarning
        className={`relative rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-surface-2 border border-border/80 shadow-inner ${sizeClass} ${className}`}
      >
        <Image
          src={avatar}
          alt={name ? `${name}'s avatar` : "User avatar"}
          fill
          unoptimized
          sizes="96px"
          className="object-cover"
        />
      </span>
    );
  }

  // 2. Curated Preset Avatar
  if (preset) {
    return (
      <span
        suppressHydrationWarning
        className={`relative rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-gradient-to-tr ${preset.gradient} text-white shadow-md border border-white/20 ${sizeClass} ${className}`}
        title={preset.name}
      >
        <AppIcon name={preset.svgIcon} className={`select-none ${iconSizeClass}`} />
      </span>
    );
  }

  // 3. Fallback Initial Avatar (Stylish gradient with user initial)
  return (
    <span
      suppressHydrationWarning
      className={`relative rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-gradient-to-br from-primary via-indigo-600 to-violet-700 text-white font-bold tracking-wider shadow-sm border border-white/10 ${sizeClass} ${className}`}
    >
      <span suppressHydrationWarning className="select-none">
        {initial}
      </span>
    </span>
  );
}

