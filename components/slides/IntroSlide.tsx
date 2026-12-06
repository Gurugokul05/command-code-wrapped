"use client";

import { useEffect, useState } from "react";

import { SlideShell } from "./SlideShell";
import { useReducedMotion } from "../ReducedMotion";
import type { Wrapped } from "@/lib/types";
import { PALETTES } from "@/lib/palettes";

/**
 * Intro: typewriter reveal of the title with a blinking block cursor, then a
 * blinking "PRESS START" prompt. Uses a stepped char-by-char interval so it
 * feels like a terminal, not a smooth fade.
 */
export function IntroSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.intro;
  const reduced = useReducedMotion();

  const line1 = "Your";
  const line2 = String(data.meta.year);
  const line3 = "with Command Code";

  const full = `${line1} ${line2} ${line3}`;
  const [typed, setTyped] = useState(reduced ? full.length : 0);

  useEffect(() => {
    if (reduced) {
      setTyped(full.length);
      return;
    }
    setTyped(0);
    const id = setInterval(() => {
      setTyped((n) => {
        if (n >= full.length) {
          clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, 45);
    return () => clearInterval(id);
  }, [full, reduced]);

  const shown = full.slice(0, typed);
  const done = typed >= full.length;

  // Split the typed string into the three display lines by matching prefixes.
  const l1 = shown.slice(0, line1.length);
  const rest1 = shown.slice(line1.length + 1);
  const l2 = rest1.slice(0, line2.length);
  const rest2 = rest1.slice(line2.length + 1);
  const l3 = rest2.slice(0, line3.length);

  return (
    <SlideShell palette={palette} index={index} total={total} title="Intro">
      <div className="space-y-6">
        <p className="pixel-label" style={{ color: palette.accent2 }}>
          Command Code Wrapped
        </p>

        <h1 className="pixel-title text-[#d8f3c8]">
          {l1 && <span className="block">{l1}</span>}
          {l2 && (
            <span className="block" style={{ color: palette.accent }}>
              {l2}
            </span>
          )}
          {l3 && <span className="block">{l3}</span>}
          {!done && <span className="px-cursor" aria-hidden="true" />}
        </h1>

        <p className="term-body max-w-sm text-[#9fbf98]">
          A year of sessions, shipping, and late-night diffs with the coding
          agent.
        </p>

        {done && (
          <button
            type="button"
            onClick={() => {
              /* navigation handled by card tap / Next; button is decorative cue */
            }}
            className="font-pixel px-cursor-wrap animate-none border-[3px] px-3 py-2 text-[10px] uppercase"
            style={{
              color: palette.accent,
              borderColor: palette.accent,
              boxShadow: "4px 4px 0 #000",
              animation: reduced ? undefined : "px-blink 1s steps(1, end) infinite",
            }}
          >
            Press Start
          </button>
        )}
      </div>
    </SlideShell>
  );
}
