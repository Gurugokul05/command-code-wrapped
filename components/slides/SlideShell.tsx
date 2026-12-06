"use client";

import type { Palette } from "@/lib/palettes";
import { StarField } from "../pixel/StarField";

type SlideShellProps = {
  palette: Palette;
  index: number;
  total: number;
  title: string;
  children: React.ReactNode;
};

/**
 * Full-bleed card frame shared by every slide. Retro-game chrome: flat dark
 * base, pixel star field, a dithered accent strip, scanlines, and a pixel
 * header. No gradients, blurs, glows, or rounded corners.
 */
export function SlideShell({
  palette,
  index,
  total,
  title,
  children,
}: SlideShellProps) {
  return (
    <div
      className="scanlines relative isolate flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: palette.base }}
    >
      <StarField color={palette.accent} seed={index * 13 + 3} count={36} />

      {/* Dithered accent strip beside the header, instead of a glow. */}
      <div
        aria-hidden="true"
        className="dither absolute left-0 top-0 z-0 h-2 w-full"
        style={{ color: palette.accent }}
      />

      <div className="no-scrollbar relative z-10 flex flex-1 flex-col overflow-y-auto px-5 pb-28 pt-8 sm:px-7">
        <header className="mb-4 flex items-center gap-3">
          <span className="pixel-label" style={{ color: palette.accent }}>
            {String(index + 1).padStart(2, "0")}/{String(total).padStart(2, "0")}
          </span>
          <span
            aria-hidden="true"
            className="h-[3px] flex-1"
            style={{ backgroundColor: palette.accent, opacity: 0.5 }}
          />
          <span className="pixel-label text-[#8fb08a]">{title}</span>
        </header>

        <div className="flex flex-1 flex-col justify-center py-2">{children}</div>
      </div>
    </div>
  );
}
