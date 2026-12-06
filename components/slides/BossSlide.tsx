"use client";

import { motion } from "framer-motion";

import { CountUp } from "../CountUp";
import { Reveal } from "../Reveal";
import { useReducedMotion } from "../ReducedMotion";
import { SlideShell } from "./SlideShell";
import { PixelIcon } from "../pixel/PixelIcon";
import type { Wrapped } from "@/lib/types";
import { PALETTES } from "@/lib/palettes";
import { formatCompact, formatDate, formatTokens } from "@/lib/format";

/** "BOSS SESSION" — the highest-token session as a boss-fight card. */
export function BossSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.boss;
  const reduced = useReducedMotion();
  const boss = data.biggestSession;
  if (!boss) return null;

  const ioTotal = Math.max(1, boss.input + boss.output);
  const inputPct = Math.round((boss.input / ioTotal) * 100);

  return (
    <SlideShell palette={palette} index={index} total={total} title="Boss">
      <div className="space-y-5">
        <Reveal>
          <div className="flex items-center gap-2">
            <PixelIcon name="skull" color={palette.accent} size={26} />
            <h2 className="pixel-h2 text-[#d8f3c8]">Boss session.</h2>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <div
            className="border-[3px] px-3 py-4"
            style={{ borderColor: palette.accent, boxShadow: "4px 4px 0 #000", background: "#0c120d" }}
          >
            <p className="pixel-label text-[#9fbf98]">Tokens burned</p>
            <div
              className="pixel-num mt-1 text-[clamp(1.8rem,11vw,3rem)]"
              style={{ color: palette.accent }}
              title={`${boss.tokens.toLocaleString("en-US")} tokens`}
            >
              <CountUp
                value={boss.tokens}
                tokens
                accent={palette.accent}
                ariaLabel={`${boss.tokens.toLocaleString("en-US")} tokens`}
              />
            </div>

            {/* Input / output split bar */}
            <div
              className="mt-3 flex h-4 border-[2px]"
              style={{ borderColor: palette.accent2 }}
              role="img"
              aria-label={`Input ${formatCompact(boss.input)} tokens (${inputPct}%), output ${formatCompact(boss.output)} tokens (${100 - inputPct}%)`}
            >
              <motion.span
                style={{ backgroundColor: palette.accent2 }}
                initial={reduced ? false : { width: 0 }}
                animate={{ width: `${inputPct}%` }}
                transition={{ duration: reduced ? 0 : 0.5, ease: "linear", delay: 0.3 }}
              />
              <motion.span
                className="flex-1"
                style={{ backgroundColor: palette.accent, opacity: 0.85 }}
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 0.85 }}
                transition={{ duration: 0.2, delay: reduced ? 0 : 0.3 }}
              />
            </div>
            <div className="mt-1.5 flex justify-between">
              <span className="pixel-label" style={{ color: palette.accent2 }}>
                IN {formatTokens(boss.input)}
              </span>
              <span className="pixel-label" style={{ color: palette.accent }}>
                OUT {formatTokens(boss.output)}
              </span>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.14}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date" value={formatDate(boss.date)} />
            <Field label="Project" value={boss.project} />
            <Field label="Prompts" value={String(boss.prompts)} />
            <Field
              label="Duration"
              value={boss.durationMinutes >= 60
                ? `${Math.floor(boss.durationMinutes / 60)}h ${boss.durationMinutes % 60}m`
                : `${boss.durationMinutes}m`}
            />
          </div>
        </Reveal>

        {boss.topModel && (
          <Reveal delay={0.2}>
            <p className="pixel-label text-[#9fbf98]">
              Main weapon: <span style={{ color: palette.accent2 }}>{boss.topModel}</span>
            </p>
          </Reveal>
        )}
      </div>
    </SlideShell>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-[3px] border-[#24372a] px-2 py-2" style={{ background: "#0c120d" }}>
      <p className="pixel-label text-[#7f9d79]">{label}</p>
      <p
        className="pixel-label mt-1 text-[#d8f3c8]"
        style={{ overflowWrap: "anywhere" }}
        title={value}
      >
        {value}
      </p>
    </div>
  );
}
