"use client";

import { forwardRef } from "react";

import { Reveal } from "../Reveal";
import { SlideShell } from "./SlideShell";
import { formatCompact, formatHours, formatNumber, formatTokens } from "@/lib/format";
import type { Archetype, Wrapped } from "@/lib/types";
import { COLORS, PALETTES } from "@/lib/palettes";
import { archetypeTitle } from "@/lib/archetypes";

/**
 * Approximate fit-to-width font size for a pixel heading: ~0.62em per glyph,
 * clamped to [min, max] so a long name never exceeds the card.
 */
function fitFontSize(text: string, availWidth: number, max: number, min: number): number {
  const longest = text.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), "X");
  // Press Start 2P is fixed-width (~1.06em/char incl. letter-spacing).
  const guess = availWidth / (Math.max(1, longest.length) * 1.06);
  return Math.max(min, Math.min(max, Math.floor(guess)));
}

/** The next two archetype titles after the winner (for the "ALSO" line). */
function exportAlso(a: Archetype): string[] {
  const keys = [
    a.runnerUp,
    ...a.ranked.slice(1, 3).map((r) => r.key),
  ].filter((k): k is NonNullable<typeof k> => Boolean(k) && k !== a.key);
  const unique = [...new Set(keys)].slice(0, 2);
  return unique.map((k) => archetypeTitle(k));
}

export type SummaryVariant = "story" | "square";

type Props = {
  data: Wrapped;
  index: number;
  total: number;
  variant?: SummaryVariant;
  bare?: boolean;
};

type StatItem = { label: string; value: string; accent: string };

const PIXEL_STACK =
  "var(--font-pixel), 'Press Start 2P', ui-monospace, monospace";
const TERM_STACK = "var(--font-term), 'VT323', ui-monospace, monospace";

function summaryStats(data: Wrapped): StatItem[] {
  const stats: StatItem[] = [
    { label: "Sessions", value: formatNumber(data.totals.sessions), accent: COLORS.green },
    { label: "Prompts", value: formatNumber(data.totals.prompts), accent: COLORS.cyan },
    { label: "Active hours", value: formatHours(data.totals.activeHours), accent: COLORS.amber },
    { label: "Files touched", value: formatCompact(data.filesTouched), accent: COLORS.yellow },
  ];
  if (data.lines?.added != null) {
    stats.push({ label: "Lines added", value: `+${formatCompact(data.lines.added)}`, accent: COLORS.green });
  }
  if (data.streak?.longest != null) {
    stats.push({ label: "Day streak", value: `${data.streak.longest}d`, accent: COLORS.pink });
  }
  if (data.tokens) {
    stats.push({ label: "Tokens", value: formatTokens(data.tokens.total), accent: COLORS.cyan });
  }
  if (data.topModel) {
    stats.push({ label: "Top model", value: data.topModel, accent: COLORS.amber });
  }
  return stats;
}

function Stat({ label, value, accent }: StatItem) {
  return (
    <div
      className="border-[3px] px-2 py-2"
      style={{ borderColor: accent, background: "#0c120d" }}
    >
      <p className="pixel-label text-[#9fbf98]">{label}</p>
      <p
        className="pixel-num mt-1 text-[clamp(0.75rem,4.2vw,1.2rem)]"
        style={{ color: accent, overflowWrap: "anywhere" }}
        title={value}
      >
        {value}
      </p>
    </div>
  );
}

/**
 * Standalone export card at exact pixel dimensions. Fixed inline styles so
 * html-to-image captures it identically at 1080px; pixel fonts + flat blocks,
 * no gradients or blur.
 */
export const ExportCard = forwardRef<
  HTMLDivElement,
  { data: Wrapped; variant: SummaryVariant }
