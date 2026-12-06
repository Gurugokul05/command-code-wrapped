import type {
  Archetype,
  ArchetypeKey,
  ArchetypeScore,
  BiggestSession,
  Counted,
  DayStat,
  LanguageStat,
  ModelUsage,
  TasteEntry,
  TokenTotals,
  WeekdayDistribution,
  Wrapped,
} from "./types";
import { ARCHETYPE_CATALOGUE } from "./archetypes";

// This module is imported by client components, so it must not touch Node
// built-ins. It only normalizes and validates plain JSON.

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const rec = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const ARCHETYPE_KEYS: ArchetypeKey[] = ARCHETYPE_CATALOGUE.map((a) => a.key);

function safeArchetypeKey(raw: string | null): ArchetypeKey {
  return raw && ARCHETYPE_KEYS.includes(raw as ArchetypeKey)
    ? (raw as ArchetypeKey)
    : "balanced";
}

function normalizeArchetype(v: unknown): Archetype | null {
  const r = rec(v);
  if (!r) return null;
  const title = str(r.title);
  const description = str(r.description);
  if (!title || !description) return null;

  const ranked: ArchetypeScore[] = arr(r.ranked)
    .map((item) => {
      const ir = rec(item);
      if (!ir) return null;
      const k = str(ir.key);
      const s = num(ir.score);
      if (!k || s === null) return null;
      return { key: safeArchetypeKey(k), score: s };
    })
    .filter((x): x is ArchetypeScore => x !== null);

  const runnerRaw = str(r.runnerUp);
  return {
    key: safeArchetypeKey(str(r.key)),
    title,
    description,
    score: num(r.score) ?? 0,
    runnerUp: runnerRaw && ARCHETYPE_KEYS.includes(runnerRaw as ArchetypeKey) ? (runnerRaw as ArchetypeKey) : null,
    signals: arr(r.signals)
      .map((s) => str(s))
      .filter((s): s is string => s !== null)
      .slice(0, 2),
    ranked,
  };
}

function normalizeCounted(v: unknown): Counted[] | null {
  const items = arr(v)
    .map((item) => {
      const r = rec(item);
      if (!r) return null;
      const name = str(r.name);
      const count = num(r.count);
      if (!name || count === null) return null;
      return { name, count };
    })
    .filter((x): x is Counted => x !== null);
  return items.length > 0 ? items : null;
}

function normalizeLanguages(v: unknown): LanguageStat[] | null {
  const items = arr(v)
    .map((item) => {
      const r = rec(item);
      if (!r) return null;
      const name = str(r.name);
      const count = num(r.count);
      if (!name || count === null) return null;
      return { name, count };
    })
    .filter((x): x is LanguageStat => x !== null);
  return items.length > 0 ? items : null;
}

function normalizeTaste(v: unknown): TasteEntry[] | null {
  const items = arr(v)
    .map((item) => {
      const r = rec(item);
      if (!r) return null;
      const text = str(r.text);
      if (!text) return null;
      return { text, category: str(r.category) };
    })
    .filter((x): x is TasteEntry => x !== null);
  return items.length > 0 ? items : null;
}

function normalizeWeekday(v: unknown): WeekdayDistribution | null {
  const r = rec(v);
  if (!r) return null;
  const counts = arr(r.counts)
    .map((c) => num(c))
    .filter((c): c is number => c !== null);
  if (counts.length !== 7) return null;
  const total = num(r.total) ?? counts.reduce((a, b) => a + b, 0);
  return { counts, total };
}

function normalizeModelUsage(v: unknown): ModelUsage[] | null {
  const items = arr(v)
    .map((item) => {
      const r = rec(item);
      if (!r) return null;
      const name = str(r.name);
      const messages = num(r.messages);
      if (!name || messages === null) return null;
      return { name, messages, sharePct: num(r.sharePct) ?? 0 };
    })
    .filter((x): x is ModelUsage => x !== null);
  if (items.length === 0) return null;
  return items.sort((a, b) => b.messages - a.messages);
}

function normalizeTokens(v: unknown): TokenTotals | null {
  const r = rec(v);
  if (!r) return null;
  const input = num(r.input);
  const output = num(r.output);
  if (input === null || output === null) return null;
  return {
    input,
    output,
    cache: num(r.cache),
    total: num(r.total) ?? input + output,
  };
}

