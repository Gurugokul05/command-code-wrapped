import type { SlideId } from "./slides";

export type Palette = {
  /** Flat dark base background (same for every slide, slight tint variance). */
  base: string;
  /** Flat accent color for this slide. */
  accent: string;
  /** Secondary accent drawn from the same 8-color set. */
  accent2: string;
  /** Text color that sits on top of `accent` blocks (near-black). */
  onAccent: string;
};

/**
 * Fixed retro palette — 8 saturated colors on one dark base. No gradients,
 * no purples. Each slide picks a primary + secondary accent from this set.
 */
export const COLORS = {
  ink: "#070b08",
  ink2: "#0c120d",
  paper: "#d8f3c8",
  green: "#4ade80",
  amber: "#ffb000",
  pink: "#ff4d9d",
  cyan: "#22d3ee",
  red: "#ff5252",
  yellow: "#ffe14d",
  white: "#f4ffe8",
} as const;

export const PALETTES: Record<SlideId, Palette> = {
  intro: { base: "#070b08", accent: COLORS.green, accent2: COLORS.cyan, onAccent: COLORS.ink },
  activity: { base: "#070b08", accent: COLORS.cyan, accent2: COLORS.green, onAccent: COLORS.ink },
  lines: { base: "#070b08", accent: COLORS.green, accent2: COLORS.red, onAccent: COLORS.ink },
  languages: { base: "#070b08", accent: COLORS.amber, accent2: COLORS.yellow, onAccent: COLORS.ink },
  rhythm: { base: "#070b08", accent: COLORS.pink, accent2: COLORS.yellow, onAccent: COLORS.ink },
  projects: { base: "#070b08", accent: COLORS.cyan, accent2: COLORS.amber, onAccent: COLORS.ink },
  model: { base: "#070b08", accent: COLORS.amber, accent2: COLORS.pink, onAccent: COLORS.ink },
  boss: { base: "#070b08", accent: COLORS.red, accent2: COLORS.yellow, onAccent: COLORS.ink },
  taste: { base: "#070b08", accent: COLORS.red, accent2: COLORS.pink, onAccent: COLORS.ink },
  archetype: { base: "#070b08", accent: COLORS.yellow, accent2: COLORS.pink, onAccent: COLORS.ink },
  summary: { base: "#070b08", accent: COLORS.green, accent2: COLORS.amber, onAccent: COLORS.ink },
  promo: { base: "#070b08", accent: COLORS.cyan, accent2: COLORS.green, onAccent: COLORS.ink },
};