>(function ExportCard({ data, variant }, ref) {
  const isSquare = variant === "square";
  const stats = summaryStats(data);
  const pad = isSquare ? 64 : 80;

  return (
    <div
      ref={ref}
      style={{
        width: 1080,
        height: isSquare ? 1080 : 1920,
        backgroundColor: COLORS.ink,
        position: "relative",
        overflow: "hidden",
        padding: pad,
        display: "flex",
        flexDirection: "column",
        fontFamily: TERM_STACK,
        color: COLORS.paper,
        boxSizing: "border-box",
      }}
    >
      {/* Dithered accent strip — flat pattern, no gradient. */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: 16,
          backgroundImage:
            "repeating-conic-gradient(#4ade80 0% 25%, transparent 0% 50%)",
          backgroundSize: "16px 16px",
        }}
      />

      {/* Flat pixel star pattern — no gradient/blur. */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(#4ade80 1px, transparent 1px), radial-gradient(#22d3ee 1px, transparent 1px)",
          backgroundSize: "90px 90px, 130px 130px",
          backgroundPosition: "0 0, 45px 45px",
          opacity: 0.14,
        }}
      />

      <div style={{ marginTop: 24, position: "relative" }}>
        <p
          style={{
            margin: 0,
            fontFamily: PIXEL_STACK,
            fontSize: 22,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: COLORS.cyan,
          }}
        >
          Command Code Wrapped
        </p>
        <h1
          style={{
            margin: "20px 0 0",
            fontFamily: PIXEL_STACK,
            fontSize: isSquare ? 60 : 74,
            lineHeight: 1.15,
            textTransform: "uppercase",
            color: COLORS.paper,
            letterSpacing: "0.01em",
          }}
        >
          Your {data.meta.year} in review
        </h1>
      </div>

      <div
        style={{
          marginTop: isSquare ? 32 : 44,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 18,
        }}
      >
        {stats.map((s) => (
          <div
            key={s.label}
            style={{
              border: `3px solid ${s.accent}`,
              backgroundColor: "#0c120d",
              padding: isSquare ? 18 : 22,
            }}
          >
            <p
              style={{
                margin: 0,
                fontFamily: PIXEL_STACK,
                fontSize: 13,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "#9fbf98",
              }}
            >
              {s.label}
            </p>
            <p
              style={{
                margin: "10px 0 0",
                fontFamily: PIXEL_STACK,
                fontSize: isSquare ? 34 : 40,
                lineHeight: 1.1,
                color: s.accent,
              }}
            >
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 26, display: "flex", flexWrap: "wrap", gap: 12 }}>
        {data.topLanguages?.[0]?.name && (
          <span style={pill(COLORS.amber)}>{data.topLanguages[0].name}</span>
        )}
        {data.topProjects?.[0]?.name && (
          <span style={pill(COLORS.cyan)}>{data.topProjects[0].name}</span>
        )}
        {data.peakHourLabel && <span style={pill(COLORS.pink)}>{data.peakHourLabel}</span>}
      </div>

      <div
        style={{
          marginTop: "auto",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: isSquare ? "flex-end" : "center",
          flex: isSquare ? undefined : 1,
        }}
      >
        {data.archetype && (
          <div
            style={{
              marginTop: isSquare ? 22 : 0,
              textAlign: isSquare ? "left" : "center",
              display: "flex",
              flexDirection: "column",
              alignItems: isSquare ? "flex-start" : "center",
            }}
          >
            {!isSquare && (
              <div
                aria-hidden="true"
                style={{
                  width: 108,
                  height: 108,
                  marginBottom: 26,
                  border: `3px solid ${COLORS.yellow}`,
                  backgroundColor: "#0c120d",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: PIXEL_STACK,
                  fontSize: 52,
                  color: COLORS.yellow,
                }}
              >
                ★
              </div>
            )}
            <p
              style={{
                margin: 0,
                fontFamily: PIXEL_STACK,
                fontSize: 13,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#9fbf98",
              }}
            >
              Your archetype
            </p>
            <p
              style={{
                margin: "12px 0 0",
                fontFamily: PIXEL_STACK,
                // Fit-to-width approximation: ~0.62em/char over the available
                // width (1080 - 2*pad), clamped so it never clips.
                fontSize: fitFontSize(
                  data.archetype.title.toUpperCase(),
                  isSquare ? 1080 - 128 : 1080 - 160,
                  isSquare ? 40 : 60,
                  18,
                ),
                lineHeight: 1.15,
                color: COLORS.yellow,
                overflowWrap: "normal",
                wordBreak: "keep-all",
                hyphens: "none",
              }}
            >
              {data.archetype.title}
            </p>
            <p
              style={{
                margin: "10px 0 0",
                fontFamily: PIXEL_STACK,
                fontSize: 16,
                color: "#9fbf98",
              }}
            >
              SCORE {data.archetype.score}/100
              {exportAlso(data.archetype).length > 0
                ? ` · ALSO ${exportAlso(data.archetype).join(", ").toUpperCase()}`
                : ""}
            </p>
            {!isSquare && (
              <p
                style={{
                  margin: "18px 0 0",
                  fontFamily: TERM_STACK,
                  fontSize: 28,
                  lineHeight: 1.35,
                  color: "#cbe6c0",
                  maxWidth: 760,
                }}
              >
                {data.archetype.description}
              </p>
            )}
          </div>
        )}
      </div>

      <div style={{ position: "relative" }}>
        <p
          style={{
            margin: "30px 0 0",
            fontFamily: PIXEL_STACK,
            fontSize: 13,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "#6f8c6a",
          }}
        >
          Generated with Command Code
        </p>
      </div>
    </div>
  );
});