function normalizeBiggestSession(v: unknown): BiggestSession | null {
  const r = rec(v);
  if (!r) return null;
  const id = str(r.id);
  const date = str(r.date);
  const project = str(r.project);
  const tokens = num(r.tokens);
  if (!id || !date || !project || tokens === null) return null;
  return {
    id,
    date,
    project,
    tokens,
    input: num(r.input) ?? 0,
    output: num(r.output) ?? 0,
    prompts: num(r.prompts) ?? 0,
    durationMinutes: num(r.durationMinutes) ?? 0,
    topModel: str(r.topModel),
  };
}

export function emptyWrapped(): Wrapped {
  return {
    meta: {
      year: new Date().getFullYear(),
      generatedAt: new Date().toISOString(),
      sourceDir: null,
      sessionCount: 0,
      transcriptFilesParsed: 0,
      transcriptFilesFailed: 0,
    },
    totals: {
      sessions: null,
      prompts: null,
      activeHours: null,
      messages: null,
      toolCalls: null,
    },
    lines: null,
    filesTouched: null,
    topProjects: null,
    topLanguages: null,
    busiestDay: null,
    streak: null,
    peakHour: null,
    peakHourLabel: null,
    weekday: null,
    taste: null,
    archetype: null,
    modelUsage: null,
    topModel: null,
    tokens: null,
    biggestSession: null,
    avgTokensPerSession: null,
    avgTokensPerPrompt: null,
  };
}

/**
 * Coerce arbitrary parsed JSON into a trustworthy `Wrapped`. Unknown or
 * mistyped fields degrade to `null` rather than throwing.
 */
export function normalizeWrapped(raw: unknown): Wrapped {
  const r = rec(raw);
  if (!r) return emptyWrapped();

  const metaR = rec(r.meta);
  const totalsR = rec(r.totals);
  const linesR = rec(r.lines);
  const streakR = rec(r.streak);
  const busiestR = rec(r.busiestDay);

  const linesAdded = linesR ? num(linesR.added) : null;
  const linesRemoved = linesR ? num(linesR.removed) : null;

  return {
    meta: {
      year: num(metaR?.year) ?? new Date().getFullYear(),
      generatedAt: str(metaR?.generatedAt) ?? new Date().toISOString(),
      sourceDir: str(metaR?.sourceDir),
      sessionCount: num(metaR?.sessionCount) ?? 0,
      transcriptFilesParsed: num(metaR?.transcriptFilesParsed) ?? 0,
      transcriptFilesFailed: num(metaR?.transcriptFilesFailed) ?? 0,
    },
    totals: {
      sessions: num(totalsR?.sessions),
      prompts: num(totalsR?.prompts),
      activeHours: num(totalsR?.activeHours),
      messages: num(totalsR?.messages),
      toolCalls: num(totalsR?.toolCalls),
    },
    lines:
      linesAdded !== null || linesRemoved !== null
        ? { added: linesAdded, removed: linesRemoved }
        : null,
    filesTouched: num(r.filesTouched),
    topProjects: normalizeCounted(r.topProjects),
    topLanguages: normalizeLanguages(r.topLanguages),
    busiestDay:
      busiestR && str(busiestR.date) && num(busiestR.count) !== null
        ? ({ date: str(busiestR.date), count: num(busiestR.count) } as DayStat)
        : null,
    streak: streakR
      ? {
          longest: num(streakR.longest),
          start: str(streakR.start),
          end: str(streakR.end),
        }
      : null,
    peakHour: num(r.peakHour),
    peakHourLabel: str(r.peakHourLabel),
    weekday: normalizeWeekday(r.weekday),
    taste: normalizeTaste(r.taste),
    archetype: normalizeArchetype(r.archetype),
    modelUsage: normalizeModelUsage(r.modelUsage),
    topModel: str(r.topModel),
    tokens: normalizeTokens(r.tokens),
    biggestSession: normalizeBiggestSession(r.biggestSession),
    avgTokensPerSession: num(r.avgTokensPerSession),
    avgTokensPerPrompt: num(r.avgTokensPerPrompt),
  };
}
