"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "../ReducedMotion";
import { SlideShell } from "./SlideShell";
import { PixelIcon } from "../pixel/PixelIcon";
import { ARCHETYPE_ICON } from "../pixel/archetypeIcons";
import type { Wrapped } from "@/lib/types";
import { COLORS, PALETTES } from "@/lib/palettes";
import { archetypeTitle } from "@/lib/archetypes";

type Phase = "loading" | "shake" | "reveal";

/** Font-size bounds for the fit-to-width archetype name. */
const TITLE_MAX = 40;
const TITLE_MIN = 16;

/**
 * Fit-to-width: render the longest word in an offscreen nowrap probe styled
 * exactly like the title, measure it, and scale so it fits the h2's box. Re-runs
 * after the pixel font loads and on resize. Never breaks mid-word.
 */
function useFitTitle(
  text: string,
  _maxWidthHint: number,
  h2Ref: React.RefObject<HTMLHeadingElement | null>,
  probeRef: React.RefObject<HTMLSpanElement | null>,
): number {
  const [size, setSize] = useState(TITLE_MAX);

  useEffect(() => {
    const longest = text
      .split(/\s+/)
      .reduce((a, b) => (b.length > a.length ? b : a), "X");

    const fit = () => {
      const h2 = h2Ref.current;
      const probe = probeRef.current;
      if (!h2 || !probe) return;
      const box = h2.clientWidth;
      if (box <= 0) return;
      // Measure the longest word at a known reference size.
      const REF = 40;
      probe.textContent = longest;
      probe.style.fontSize = `${REF}px`;
      const w = probe.getBoundingClientRect().width;
      if (w <= 0) return;
      // Leave a 4% safety margin for letter-spacing rounding.
      const scaled = Math.floor(((box * 0.96) / w) * REF);
      setSize(Math.max(TITLE_MIN, Math.min(TITLE_MAX, scaled)));
    };

    fit();
    if (typeof document !== "undefined" && "fonts" in document) {
      // Re-fit once fonts are ready, then a few more times on a short schedule
      // in case the fixed-width font swaps in slightly later.
      document.fonts.ready.then(fit).catch(() => {});
    }
    const timers = [80, 200, 500, 1000].map((ms) => setTimeout(fit, ms));
    return () => timers.forEach(clearTimeout);
  }, [text, h2Ref, probeRef]);

  return size;
}

