"use client";

import { useEffect, useRef, useState } from "react";

import { formatNumber, formatTokens } from "@/lib/format";
import { useReducedMotion } from "./ReducedMotion";

type Props = {
  value: number | null;
  /** Decimal places to preserve while counting. */
  decimals?: number;
  /** Total tick count; each tick is one discrete step (sprite feel). */
  steps?: number;
  className?: string;
  ariaLabel?: string;
  /** Accent used for the finishing "ding" flash. */
  accent?: string;
  /** Render compact token counts (1.2M) instead of full digits. */
  tokens?: boolean;
};

/**
 * Stepped count-up: increments in discrete ticks (no easing curves), flickers
 * a random digit mid-count, then pops with a brief scale bump ("ding") when it
 * lands. Reduced motion renders the final value immediately.
 */
export function CountUp({
  value,
  decimals = 0,
  steps = 14,
  className,
  ariaLabel,
  accent = "#4ade80",
  tokens = false,
}: Props) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value === null ? 0 : value);
  const [flicker, setFlicker] = useState(false);
  const [ding, setDing] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (value === null) return;
    if (reduced) {
      setDisplay(value);
      setFlicker(false);
      setDing(false);
      return;
    }

    const from = 0;
    const to = value;
    let tick = 0;
    setDisplay(from);
    setDing(false);

    timer.current = setInterval(() => {
      tick += 1;
      const t = tick / steps;
      if (t >= 1) {
        setDisplay(to);
        setFlicker(false);
        setDing(true);
        if (timer.current) clearInterval(timer.current);
        setTimeout(() => setDing(false), 220);
        return;
      }
      // Sprite-ish: jump in uneven increments, occasionally flicker a digit.
      const eased = 1 - Math.pow(1 - t, 2);
      setDisplay(from + (to - from) * eased);
      setFlicker(tick % 4 === 0);
    }, 55);

    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [value, reduced, steps]);

  if (value === null) {
    return (
      <span className={className} aria-label={ariaLabel ?? "no data"}>
        —
      </span>
    );
  }

  const rounded = tokens
    ? formatTokens(Math.round(display))
    : decimals > 0
      ? display.toFixed(decimals)
      : formatNumber(Math.round(display));

  return (
    <span
      className={className}
      aria-label={ariaLabel}
      style={{
        display: "inline-block",
        transform: ding ? "scale(1.12)" : "scale(1)",
        transition: "transform 0.08s steps(2, end)",
        textShadow: ding ? `0 0 0 ${accent}` : undefined,
        color: ding ? accent : undefined,
      }}
    >
      <span aria-hidden="true" style={{ opacity: flicker ? 0.55 : 1 }}>
        {rounded}
      </span>
      <span className="sr-only">{ariaLabel ?? formatNumber(value)}</span>
    </span>
  );
}
