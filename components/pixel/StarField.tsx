"use client";

import { useMemo } from "react";

import { useReducedMotion } from "../ReducedMotion";

/**
 * A pixel star field: deterministic pseudo-random dots that twinkle with a
 * stepped animation. Rendered as absolutely-positioned 2-3px squares so it
 * reads as pixel art (no blur, no glow). Static under reduced motion.
 */
export function StarField({
  count = 42,
  color = "#d8f3c8",
  seed = 7,
}: {
  count?: number;
  color?: string;
  seed?: number;
}) {
  const reduced = useReducedMotion();

  const stars = useMemo(() => {
    // Simple deterministic PRNG so the layout is stable across renders.
    let s = seed >>> 0;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 0xffffffff;
    };
    return Array.from({ length: count }, () => {
      const size = rand() > 0.75 ? 3 : 2;
      return {
        left: `${Math.round(rand() * 100)}%`,
        top: `${Math.round(rand() * 100)}%`,
        size,
        delay: `${(rand() * 3).toFixed(2)}s`,
        dur: `${(1.5 + rand() * 2).toFixed(2)}s`,
        bright: rand() > 0.6,
      };
    });
  }, [count, seed]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {stars.map((st, i) => (
        <span
          key={i}
          className="absolute"
          style={{
            left: st.left,
            top: st.top,
            width: st.size,
            height: st.size,
            backgroundColor: color,
            opacity: st.bright ? 0.7 : 0.3,
            animation: reduced
              ? undefined
              : `px-twinkle ${st.dur} steps(2, end) ${st.delay} infinite`,
          }}
        />
      ))}
    </div>
  );
}