export function ArchetypeSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.archetype;
  const reduced = useReducedMotion();
  const archetype = data.archetype;
  const icon = ARCHETYPE_ICON[archetype?.key ?? "balanced"] ?? "star";

  const [phase, setPhase] = useState<Phase>(reduced ? "reveal" : "loading");
  const [cardWidth, setCardWidth] = useState(0);
  const measureRef = useRef<HTMLDivElement>(null);
  const h2Ref = useRef<HTMLHeadingElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (reduced) {
      setPhase("reveal");
      return;
    }
    setPhase("loading");
    const t1 = setTimeout(() => setPhase("shake"), 900);
    const t2 = setTimeout(() => setPhase("reveal"), 1350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [reduced, index]);

  // Measure the card's inner width (responsive) to fit the title.
  useEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const update = () => setCardWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const title = (archetype?.title ?? "The Coder").toUpperCase();
  const titleSize = useFitTitle(title, Math.max(0, cardWidth - 8), h2Ref, probeRef);

  // "ALSO:" — the next two scores after the winner.
  const also = archetype
    ? [...new Set(
        [
          archetype.runnerUp,
          ...archetype.ranked.slice(1, 3).map((r) => r.key),
        ].filter((k): k is NonNullable<typeof k> => Boolean(k)),
      )]
        .filter((k) => k !== archetype.key)
        .slice(0, 2)
        .map((k) => archetypeTitle(k))
    : [];

  const confetti = Array.from({ length: 18 }, (_, i) => i);
  const confettiColors = [COLORS.green, COLORS.amber, COLORS.pink, COLORS.cyan, COLORS.yellow, COLORS.red];

  return (
    <SlideShell palette={palette} index={index} total={total} title="Archetype">
      {/* Invisible width reference + nowrap probe for the fit-to-width title. */}
      <div ref={measureRef} className="pointer-events-none absolute inset-x-5 h-0" aria-hidden="true" />
      <span
        ref={probeRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 whitespace-nowrap opacity-0"
        style={{
          fontFamily: "var(--font-pixel), 'Press Start 2P', monospace",
          letterSpacing: "0.01em",
        }}
      />

      <div className="flex flex-1 flex-col gap-3">
        <p className="pixel-label" style={{ color: palette.accent2 }}>
          Your coding archetype
        </p>

        {phase === "loading" && (
          <div className="space-y-3">
            <p className="pixel-h2 text-[#d8f3c8]">Analyzing…</p>
            <div className="flex gap-1">
              {Array.from({ length: 8 }, (_, i) => (
                <motion.span
                  key={i}
                  className="h-2 w-3"
                  style={{ backgroundColor: palette.accent }}
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.1, ease: "linear" }}
                />
              ))}
            </div>
          </div>
        )}

        {phase !== "loading" && (
          <motion.div
            className="relative flex flex-1 flex-col justify-between gap-2.5"
            animate={phase === "shake" ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
            transition={{ duration: 0.32, ease: "linear" }}
          >
            {phase === "reveal" && !reduced && (
              <>
                <motion.span
                  className="pointer-events-none absolute inset-0 z-20"
                  style={{ backgroundColor: palette.accent }}
                  initial={{ opacity: 0.85 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: "linear" }}
                  aria-hidden="true"
                />
                <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
                  {confetti.map((i) => {
                    const angle = (i / confetti.length) * Math.PI * 2;
                    const dist = 70 + (i % 5) * 22;
                    return (
                      <motion.span
                        key={i}
                        className="absolute left-1/2 top-1/3"
                        style={{ width: 6, height: 6, backgroundColor: confettiColors[i % confettiColors.length] }}
                        initial={{ x: 0, y: 0, opacity: 1 }}
                        animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, opacity: [1, 1, 0] }}
                        transition={{ duration: 0.6, times: [0, 0.6, 1], ease: "linear" }}
                      />
                    );
                  })}
                </div>
              </>
            )}

            {/* Top: icon + score chip + fit-to-width name. */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center justify-center gap-3">
                <div
                  className="flex h-12 w-12 flex-none items-center justify-center border-[3px]"
                  style={{ borderColor: palette.accent, background: "#0c120d", boxShadow: "4px 4px 0 #000" }}
                  role="img"
                  aria-label={`${archetype?.title ?? "Your archetype"} icon`}
                >
                  <PixelIcon name={icon} color={palette.accent} size={28} />
                </div>
                {archetype && (
                  <span
                    className="pixel-label border-[2px] px-2 py-1"
                    style={{ borderColor: palette.accent2, color: palette.accent2 }}
                  >
                    SCORE {archetype.score}
                  </span>
                )}
              </div>

              {/* Fit-to-width name: never wraps mid-word. */}
              <h2
                ref={h2Ref}
                className="w-full text-center"
                style={{
                  color: palette.accent,
                  fontFamily: "var(--font-pixel), 'Press Start 2P', monospace",
                  fontSize: titleSize,
                  lineHeight: 1.15,
                  letterSpacing: "0.01em",
                  overflowWrap: "normal",
                  wordBreak: "keep-all",
                  hyphens: "none",
                }}
              >
                {title}
              </h2>
            </div>

            {/* Middle: description. */}
            <p className="term-body text-center text-[#cbe6c0]">{archetype?.description}</p>

            {/* Bottom: Why (2 lines) + ALSO. */}
            <div className="flex flex-col gap-2">
              {archetype && archetype.signals.length > 0 && (
                <div
                  className="border-[3px] px-2 py-1.5"
                  style={{ borderColor: "#24372a", background: "#0c120d" }}
                >
                  <p className="pixel-label mb-0.5 text-[#7f9d79]">Why</p>
                  <ul className="space-y-0.5">
                    {archetype.signals.slice(0, 2).map((s, i) => (
                      <li
                        key={i}
                        className="pixel-label text-[#d8f3c8]"
                        style={{ overflowWrap: "normal", wordBreak: "break-word" }}
                      >
                        ▸ {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {also.length > 0 && (
                <p
                  className="pixel-label text-center text-[#9fbf98]"
                  style={{ overflowWrap: "normal", wordBreak: "break-word" }}
                >
                  ALSO: <span style={{ color: palette.accent2 }}>{also.join(", ").toUpperCase()}</span>
                </p>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </SlideShell>
  );
}
