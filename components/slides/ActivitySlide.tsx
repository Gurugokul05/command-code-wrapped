"use client";

import { CountUp } from "../CountUp";
import { Reveal } from "../Reveal";
import { SlideShell } from "./SlideShell";
import { PixelIcon, type IconName } from "../pixel/PixelIcon";
import type { Wrapped } from "@/lib/types";
import { PALETTES } from "@/lib/palettes";
import { exactTokens } from "@/lib/format";

type Stat = {
  label: string;
  value: number | null;
  icon: IconName;
  decimals: number;
  tokens?: boolean;
  ariaLabel?: string;
};

export function ActivitySlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.activity;
  const stats: Stat[] = [
    { label: "Sessions", value: data.totals.sessions, icon: "cart", decimals: 0 },
    { label: "Prompts", value: data.totals.prompts, icon: "terminal", decimals: 0 },
    { label: "Active hours", value: data.totals.activeHours, icon: "bolt", decimals: 1 },
  ];
  // Add total tokens only when the logs actually reported usage.
  if (data.tokens) {
    stats.push({
      label: "Tokens",
      value: data.tokens.total,
      icon: "chip",
      decimals: 0,
      tokens: true,
      ariaLabel: `${exactTokens(data.tokens.total)} in total`,
    });
  }

  return (
    <SlideShell palette={palette} index={index} total={total} title="Activity">
      <div className="space-y-6">
        <Reveal>
          <h2 className="pixel-h2 text-[#d8f3c8]">You kept the agent busy.</h2>
        </Reveal>

        <div className="space-y-4">
          {stats.map((s, i) => (
            <Reveal key={s.label} delay={0.08 + i * 0.06}>
              <div
                className="flex items-center gap-3 border-[3px] px-3 py-3"
                style={{ borderColor: palette.accent, boxShadow: "4px 4px 0 #000", background: "#0c120d" }}
              >
                <span
                  className="flex h-9 w-9 flex-none items-center justify-center border-[3px]"
                  style={{ borderColor: palette.accent, color: palette.accent }}
                >
                  <PixelIcon name={s.icon} color={palette.accent} size={22} />
                </span>
                <span className="pixel-label flex-1 text-[#9fbf98]">{s.label}</span>
                <CountUp
                  value={s.value}
                  decimals={s.decimals}
                  tokens={s.tokens}
                  accent={palette.accent}
                  className="pixel-num text-[clamp(1.1rem,6vw,1.9rem)]"
                  ariaLabel={s.ariaLabel ?? `${s.label}: ${s.value ?? "no data"}`}
                />
              </div>
            </Reveal>
          ))}
        </div>

        {data.totals.toolCalls !== null && (
          <Reveal delay={0.3}>
            <p className="term-body text-[#9fbf98]">
              Across{" "}
              <span className="pixel-num" style={{ color: palette.accent }}>
                <CountUp
                  value={data.totals.toolCalls}
                  accent={palette.accent}
                  ariaLabel={`${data.totals.toolCalls} tool calls`}
                />
              </span>{" "}
              tool calls, the agent read, searched, and edited its way through
              your codebase.
            </p>
          </Reveal>
        )}
      </div>
    </SlideShell>
  );
}
