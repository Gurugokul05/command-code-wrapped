"use client";

/**
 * Segmented pixel progress bar. Each segment is a hard-edged block; filled
 * segments use the slide accent, empty ones a dim outline. No rounding.
 */
export function PixelProgress({
  total,
  active,
  accent,
}: {
  total: number;
  active: number;
  accent: string;
}) {
  return (
    <div
      className="flex items-center gap-1"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={active + 1}
      aria-label={`Slide ${active + 1} of ${total}`}
    >
      {Array.from({ length: total }, (_, i) => {
        const filled = i <= active;
        return (
          <span
            key={i}
            className="h-2 flex-1 border-2"
            style={{
              borderColor: filled ? accent : "#2a3a2c",
              backgroundColor: filled ? accent : "transparent",
            }}
          />
        );
      })}
    </div>
  );
}
