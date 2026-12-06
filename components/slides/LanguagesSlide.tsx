"use client";

import { motion } from "framer-motion";

import { Reveal } from "../Reveal";
import { useReducedMotion } from "../ReducedMotion";
import { SlideShell } from "./SlideShell";
import { formatCompact } from "@/lib/format";
import type { Wrapped } from "@/lib/types";
import { COLORS, PALETTES } from "@/lib/palettes";

const BLOCKS = 12;

export function LanguagesSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.languages;
  const reduced = useReducedMotion();
  const languages = data.topLanguages ?? [];
  const max = Math.max(1, ...languages.map((l) => l.count));
  const accents = [COLORS.amber, COLORS.yellow, COLORS.green, COLORS.cyan, COLORS.pink, COLORS.red];

  return (
    <SlideShell palette={palette} index={index} total={total} title="Languages">
      <div className="space-y-5">
        <Reveal>
          <h2 className="pixel-h2 text-[#d8f3c8]">Your tools of the trade.</h2>
        </Reveal>

        <ul className="space-y-3" aria-label="Top languages by files touched">
          {languages.map((lang, i) => {
            const filledBlocks = Math.max(1, Math.round((lang.count / max) * BLOCKS));
            const color = accents[i % accents.length];
            return (
              <Reveal key={lang.name} delay={0.06 * i}>
                <li>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="pixel-label" style={{ color }}>
                      {lang.name}
                    </span>
                    <span className="pixel-label text-[#9fbf98]">
                      {formatCompact(lang.count)}
                    </span>
                  </div>
                  <div
                    className="flex gap-[3px]"
                    role="img"
                    aria-label={`${lang.name}: ${lang.count} touched files`}
                  >
                    {Array.from({ length: BLOCKS }, (_, b) => {
                      const on = b < filledBlocks;
                      return (
                        <motion.span
                          key={b}
                          className="h-3 flex-1 border-2"
                          style={{
                            borderColor: color,
                            backgroundColor: on ? color : "transparent",
                            opacity: on ? 1 : 0.25,
                          }}
                          initial={reduced ? false : { opacity: 0 }}
                          animate={{ opacity: on ? 1 : 0.25 }}
                          transition={{
                            duration: 0.001,
                            delay: reduced ? 0 : 0.1 + i * 0.06 + b * 0.02,
                          }}
                        />
                      );
                    })}
                  </div>
                </li>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </SlideShell>
  );
}
