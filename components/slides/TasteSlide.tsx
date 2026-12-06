"use client";

import { Reveal } from "../Reveal";
import { SlideShell } from "./SlideShell";
import type { Wrapped } from "@/lib/types";
import { PALETTES } from "@/lib/palettes";

export function TasteSlide({
  data,
  index,
  total,
}: {
  data: Wrapped;
  index: number;
  total: number;
}) {
  const palette = PALETTES.taste;
  const taste = (data.taste ?? []).slice(0, 3);

  return (
    <SlideShell palette={palette} index={index} total={total} title="Taste">
      <div className="space-y-5">
        <Reveal>
          <h2 className="pixel-h2 text-[#d8f3c8]">The agent learned your taste.</h2>
        </Reveal>

        <ul className="space-y-3">
          {taste.map((entry, i) => (
            <Reveal key={`${entry.text}-${i}`} delay={0.08 + i * 0.06}>
              <li
                className="border-[3px] px-3 py-2"
                style={{ borderColor: palette.accent, background: "#0c120d" }}
              >
                {entry.category && (
                  <p className="pixel-label mb-1" style={{ color: palette.accent2 }}>
                    {entry.category}
                  </p>
                )}
                <p className="term-body text-[#cbe6c0]">{entry.text}</p>
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </SlideShell>
  );
}
