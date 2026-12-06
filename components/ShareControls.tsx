"use client";

import { useCallback, useRef, useState } from "react";
import { toPng } from "html-to-image";

import { ExportCard } from "./slides/SummaryCard";
import { PixelButton } from "./pixel/PixelButton";
import { COLORS } from "@/lib/palettes";
import { formatCompact, formatHours, formatNumber, formatTokens } from "@/lib/format";
import { archetypeTitle } from "@/lib/archetypes";
import type { Wrapped } from "@/lib/types";

type Props = { data: Wrapped };

function buildShareText(data: Wrapped): string {
  const lines: string[] = [];
  lines.push(`Command Code Wrapped ${data.meta.year}`);
  if (data.archetype) {
    lines.push(
      `Archetype: ${data.archetype.title} (${data.archetype.score}/100). ${data.archetype.description}`,
    );
    const others = [
      data.archetype.runnerUp && archetypeTitle(data.archetype.runnerUp),
      ...data.archetype.ranked
        .slice(1, 3)
        .map((r) => archetypeTitle(r.key)),
    ].filter((v): v is string => Boolean(v));
    const unique = [...new Set(others)].slice(0, 2);
    if (unique.length > 0) lines.push(`Also: ${unique.join(", ")}`);
  }
  lines.push("");
  if (data.totals.sessions !== null)
    lines.push(`• ${formatNumber(data.totals.sessions)} sessions`);
  if (data.totals.prompts !== null)
    lines.push(`• ${formatNumber(data.totals.prompts)} prompts`);
  if (data.totals.activeHours !== null)
    lines.push(`• ${formatHours(data.totals.activeHours)} active hours`);
  if (data.filesTouched !== null)
    lines.push(`• ${formatCompact(data.filesTouched)} files touched`);
  if (data.lines?.added != null)
    lines.push(`• +${formatCompact(data.lines.added)} lines added`);
  if (data.topLanguages?.[0])
    lines.push(`• Top language: ${data.topLanguages[0].name}`);
  if (data.topProjects?.[0])
    lines.push(`• Top project: ${data.topProjects[0].name}`);
  if (data.streak?.longest != null)
    lines.push(`• Longest streak: ${data.streak.longest} days`);
  if (data.topModel) lines.push(`• Top model: ${data.topModel}`);
  if (data.tokens) lines.push(`• Tokens burned: ${formatTokens(data.tokens.total)}`);
  if (data.biggestSession)
    lines.push(
      `• Boss session: ${formatTokens(data.biggestSession.tokens)} tokens in ${data.biggestSession.project}`,
    );
  lines.push("");
  lines.push("Made with Command Code.");
  return lines.join("\n");
}

async function downloadDataUrl(dataUrl: string, filename: string) {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export + copy controls for the summary. Two hidden, fixed-size stages render
 * the summary card at exactly 1080×1920 and 1080×1080 so PNGs export at the
 * required dimensions regardless of viewport.
 */
export function ShareControls({ data }: Props) {
  const storyRef = useRef<HTMLDivElement>(null);
  const squareRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"story" | "square" | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportPng = useCallback(
    async (which: "story" | "square") => {
      const node = which === "story" ? storyRef.current : squareRef.current;
      if (!node) return;
      setBusy(which);
      setError(null);
      try {
        // Ensure pixel fonts are loaded before capture so the PNG never falls
        // back to a default font.
        if (typeof document !== "undefined" && "fonts" in document) {
          await document.fonts.ready;
        }
        // Allow the browser to paint the offscreen stage first.
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        const dataUrl = await toPng(node, {
          width: which === "story" ? 1080 : 1080,
          height: which === "story" ? 1920 : 1080,
          pixelRatio: 1,
          cacheBust: true,
          backgroundColor: COLORS.ink,
        });
        const suffix = which === "story" ? "story-1080x1920" : "square-1080x1080";
        await downloadDataUrl(
          dataUrl,
          `command-code-wrapped-${data.meta.year}-${suffix}.png`,
        );
      } catch (err) {
        setError((err as Error).message || "Export failed");
      } finally {
        setBusy(null);
      }
    },
    [data.meta.year],
  );

  const copyText = useCallback(async () => {
    const text = buildShareText(data);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy to clipboard");
    }
  }, [data]);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <PixelButton
          variant="solid"
          accent={COLORS.green}
          onClick={() => exportPng("story")}
          disabled={busy !== null}
          aria-label="Download summary card as a 1080 by 1920 portrait PNG"
        >
          {busy === "story" ? "PIXEL…" : "9:16 PNG"}
        </PixelButton>
        <PixelButton
          variant="outline"
          accent={COLORS.cyan}
          onClick={() => exportPng("square")}
          disabled={busy !== null}
          aria-label="Download summary card as a 1080 by 1080 square PNG"
        >
          {busy === "square" ? "PIXEL…" : "1:1 PNG"}
        </PixelButton>
        <PixelButton
          variant="outline"
          accent={COLORS.amber}
          onClick={copyText}
          aria-label="Copy a shareable text summary to the clipboard"
          className="col-span-2"
        >
          {copied ? "COPIED!" : "COPY TEXT"}
        </PixelButton>
      </div>
      {error && (
        <p role="alert" className="pixel-label text-[#ff5252]">
          {error}
        </p>
      )}

      {/* Offscreen export stages, fixed to the export pixel sizes. */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          width: 1080,
          height: 1920,
          pointerEvents: "none",
          opacity: 1,
        }}
      >
        <div style={{ width: 1080, height: 1920 }}>
          <ExportCard ref={storyRef} data={data} variant="story" />
        </div>
      </div>
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          width: 1080,
          height: 1080,
          pointerEvents: "none",
          opacity: 1,
        }}
      >
        <div style={{ width: 1080, height: 1080 }}>
          <ExportCard ref={squareRef} data={data} variant="square" />
        </div>
      </div>
    </div>
  );
}
