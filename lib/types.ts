// Shared data contract between scripts/aggregate.ts and the UI.
// Every optional field is `null` when the underlying data is unavailable so the
// UI can auto-skip slides instead of rendering empty cards.

export type Counted = { name: string; count: number };

export type LanguageStat = { name: string; count: number };

export type DayStat = { date: string; count: number };

export type WeekdayDistribution = {
  // index 0 = Sunday ... 6 = Saturday
  counts: number[];
  total: number;
};

export type TasteEntry = { text: string; category: string | null };

/** Per-model usage rollup (message counts + share of the year's messages). */
export type ModelUsage = {
  /** Normalized display name (variants of the same model are merged). */
  name: string;
  /** Assistant messages attributed to this model. */
  messages: number;
  /** Share of all model-attributed messages, 0–100 (one decimal). */
  sharePct: number;
};

/** Aggregate token usage across the year (from per-message `usage`). */
export type TokenTotals = {
  input: number;
  output: number;
  /** cacheRead + cacheWrite tokens, when reported. */
  cache: number | null;
  /** input + output (cache reads are a subset of input, so not re-added). */
  total: number;
};

/** The single session that consumed the most tokens. */
export type BiggestSession = {
  id: string;
  /** ISO date (YYYY-MM-DD) of the session's first activity in the year. */
  date: string;
  project: string;
  tokens: number;
  input: number;
  output: number;
  prompts: number;
  /** Active duration in minutes (30-min gap cap, same rule as activeHours). */
  durationMinutes: number;
  topModel: string | null;
};

export type ArchetypeKey =
  | "marathoner"
  | "refactorer"
  | "shipper"
  | "explorer"
  | "architect"
  | "debugger"
  | "sprinter"
  | "polyglot"
  | "specialist"
  | "balanced"
  | "autopilot"
  | "conversationalist"
  | "novelist"
  | "one-liner"
  | "tinkerer"
  | "binge-coder"
  | "loyalist"
  | "founder"
  | "maintainer"
  | "cleaner"
  | "comeback-kid"
  | "frontend-artisan"
  | "backend-brain"
  | "full-stack"
  | "tester"
  | "scribe"
  | "configurator"
  | "scripter";

export type ArchetypeScore = { key: ArchetypeKey; score: number };

export type Archetype = {
  key: ArchetypeKey;
  title: string;
  description: string;
  /** 0–100 winning score. */
  score: number;
  /** Second-place archetype key, if any. */
  runnerUp: ArchetypeKey | null;
  /** Top 1–2 "why" signals that drove the result. */
  signals: string[];
  /** All archetype scores, sorted desc (kept in JSON even though the
   * collection slide was removed). */
  ranked: ArchetypeScore[];
};

export type Wrapped = {
  meta: {
    year: number;
    generatedAt: string;
    sourceDir: string | null;
    sessionCount: number;
    transcriptFilesParsed: number;
    transcriptFilesFailed: number;
  };
  totals: {
    sessions: number | null;
    prompts: number | null;
    activeHours: number | null;
    messages: number | null;
    toolCalls: number | null;
  };
  lines: {
    added: number | null;
    removed: number | null;
  } | null;
  filesTouched: number | null;
  topProjects: Counted[] | null;
  topLanguages: LanguageStat[] | null;
  busiestDay: DayStat | null;
  streak: {
    longest: number | null;
    start: string | null;
    end: string | null;
  } | null;
  peakHour: number | null;
  peakHourLabel: string | null;
  weekday: WeekdayDistribution | null;
  taste: TasteEntry[] | null;
  archetype: Archetype | null;
  /** Per-model message rollup, sorted by message count. Null if no model data. */
  modelUsage: ModelUsage[] | null;
  /** The most-used model's display name. */
  topModel: string | null;
  /** Token totals for the year. Null if no usage data. */
  tokens: TokenTotals | null;
  biggestSession: BiggestSession | null;
  avgTokensPerSession: number | null;
  avgTokensPerPrompt: number | null;
};
