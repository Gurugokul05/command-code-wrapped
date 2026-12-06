"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "solid" | "outline" | "ghost";

/**
 * Retro game-button styling: hard 3px border, stepped drop shadow, and a
 * translate-on-active that reads like a physical button press.
 */
export function PixelButton({
  children,
  variant = "outline",
  accent = "#4ade80",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  accent?: string;
  children: ReactNode;
}) {
  const base =
    "font-pixel px-3 py-2 text-[10px] uppercase tracking-wider transition-none " +
    "border-[3px] active:translate-x-[2px] active:translate-y-[2px] disabled:opacity-40 " +
    "disabled:cursor-not-allowed select-none";

  const style: React.CSSProperties =
    variant === "solid"
      ? {
          background: accent,
          color: "#070b08",
          borderColor: "#070b08",
          boxShadow: "4px 4px 0 #000",
        }
      : variant === "outline"
        ? {
            background: "#070b08",
            color: accent,
            borderColor: accent,
            boxShadow: "4px 4px 0 #000",
          }
        : {
            background: "transparent",
            color: accent,
            borderColor: "transparent",
            boxShadow: "none",
          };

  return (
    <button
      type="button"
      className={`${base} ${className}`}
      style={style}
      {...props}
    >
      {children}
    </button>
  );
}
