"use client";

import { Reveal } from "../Reveal";
import { SlideShell } from "./SlideShell";
import { PixelIcon } from "../pixel/PixelIcon";
import { COLORS, PALETTES } from "@/lib/palettes";

const REPO_URL = "https://github.com/commandcode-ai/command-code-wrapped";

/**
 * Final "Run your own" slide — shows the one-line command and the repo link so
 * anyone who receives a shared wrap knows how to make their own.
 */
export function PromoSlide({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const palette = PALETTES.promo;

  return (
    <SlideShell palette={palette} index={index} total={total} title="Run your own">
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <PixelIcon name="terminal" color={palette.accent} size={34} />
          <h2 className="pixel-h2 text-[#d8f3c8]">Make your own wrap.</h2>
        </div>

        <Reveal delay={0.08}>
          <p className="term-body text-[#9fbf98]">
            One command reads your local Command Code sessions and builds a
            private, shareable year in review. Nothing leaves your machine.
          </p>
        </Reveal>

        <Reveal delay={0.16}>
          <div
            className="border-[3px] px-3 py-3"
            style={{ borderColor: palette.accent, background: "#0c120d", boxShadow: "4px 4px 0 #000" }}
          >
            <p className="pixel-label mb-1" style={{ color: COLORS.green }}>
              $ terminal
            </p>
            <code className="pixel-label block select-all break-anywhere text-[#d8f3c8]" style={{ overflowWrap: "anywhere" }}>
              npx command-code-wrapped
            </code>
          </div>
        </Reveal>

        <Reveal delay={0.24}>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-pixel inline-flex items-center gap-2 border-[3px] px-3 py-2 text-[10px] uppercase"
            style={{ background: palette.accent, color: palette.onAccent, borderColor: "#070b08", boxShadow: "4px 4px 0 #000" }}
          >
            View on GitHub
            <span aria-hidden="true">↗</span>
          </a>
        </Reveal>
      </div>
    </SlideShell>
  );
}
