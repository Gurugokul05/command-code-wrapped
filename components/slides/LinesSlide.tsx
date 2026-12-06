"use client";

import { CountUp } from "../CountUp";
import { Reveal } from "../Reveal";
import { SlideShell } from "./SlideShell";
import type { Wrapped } from "@/lib/types";
import { PALETTES } from "@/lib/palettes";

export function LinesSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.lines;
  const added = data.lines?.added ?? null;
  const removed = data.lines?.removed ?? null;

  return (
    <SlideShell palette={palette} index={index} total={total} title="Diff">
      <div className="space-y-6">
        <Reveal>
          <h2 className="pixel-h2 text-[#d8f3c8]">The shape of your diff.</h2>
        </Reveal>

        {data.lines !== null ? (
          <div className="space-y-4">
            <Reveal delay={0.08}>
              <div
                className="border-[3px] px-3 py-4"
                style={{ borderColor: "#4ade80", boxShadow: "4px 4px 0 #000", background: "#0c120d" }}
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="pixel-label text-[#4ade80]">+ Added</span>
                </div>
                <div className="pixel-num text-[clamp(1.8rem,10vw,3rem)] text-[#4ade80]">
                  <CountUp value={added} accent="#4ade80" ariaLabel={`${added} lines added`} />
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.16}>
              <div
                className="border-[3px] px-3 py-4"
                style={{ borderColor: "#ff5252", boxShadow: "4px 4px 0 #000", background: "#0c120d" }}
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="pixel-label text-[#ff5252]">− Removed</span>
                </div>
                <div className="pixel-num text-[clamp(1.8rem,10vw,3rem)] text-[#ff5252]">
                  <CountUp value={removed} accent="#ff5252" ariaLabel={`${removed} lines removed`} />
                </div>
              </div>
            </Reveal>
          </div>
        ) : (
          <Reveal delay={0.08}>
            <p className="term-body text-[#9fbf98]">
              Diff-level line counts weren&apos;t available in your logs this year.
            </p>
          </Reveal>
        )}

        {data.filesTouched !== null && (
          <Reveal delay={0.24}>
            <div
              className="border-[3px] px-3 py-3"
              style={{ borderColor: palette.accent, boxShadow: "4px 4px 0 #000", background: "#0c120d" }}
            >
              <div className="pixel-num text-[clamp(1.4rem,7vw,2.2rem)]" style={{ color: palette.accent }}>
                <CountUp
                  value={data.filesTouched}
                  accent={palette.accent}
                  ariaLabel={`${data.filesTouched} files touched`}
                />
              </div>
              <p className="pixel-label mt-1 text-[#9fbf98]">Unique files touched</p>
            </div>
          </Reveal>
        )}
      </div>
    </SlideShell>
  );
}
