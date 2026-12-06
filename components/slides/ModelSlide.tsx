"use client";

import { motion } from "framer-motion";

import { Reveal } from "../Reveal";
import { useReducedMotion } from "../ReducedMotion";
import { SlideShell } from "./SlideShell";
import { PixelIcon } from "../pixel/PixelIcon";
import type { Wrapped } from "@/lib/types";
import { COLORS, PALETTES } from "@/lib/palettes";
import { formatNumber } from "@/lib/format";

const BLOCKS = 12;

/** "MODEL LOADOUT" — top model headline + per-model share loading bars. */
export function ModelSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.model;
  const reduced = useReducedMotion();
  const models = data.modelUsage ?? [];
  const accents = [COLORS.amber, COLORS.pink, COLORS.cyan, COLORS.green, COLORS.yellow, COLORS.red];

  return (
    <SlideShell palette={palette} index={index} total={total} title="Loadout">
      <div className="space-y-5">
        <Reveal>
          <div className="flex items-center gap-2">
            <PixelIcon name="chip" color={palette.accent} size={26} />
            <h2 className="pixel-h2 text-[#d8f3c8]">Your model loadout.</h2>
          </div>
        </Reveal>

        {data.topModel && (
          <Reveal delay={0.06}>
            <div
              className="border-[3px] px-3 py-3"
              style={{ borderColor: palette.accent, boxShadow: "4px 4px 0 #000", background: "#0c120d" }}
            >
              <p className="pixel-label text-[#9fbf98]">Main</p>
              <p
                className="pixel-num mt-1 text-[clamp(0.95rem,5vw,1.5rem)]"
                style={{ color: palette.accent, overflowWrap: "anywhere" }}
                title={data.topModel}
              >
                {data.topModel}
              </p>
            </div>
          </Reveal>
        )}

        <ul className="space-y-3" aria-label="Model usage share">
          {models.slice(0, 5).map((m, i) => {
            const filled = Math.max(1, Math.round((m.sharePct / 100) * BLOCKS));
            const color = accents[i % accents.length];
            return (
              <Reveal key={m.name} delay={0.08 + i * 0.05}>
                <li>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span
                      className="pixel-label min-w-0 truncate"
                      style={{ color }}
                      title={m.name}
                    >
                      {m.name}
                    </span>
                    <span className="pixel-label shrink-0 text-[#9fbf98]">
                      {m.sharePct}%
                    </span>
                  </div>
                  <div
                    className="flex gap-[3px]"
                    role="img"
                    aria-label={`${m.name}: ${m.sharePct}% of messages, ${formatNumber(m.messages)} messages`}
                  >
                    {Array.from({ length: BLOCKS }, (_, b) => {
                      const on = b < filled;
                      return (
                        <motion.span
                          key={b}
                          className="h-2.5 flex-1 border-2"
                          style={{
                            borderColor: color,
                            backgroundColor: on ? color : "transparent",
                            opacity: on ? 1 : 0.25,
                          }}
                          initial={reduced ? false : { opacity: 0 }}
                          animate={{ opacity: on ? 1 : 0.25 }}
                          transition={{
                            duration: 0.001,
                            delay: reduced ? 0 : 0.12 + i * 0.05 + b * 0.02,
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