function pill(color: string): React.CSSProperties {
  return {
    border: `3px solid ${color}`,
    color,
    backgroundColor: "#0c120d",
    padding: "8px 14px",
    fontFamily: PIXEL_STACK,
    fontSize: 14,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  };
}

export const SummaryCard = forwardRef<HTMLDivElement, Props>(function SummaryCard(
  { data, index, total, bare = false },
  ref,
) {
  const palette = PALETTES.summary;
  const topLang = data.topLanguages?.[0]?.name ?? "—";
  const topProject = data.topProjects?.[0]?.name ?? "—";
  const stats = summaryStats(data);

  if (bare) return <></>;

  return (
    <SlideShell palette={palette} index={index} total={total} title="Summary">
      <div ref={ref} className="space-y-4">
        <Reveal>
          <div>
            <p className="pixel-label" style={{ color: palette.accent2 }}>
              Command Code Wrapped
            </p>
            <h2 className="pixel-h2 mt-1 text-[#d8f3c8]">
              Your {data.meta.year}, at a glance
            </h2>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <div className="grid grid-cols-2 gap-2">
            {stats.map((s) => (
              <Stat key={s.label} {...s} />
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.12}>
          <div className="flex flex-wrap gap-2">
            <Tag color={COLORS.amber}>Top lang · {topLang}</Tag>
            <Tag color={COLORS.cyan}>Top project · {topProject}</Tag>
            {data.peakHourLabel && <Tag color={COLORS.pink}>{data.peakHourLabel}</Tag>}
          </div>
        </Reveal>

        <Reveal delay={0.18}>
          <div className="space-y-1">
            <p className="pixel-label" style={{ color: palette.accent }}>
              ★ {data.archetype?.title ?? "The Coder"}
              {data.archetype ? ` · ${data.archetype.score}/100` : ""}
            </p>
            {data.archetype && exportAlso(data.archetype).length > 0 && (
              <p className="pixel-label" style={{ color: palette.accent2 }}>
                Also: {exportAlso(data.archetype).join(", ")}
              </p>
            )}
          </div>
        </Reveal>
      </div>
    </SlideShell>
  );
});

function Tag({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span
      className="pixel-label border-[2px] px-2 py-1"
      style={{ borderColor: color, color }}
    >
      {children}
    </span>
  );
}
