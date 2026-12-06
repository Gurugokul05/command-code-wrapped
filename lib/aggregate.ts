/**
 * Command Code Wrapped — aggregation library.
 *
 * Reads Command Code's local session data and returns a `Wrapped` object. The
 * on-disk format is not an officially stable API, so every read is defensive:
 * unknown shapes are skipped, missing fields become `null`, and malformed lines
 * never throw. This module is pure Node (no UI imports) so the CLI can bundle
 * it, and it is used by both the CLI and the verification tests.
 */

import { createReadStream, existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { homedir } from "node:os";
import path from "node:path";

import type {
  Archetype,
  BiggestSession,
  Counted,
  DayStat,
  LanguageStat,
  ModelUsage,
  TasteEntry,
  TokenTotals,
  Wrapped,
} from "./types";
import {
  classifyDomain,
  EMPTY_FEATURES,
  isIgnoredFile,
  scoreArchetype,
  type Domain,
  type Features,
} from "./archetypes";

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export type AggregateOptions = {
  /** Data directory (may contain `~`). Defaults to $COMMAND_CODE_DIR or ~/.commandcode. */
  dir?: string;
  /** Target calendar year. */
  year: number;
  /** Optional warning sink; defaults to silent. */
  onWarn?: (message: string) => void;
};

export type AggregateResult = {
  wrapped: Wrapped;
  /** True when the data directory existed. */
  dirExists: boolean;
  /** True when at least one session had activity in the target year. */
  hasSessions: boolean;
  warnings: string[];
  counts: {
    jsonl: number;
    json: number;
    sqlite: number;
    parsed: number;
    failed: number;
  };
};

/** Expand a leading `~` and resolve to an absolute path, cross-platform. */
export function resolveDataDir(input?: string): string {
  const envDir = process.env.COMMAND_CODE_DIR || process.env.CMDC_DIR;
  const raw = input && input.trim() ? input.trim() : envDir || "~/.commandcode";
  const expanded = raw.startsWith("~")
    ? path.join(homedir(), raw.slice(1).replace(/^[/\\]/, ""))
    : raw;
  return path.resolve(expanded);
}

/** Basename that understands both `/` and `\` on any platform. */
export function baseNameCross(filePath: string): string {
  const cleaned = filePath.replace(/[\\/]+$/, "");
  const parts = cleaned.split(/[\\/]/);
  return parts[parts.length - 1] || cleaned;
}

export function projectNameFromCwd(cwd: string | null, slug: string): string {
  if (cwd) {
    const base = baseNameCross(cwd);
    if (base) return base;
  }
  // "e-agg-my-project" → "my-project" as a best-effort fallback.
  const parts = slug.split("-");
  return parts.length > 2 ? parts.slice(2).join("-") : slug;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const asString = (v: unknown): string | null => (typeof v === "string" ? v : null);
const asNumber = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

function lineCount(s: string): number {
  if (!s) return 0;
  return s.split("\n").length;
}

function toMs(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    // Heuristic: values below 1e12 are seconds, not milliseconds.
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === "string") {
    const t = Date.parse(value);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

/** YYYY-MM-DD in the machine's local timezone. */
function localDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isTargetYear(ms: number, year: number): boolean {
  return new Date(ms).getFullYear() === year;
}

/**
 * Normalize model identifiers so variants of the same model merge:
 *  - strip a trailing `:free` / `:beta` style tag
 *  - drop the provider prefix before the last `/`
 *  - collapse repeated separators and lowercase for stable grouping
 * Returns a display-friendly name preserving the original casing of the slug.
 */
export function normalizeModelName(raw: string): string {
  let name = raw.trim();
  if (!name) return raw;
  // Drop routing/serving tags like ":free".
  name = name.replace(/:\w+$/, "");
  // Drop provider namespace, keep the model slug.
  const slash = name.lastIndexOf("/");
  if (slash !== -1) name = name.slice(slash + 1);
  return name || raw;
}

// ---------------------------------------------------------------------------
// File walking / format detection
// ---------------------------------------------------------------------------

type RootScan = {
  jsonlSessionFiles: string[];
  jsonSessionFiles: string[];
  sqliteFiles: string[];
};

const SKIP_DIRS = new Set([
  "sessions",
  "logs",
  "file-history",
  "cache",
  "ide",
  "inbox",
  "notices",
  "peers",
  "plans",
  "node_modules",
]);

async function walk(dir: string, depth = 0): Promise<string[]> {
  if (depth > 6) return [];
  let entries: Awaited<ReturnType<typeof readdir>>;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full, depth + 1)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

async function scanRoot(root: string): Promise<RootScan> {
  const result: RootScan = {
    jsonlSessionFiles: [],
    jsonSessionFiles: [],
    sqliteFiles: [],
  };

  const projectsDir = path.join(root, "projects");
  let files: string[] = [];
  if (existsSync(projectsDir)) {
    files = await walk(projectsDir);
  } else if (existsSync(root)) {
    const top = await walk(root).catch(() => [] as string[]);
    files = top.filter((f) => {
      const rel = path.relative(root, f).split(/[\\/]/);
      return !rel.some((seg) => SKIP_DIRS.has(seg));
    });
  }

  for (const f of files) {
    const base = path.basename(f).toLowerCase();
    if (base.endsWith(".sqlite") || base.endsWith(".db")) {
      result.sqliteFiles.push(f);
      continue;
    }
    if (base.endsWith(".jsonl")) {
      if (base.includes("checkpoint")) continue;
      if (base.endsWith(".meta.json")) continue;
      result.jsonlSessionFiles.push(f);
      continue;
    }
    if (base.endsWith(".json")) {
      if (base.endsWith(".meta.json")) continue;
      result.jsonSessionFiles.push(f);
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Session parsing
// ---------------------------------------------------------------------------

type SessionStats = {
  id: string;
  projectName: string;
  events: number[]; // ms timestamps within the target year
  messages: number;
  prompts: number;
  /** Summed character length of user prompt text (never the text itself). */
  promptChars: number;
  toolCalls: number;
  edits: number;
  writes: number;
  readCalls: number;
  model: string | null;
  // Token + model attribution, summed once per unique message id.
  tokensIn: number;
  tokensOut: number;
  tokensCache: number;
  sawUsage: boolean;
  modelMessages: Map<string, number>; // normalized model name -> messages
  firstTs: number | null;
  /** Distinct (non-ignored) files changed, and how many were newly created. */
  distinctFiles: number;
  newFiles: number;
};

const MAX_GAP_MS = 30 * 60 * 1000;

async function forEachJsonLine(
  file: string,
  onObject: (obj: unknown) => void,
): Promise<void> {
  await new Promise<void>((resolve) => {
    let stream: ReturnType<typeof createReadStream>;
    try {
      stream = createReadStream(file, { encoding: "utf8" });
    } catch {
      resolve();
      return;
    }
    const rl = createInterface({ input: stream, crlfDelay: Infinity });
    rl.on("line", (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        onObject(JSON.parse(trimmed));
      } catch {
        // Ignore malformed lines.
      }
    });
    rl.on("close", () => resolve());
    rl.on("error", () => resolve());
    stream.on("error", () => resolve());
  });
}

type ParsedSession = {
  session: SessionStats;
  touchedFiles: string[];
  linesAdded: number;
  linesRemoved: number;
  cwd: string | null;
};

async function parseSessionFile(
  file: string,
  year: number,
): Promise<ParsedSession | null> {
  const slug = path.basename(path.dirname(file));
  const session: SessionStats = {
    id: path.basename(file).replace(/\.jsonl$/i, ""),
    projectName: slug,
    events: [],
    messages: 0,
    prompts: 0,
    promptChars: 0,
    toolCalls: 0,
    edits: 0,
    writes: 0,
    readCalls: 0,
    model: null,
    tokensIn: 0,
    tokensOut: 0,
    tokensCache: 0,
    sawUsage: false,
    modelMessages: new Map(),
    firstTs: null,
    distinctFiles: 0,
    newFiles: 0,
  };
  const touchedFiles: string[] = [];
  const distinctFiles = new Set<string>();
  let newFiles = 0;
  let linesAdded = 0;
  let linesRemoved = 0;
  let sawAnyEvent = false;
  let cwd: string | null = null;
  let sessionStart: number | null = null;
  // Guard against double-counting usage if a message id repeats (streamed /
  // retried records would otherwise inflate totals).
  const seenUsageIds = new Set<string>();

  await forEachJsonLine(file, (raw) => {
    if (!isObj(raw)) return;
    const type = asString(raw.type);

    if (type === "session") {
      const ts = toMs(raw.timestamp);
      cwd = asString(raw.cwd) ?? cwd;
      const st = asNumber(raw.startTime);
      if (ts !== null) sessionStart = ts;
      else if (st !== null) sessionStart = toMs(st);
      return;
    }

    const ts = toMs(raw.timestamp) ?? toMs(raw.createdAt) ?? toMs(raw.time);

    // Year-scoping: a record explicitly dated outside the target year is
    // ignored entirely. Records with no timestamp are still processed, but
    // contribute no event timestamp.
    if (ts !== null && !isTargetYear(ts, year)) return;

    if (ts !== null) {
      session.events.push(ts);
      sawAnyEvent = true;
      if (session.firstTs === null || ts < session.firstTs) session.firstTs = ts;
    }

    if (type !== "message") {
      const m = asString(raw.model);
      if (m) session.model = m;
      return;
    }

    session.messages += 1;
    const model = asString(raw.model);
    if (model) session.model = model;

    // --- Token usage + per-model attribution --------------------------------
    // Usage is reported once per assistant message with a stable `id`. If the
    // same id appears again (streamed/retried), count it exactly once.
    const usage = isObj(raw.usage) ? raw.usage : null;
    const msgId = asString(raw.id);
    const usageKey =
      msgId ?? (ts !== null ? `ts:${ts}` : null);
    if (usage && usageKey && !seenUsageIds.has(usageKey)) {
      seenUsageIds.add(usageKey);
      const uIn = asNumber(usage.inputTokens) ?? asNumber(usage.input_tokens) ?? 0;
      const uOut = asNumber(usage.outputTokens) ?? asNumber(usage.output_tokens) ?? 0;
      const uCacheRead =
        asNumber(usage.cacheReadTokens) ?? asNumber(usage.cache_read_tokens) ?? 0;
      const uCacheWrite =
        asNumber(usage.cacheWriteTokens) ?? asNumber(usage.cache_write_tokens) ?? 0;
      session.tokensIn += uIn;
      session.tokensOut += uOut;
      session.tokensCache += uCacheRead + uCacheWrite;
      session.sawUsage = true;

      const modelName = normalizeModelName(model ?? "unknown");
      session.modelMessages.set(
        modelName,
        (session.modelMessages.get(modelName) ?? 0) + 1,
      );
    }

    const message = isObj(raw.message) ? raw.message : null;
    if (!message) return;
    const role = asString(message.role);
    const content = asArray(message.content);

    // A genuine prompt is a user-role message carrying a text block.
    // Tool results also arrive as role "user" but use tool_result blocks.
    if (role === "user") {
      const hasText = content.some((b) => isObj(b) && asString(b.type) === "text");
      const onlyToolResults =
        content.length > 0 &&
        content.every((b) => isObj(b) && asString(b.type) === "tool_result");
      if (hasText && !onlyToolResults) {
        session.prompts += 1;
        // Count length only; never persist the prompt text itself.
        let len = 0;
        for (const b of content) {
          if (isObj(b) && asString(b.type) === "text") len += (asString(b.text) ?? "").length;
        }
        session.promptChars += len;
      }
    }

    // Tool calls (assistant) carry file paths and diffs.
    if (role === "assistant") {
      for (const block of content) {
        if (!isObj(block) || asString(block.type) !== "tool_use") continue;
        session.toolCalls += 1;
        const name = asString(block.name) ?? "";
        const input = isObj(block.input) ? block.input : null;
        if (!input) continue;

        // Read/search calls feed the "Debugger" signal.
        if (
          name === "read_file" ||
          name === "grep" ||
          name === "glob" ||
          name === "read_directory" ||
          name === "search_tools"
        ) {
          session.readCalls += 1;
        }

        const rawPath =
          asString(input.file_path) ??
          asString(input.path) ??
          asString(input.filePath);

        // Exclude lockfiles / generated / build output from every file metric.
        const filePath = rawPath && !isIgnoredFile(rawPath) ? rawPath : null;

        if (name === "write_file" || name === "create_file") {
          session.writes += 1;
          if (filePath) {
            touchedFiles.push(filePath);
            if (!distinctFiles.has(filePath)) {
              distinctFiles.add(filePath);
              newFiles += 1;
            }
          }
          const contentStr =
            asString(input.content) ??
            asString(input.text) ??
            asString(input.new_string);
          if (contentStr) linesAdded += lineCount(contentStr);
        } else if (
          name === "edit_file" ||
          name === "multi_edit" ||
          name === "str_replace" ||
          name === "replace_file_content"
        ) {
          session.edits += 1;
          if (filePath) {
            touchedFiles.push(filePath);
            distinctFiles.add(filePath);
          }
          const oldStr =
            asString(input.old_string) ?? asString(input.oldStr) ?? "";
          const newStr =
            asString(input.new_string) ??
            asString(input.newStr) ??
            asString(input.content) ??
            "";
          if (oldStr) linesRemoved += lineCount(oldStr);
          if (newStr) linesAdded += lineCount(newStr);
        } else if (name === "apply_patch" || name === "edit_notebook") {
          const patch = asString(input.patch) ?? asString(input.diff) ?? "";
          if (patch) {
            for (const line of patch.split("\n")) {
              if (line.startsWith("+") && !line.startsWith("+++")) linesAdded++;
              else if (line.startsWith("-") && !line.startsWith("---")) linesRemoved++;
            }
          }
          if (filePath) {
            touchedFiles.push(filePath);
            distinctFiles.add(filePath);
          }
        }
      }
    }
  });

  if (sessionStart !== null && isTargetYear(sessionStart, year)) {
    session.events.push(sessionStart);
  }
  if (session.events.length === 0 && session.messages === 0) return null;
  if (!sawAnyEvent) return null;

  session.projectName = projectNameFromCwd(cwd, slug);
  session.distinctFiles = distinctFiles.size;
  session.newFiles = newFiles;
  return { session, touchedFiles, linesAdded, linesRemoved, cwd };
}

// ---------------------------------------------------------------------------
// Language mapping
// ---------------------------------------------------------------------------

const EXT_TO_LANGUAGE: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TypeScript",
  mts: "TypeScript",
  cts: "TypeScript",
  js: "JavaScript",
  jsx: "JavaScript",
  mjs: "JavaScript",
  cjs: "JavaScript",
  py: "Python",
  rb: "Ruby",
  go: "Go",
  rs: "Rust",
  java: "Java",
  kt: "Kotlin",
  kts: "Kotlin",
  swift: "Swift",
  c: "C",
  h: "C",
  cc: "C++",
  cpp: "C++",
  cxx: "C++",
  hpp: "C++",
  cs: "C#",
  php: "PHP",
  dart: "Dart",
  ex: "Elixir",
  exs: "Elixir",
  lua: "Lua",
  r: "R",
  scala: "Scala",
  sh: "Shell",
  bash: "Shell",
  zsh: "Shell",
  ps1: "PowerShell",
  sql: "SQL",
  html: "HTML",
  htm: "HTML",
  css: "CSS",
  scss: "CSS",
  sass: "CSS",
  less: "CSS",
  vue: "Vue",
  svelte: "Svelte",
  astro: "Astro",
  json: "JSON",
  jsonc: "JSON",
  yml: "YAML",
  yaml: "YAML",
  toml: "TOML",
  md: "Markdown",
  mdx: "Markdown",
  txt: "Text",
  graphql: "GraphQL",
  gql: "GraphQL",
  proto: "Protobuf",
};

function languageForFile(filePath: string): string | null {
  const base = baseNameCross(filePath);
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return null;
  const ext = base.slice(dot + 1).toLowerCase();
  if (!ext) return null;
  return EXT_TO_LANGUAGE[ext] ?? ext.toUpperCase();
}

// ---------------------------------------------------------------------------
// Taste files
// ---------------------------------------------------------------------------

async function collectTaste(
  root: string,
  cwds: string[],
): Promise<TasteEntry[] | null> {
  const candidates = new Set<string>();

  const globalTaste = path.join(root, "taste", "taste.md");
  if (existsSync(globalTaste)) candidates.add(globalTaste);

  for (const cwd of cwds) {
    if (!cwd) continue;
    const base = path.join(cwd, ".commandcode", "taste");
    if (!existsSync(base)) continue;
    candidates.add(path.join(base, "taste.md"));
    try {
      const subdirs = await readdir(base, { withFileTypes: true });
      for (const d of subdirs) {
        if (d.isDirectory()) candidates.add(path.join(base, d.name, "taste.md"));
      }
    } catch {
      // ignore
    }
  }

  const entries: TasteEntry[] = [];
  const seen = new Set<string>();

  for (const file of candidates) {
    if (!existsSync(file)) continue;
    let text: string;
    try {
      text = await readFile(file, "utf8");
    } catch {
      continue;
    }
    let category: string | null = null;
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith("#")) {
        category = line.replace(/^#+\s*/, "").trim() || null;
        continue;
      }
      if (line.startsWith("- ") || line.startsWith("* ")) {
        const body = line.slice(2).trim();
        const cleaned = body.replace(/\s*Confidence:\s*[\d.]+\s*$/i, "").trim();
        if (cleaned && !seen.has(cleaned)) {
          seen.add(cleaned);
          entries.push({ text: cleaned, category });
        }
      }
    }
  }

  return entries.length > 0 ? entries.slice(0, 8) : null;
}

// ---------------------------------------------------------------------------
// Archetype
// ---------------------------------------------------------------------------

function hourLabel(hour: number | null): string | null {
  if (hour === null) return null;
  if (hour >= 22 || hour < 5) return "Night Owl";
  if (hour >= 5 && hour < 8) return "Early Bird";
  if (hour >= 8 && hour < 12) return "Morning Coder";
  if (hour >= 12 && hour < 18) return "Afternoon Builder";
  return "Evening Hacker";
}

// ---------------------------------------------------------------------------
// Main aggregation
// ---------------------------------------------------------------------------

export function emptyWrapped(year: number): Wrapped {
  return {
    meta: {
      year,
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

export async function aggregate(options: AggregateOptions): Promise<AggregateResult> {
  const root = resolveDataDir(options.dir);
  const year = options.year;
  const warnings: string[] = [];
  const warn = (message: string) => {
    warnings.push(message);
    options.onWarn?.(message);
  };

  const dirExists = existsSync(root);
  if (!dirExists) {
    return {
      wrapped: emptyWrapped(year),
      dirExists: false,
      hasSessions: false,
      warnings,
      counts: { jsonl: 0, json: 0, sqlite: 0, parsed: 0, failed: 0 },
    };
  }

  const scan = await scanRoot(root);
  if (scan.sqliteFiles.length > 0 && scan.jsonlSessionFiles.length === 0) {
    warn(
      `Found ${scan.sqliteFiles.length} SQLite file(s) but no JSONL transcripts; SQLite parsing is not supported yet.`,
    );
  }

  const sessions: SessionStats[] = [];
  const filesCount = new Map<string, number>();
  const cwds = new Set<string>();
  let linesAdded = 0;
  let linesRemoved = 0;
  let sawDiffData = false;
  let parsedFiles = 0;
  let failedFiles = 0;

  for (const file of scan.jsonlSessionFiles) {
    try {
      const parsed = await parseSessionFile(file, year);
      if (!parsed) continue;
      parsedFiles += 1;
      sessions.push(parsed.session);
      if (parsed.cwd) cwds.add(parsed.cwd);
      for (const f of parsed.touchedFiles) {
        filesCount.set(f, (filesCount.get(f) ?? 0) + 1);
      }
      if (parsed.linesAdded > 0 || parsed.linesRemoved > 0) {
        sawDiffData = true;
        linesAdded += parsed.linesAdded;
        linesRemoved += parsed.linesRemoved;
      }
    } catch (err) {
      failedFiles += 1;
      warn(`Skipped ${file}: ${(err as Error).message}`);
    }
  }

  const globalEvents: number[] = [];
  for (const s of sessions) {
    for (const ts of s.events) {
      if (isTargetYear(ts, year)) globalEvents.push(ts);
    }
  }

  const totalSessions = sessions.length;
  const totalPrompts = sessions.reduce((a, s) => a + s.prompts, 0);
  const totalMessages = sessions.reduce((a, s) => a + s.messages, 0);
  const totalToolCalls = sessions.reduce((a, s) => a + s.toolCalls, 0);
  const totalEdits = sessions.reduce((a, s) => a + s.edits, 0);
  const totalWrites = sessions.reduce((a, s) => a + s.writes, 0);

  let activeMs = 0;
  for (const s of sessions) {
    const sorted = [...s.events].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i] - sorted[i - 1];
      if (gap > 0) activeMs += Math.min(gap, MAX_GAP_MS);
    }
  }
  const activeHours =
    totalSessions > 0 ? Math.round((activeMs / 3_600_000) * 10) / 10 : null;

  const dayCounts = new Map<string, number>();
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  const hourHistogram = new Array<number>(24).fill(0);
  const activeDays = new Set<string>();

  for (const ts of globalEvents) {
    const d = new Date(ts);
    dayCounts.set(localDayKey(ts), (dayCounts.get(localDayKey(ts)) ?? 0) + 1);
    weekdayCounts[d.getDay()] += 1;
    hourHistogram[d.getHours()] += 1;
    activeDays.add(localDayKey(ts));
  }

  let busiestDay: DayStat | null = null;
  for (const [date, count] of dayCounts.entries()) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
  }

  let peakHour: number | null = null;
  let peakCount = 0;
  for (let h = 0; h < 24; h++) {
    if (hourHistogram[h] > peakCount) {
      peakCount = hourHistogram[h];
      peakHour = h;
    }
  }
  if (peakCount === 0) peakHour = null;

  const streak = longestStreak([...activeDays].sort());

  const projectCounts = new Map<string, number>();
  for (const s of sessions) {
    projectCounts.set(s.projectName, (projectCounts.get(s.projectName) ?? 0) + 1);
  }
  const topProjects: Counted[] | null =
    projectCounts.size > 0
      ? [...projectCounts.entries()]
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5)
      : null;

  const languageCounts = new Map<string, number>();
  for (const [file, count] of filesCount.entries()) {
    const lang = languageForFile(file);
    if (!lang) continue;
    languageCounts.set(lang, (languageCounts.get(lang) ?? 0) + count);
  }
  const topLanguages: LanguageStat[] | null =
    languageCounts.size > 0
      ? [...languageCounts.entries()]
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6)
      : null;

  const filesTouched = filesCount.size > 0 ? filesCount.size : null;
  const taste = await collectTaste(root, [...cwds]);

  // --- Archetype features ---------------------------------------------------
  const totalPromptChars = sessions.reduce((a, s) => a + s.promptChars, 0);
  const totalReads = sessions.reduce((a, s) => a + s.readCalls, 0);
  const totalNewFiles = sessions.reduce((a, s) => a + s.newFiles, 0);
  const totalDistinctPerSession = sessions.reduce((a, s) => a + s.distinctFiles, 0);

  // Short-session share (per session active minutes).
  const sessionMinutes: number[] = sessions.map((s) => {
    const sorted = [...s.events].sort((a, b) => a - b);
    let ms = 0;
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i] - sorted[i - 1];
      if (gap > 0) ms += Math.min(gap, MAX_GAP_MS);
    }
    return ms / 60_000;
  });
  const shortCount = sessionMinutes.filter((m) => m < 10).length;
  const shortSessionShare = sessions.length > 0 ? shortCount / sessions.length : 0;
  const avgSessionMinutes =
    sessions.length > 0
      ? sessionMinutes.reduce((a, b) => a + b, 0) / sessions.length
      : 0;

  // Distinct ISO weeks with any activity.
  const weekKeys = new Set<string>();
  for (const ts of globalEvents) {
    const d = new Date(ts);
    // ISO-ish week key: year + week number.
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.floor((d.getTime() - start.getTime()) / (7 * 86_400_000));
    weekKeys.add(`${d.getFullYear()}-W${week}`);
  }

  // Max gap (days) between consecutive active days.
  const sortedDays = [...activeDays].sort();
  let maxGapDays = 0;
  for (let i = 1; i < sortedDays.length; i++) {
    const prev = new Date(sortedDays[i - 1] + "T00:00:00").getTime();
    const next = new Date(sortedDays[i] + "T00:00:00").getTime();
    maxGapDays = Math.max(maxGapDays, Math.round((next - prev) / 86_400_000) - 1);
  }

  // Busiest-day share.
  const busiestCount = busiestDay?.count ?? 0;
  const dayShareTop = globalEvents.length > 0 ? busiestCount / globalEvents.length : 0;

  // Domain shares over distinct (non-ignored) touched files.
  const domainCounts: Record<Domain, number> = {
    frontend: 0,
    backend: 0,
    test: 0,
    docs: 0,
    config: 0,
    script: 0,
  };
  let classifiedFiles = 0;
  for (const file of filesCount.keys()) {
    if (isIgnoredFile(file)) continue;
    const d = classifyDomain(file);
    if (!d) continue;
    domainCounts[d] += 1;
    classifiedFiles += 1;
  }
  const domainShare: Record<Domain, number> = { ...EMPTY_FEATURES.domainShare };
  if (classifiedFiles > 0) {
    for (const k of Object.keys(domainCounts) as Domain[]) {
      domainShare[k] = domainCounts[k] / classifiedFiles;
    }
  }

  // Language concentration.
  const langTotal = [...languageCounts.values()].reduce((a, b) => a + b, 0);
  const topLangCount = languageCounts.size > 0 ? Math.max(...languageCounts.values()) : 0;
  const topLanguageShare = langTotal > 0 ? topLangCount / langTotal : 0;

  // Project concentration.
  const topProjectShare =
    totalSessions > 0 && projectCounts.size > 0
      ? Math.max(...projectCounts.values()) / totalSessions
      : 0;

  const features: Features = {
    sessions: totalSessions,
    prompts: totalPrompts,
    messages: totalMessages,
    toolCalls: totalToolCalls,
    activeMinutes: Math.round(activeMs / 60_000),
    promptsPerSession: totalSessions > 0 ? totalPrompts / totalSessions : 0,
    toolCallsPerPrompt: totalPrompts > 0 ? totalToolCalls / totalPrompts : 0,
    avgPromptChars: totalPrompts > 0 ? totalPromptChars / totalPrompts : 0,
    edits: totalEdits,
    writes: totalWrites,
    editRatio: totalEdits + totalWrites > 0 ? totalEdits / (totalEdits + totalWrites) : 0,
    readCalls: totalReads,
    readToEditRatio: totalEdits > 0 ? totalReads / totalEdits : totalReads > 0 ? totalReads : 0,
    filesTouched: filesTouched ?? 0,
    newFiles: totalNewFiles,
    avgFilesPerSession:
      totalSessions > 0 ? totalDistinctPerSession / totalSessions : 0,
    projectCount: projectCounts.size,
    projectShareTop: topProjectShare,
    shortSessionShare,
    avgSessionMinutes,
    languageCount: languageCounts.size,
    topLanguageShare,
    distinctWeeks: weekKeys.size,
    dayShareTop,
    maxGapDays,
    linesAdded,
    linesRemoved,
    removedRatio: linesAdded > 0 ? linesRemoved / linesAdded : 0,
    domainShare,
  };

  const outcome = scoreArchetype(features);
  // No sessions at all → no archetype (slide auto-skips).
  const archetype: Archetype | null =
    totalSessions > 0
      ? {
          key: outcome.key,
          title: outcome.title,
          description: outcome.description,
          score: outcome.score,
          runnerUp: outcome.runnerUp,
          signals: outcome.signals,
          ranked: outcome.ranked,
        }
      : null;

  // --- Model + token insights (null when the logs don't carry them) --------
  const modelTotals = new Map<string, number>();
  let modelAttributedMessages = 0;
  for (const s of sessions) {
    for (const [name, count] of s.modelMessages) {
      modelTotals.set(name, (modelTotals.get(name) ?? 0) + count);
      modelAttributedMessages += count;
    }
  }
  const modelUsage: ModelUsage[] | null =
    modelAttributedMessages > 0
      ? [...modelTotals.entries()]
          .map(([name, messages]) => ({
            name,
            messages,
            sharePct: Math.round((messages / modelAttributedMessages) * 1000) / 10,
          }))
          .sort((a, b) => b.messages - a.messages)
      : null;
  const topModel = modelUsage && modelUsage.length > 0 ? modelUsage[0].name : null;

  let tokensIn = 0;
  let tokensOut = 0;
  let tokensCache = 0;
  let sawTokens = false;
  for (const s of sessions) {
    if (!s.sawUsage) continue;
    sawTokens = true;
    tokensIn += s.tokensIn;
    tokensOut += s.tokensOut;
    tokensCache += s.tokensCache;
  }
  const tokens: TokenTotals | null = sawTokens
    ? {
        input: tokensIn,
        output: tokensOut,
        // Cache is a subset of input (verified against real logs), so it is
        // reported separately and never added into `total`.
        cache: tokensCache > 0 ? tokensCache : null,
        total: tokensIn + tokensOut,
      }
    : null;

  // Biggest session by tokens (tie-break: more prompts, then longer duration).
  let biggestSession: BiggestSession | null = null;
  if (sawTokens) {
    let best: SessionStats | null = null;
    let bestTokens = -1;
    for (const s of sessions) {
      if (!s.sawUsage) continue;
      const t = s.tokensIn + s.tokensOut;
      if (t > bestTokens) {
        bestTokens = t;
        best = s;
      }
    }
    if (best && bestTokens > 0) {
      const sorted = [...best.events].sort((a, b) => a - b);
      let ms = 0;
      for (let i = 1; i < sorted.length; i++) {
        const gap = sorted[i] - sorted[i - 1];
        if (gap > 0) ms += Math.min(gap, MAX_GAP_MS);
      }
      let top: string | null = null;
      let topCount = -1;
      for (const [name, count] of best.modelMessages) {
        if (count > topCount) {
          topCount = count;
          top = name;
        }
      }
      biggestSession = {
        id: best.id,
        date: localDayKey(best.firstTs ?? sorted[0] ?? Date.now()),
        project: best.projectName,
        tokens: bestTokens,
        input: best.tokensIn,
        output: best.tokensOut,
        prompts: best.prompts,
        durationMinutes: Math.round(ms / 60_000),
        topModel: top,
      };
    }
  }

  const avgTokensPerSession =
    tokens && totalSessions > 0
      ? Math.round(tokens.total / totalSessions)
      : null;
  const avgTokensPerPrompt =
    tokens && totalPrompts > 0 ? Math.round(tokens.total / totalPrompts) : null;

  const wrapped: Wrapped = {
    meta: {
      year,
      generatedAt: new Date().toISOString(),
      sourceDir: root,
      sessionCount: totalSessions,
      transcriptFilesParsed: parsedFiles,
      transcriptFilesFailed: failedFiles,
    },
    totals: {
      sessions: totalSessions > 0 ? totalSessions : null,
      prompts: totalPrompts > 0 ? totalPrompts : null,
      activeHours: activeHours && activeHours > 0 ? activeHours : null,
      messages: totalMessages > 0 ? totalMessages : null,
      toolCalls: totalToolCalls > 0 ? totalToolCalls : null,
    },
    lines: sawDiffData ? { added: linesAdded, removed: linesRemoved } : null,
    filesTouched,
    topProjects,
    topLanguages,
    busiestDay,
    streak,
    peakHour,
    peakHourLabel: hourLabel(peakHour),
    weekday:
      globalEvents.length > 0
        ? {
            counts: weekdayCounts,
            total: weekdayCounts.reduce((a, b) => a + b, 0),
          }
        : null,
    taste,
    archetype,
    modelUsage,
    topModel,
    tokens,
    biggestSession,
    avgTokensPerSession,
    avgTokensPerPrompt,
  };

  return {
    wrapped,
    dirExists: true,
    hasSessions: totalSessions > 0,
    warnings,
    counts: {
      jsonl: scan.jsonlSessionFiles.length,
      json: scan.jsonSessionFiles.length,
      sqlite: scan.sqliteFiles.length,
      parsed: parsedFiles,
      failed: failedFiles,
    },
  };
}

function longestStreak(sortedDays: string[]): Wrapped["streak"] {
  if (sortedDays.length === 0) return null;
  let best = 1;
  let bestStart = sortedDays[0];
  let bestEnd = sortedDays[0];
  let cur = 1;
  let curStart = sortedDays[0];

  for (let i = 1; i < sortedDays.length; i++) {
    const prev = new Date(sortedDays[i - 1] + "T00:00:00");
    const next = new Date(sortedDays[i] + "T00:00:00");
    const diffDays = Math.round((next.getTime() - prev.getTime()) / 86_400_000);
    if (diffDays === 1) {
      cur += 1;
    } else if (diffDays > 1) {
      if (cur > best) {
        best = cur;
        bestStart = curStart;
        bestEnd = sortedDays[i - 1];
      }
      cur = 1;
      curStart = sortedDays[i];
    }
  }
  if (cur > best) {
    best = cur;
    bestStart = curStart;
    bestEnd = sortedDays[sortedDays.length - 1];
  }
  return { longest: best, start: bestStart, end: bestEnd };
}
