"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { useReducedMotion } from "../ReducedMotion";

/**
 * Pixel block-wipe transition. When `trigger` changes, a grid of squares wipes
 * across the card (stepped, not smooth), covering then revealing the new slide.
 * Under reduced motion the wipe is skipped entirely.
 */
export function BlockWipe({
  trigger,
  accent,
  children,
}: {
  trigger: number;
  accent: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const [wiping, setWiping] = useState(false);
  const [prev, setPrev] = useState(trigger);

  useEffect(() => {
    if (trigger === prev) return;
    setPrev(trigger);
    if (reduced) return;
    setWiping(true);
    const t = setTimeout(() => setWiping(false), 340);
    return () => clearTimeout(t);
  }, [trigger, prev, reduced]);

  if (reduced) {
    return <div className="absolute inset-0">{children}</div>;
  }

  // 8x12 grid of blocks that wipe in a diagonal sweep.
  const COLS = 6;
  const ROWS = 10;

  return (
    <div className="absolute inset-0">
      {children}
      <AnimatePresence>
        {wiping && (
          <motion.div
            className="pointer-events-none absolute inset-0 z-40 grid"
            style={{
              gridTemplateColumns: `repeat(${COLS}, 1fr)`,
              gridTemplateRows: `repeat(${ROWS}, 1fr)`,
            }}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.001 }}
            aria-hidden="true"
          >
            {Array.from({ length: COLS * ROWS }, (_, i) => {
              const col = i % COLS;
              const row = Math.floor(i / COLS);
              const delay = (col + row) * 0.012;
              return (
                <motion.span
                  key={i}
                  style={{ backgroundColor: accent }}
                  initial={{ opacity: 0.9 }}
                  animate={{ opacity: [0.9, 0.9, 0] }}
                  transition={{
                    duration: 0.34,
                    delay,
                    times: [0, 0.5, 1],
                    ease: "linear",
                  }}
                />
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
