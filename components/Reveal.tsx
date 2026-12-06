"use client";

import { motion } from "framer-motion";

import { useReducedMotion } from "./ReducedMotion";

type RevealProps = {
  children: React.ReactNode;
  delay?: number;
  /** Kept for API compatibility; stepped reveal uses a fixed offset. */
  y?: number;
  className?: string;
};

/**
 * Stepped entrance: appears in discrete jumps (opacity + small offset) so it
 * reads like a sprite appearing rather than a smooth web fade. Reduced motion
 * renders the plain element immediately.
 */
export function Reveal({ children, delay = 0, className }: RevealProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: [0, 0, 1, 1], y: [8, 8, 0, 0] }}
      transition={{
        duration: 0.24,
        delay,
        times: [0, 0.34, 0.67, 1],
        ease: "linear",
      }}
    >
      {children}
    </motion.div>
  );
}
