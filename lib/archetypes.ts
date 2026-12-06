/**
 * Archetype scoring engine.
 *
 * Pure, dependency-free (no Node built-ins) so it can be imported by both the
 * aggregator and the client UI. Every threshold lives in ARCHETYPE_CONFIG
 * below — nothing is scattered through the scorers.
 *
 * Model: each archetype returns a 0–100 score from normalized signals. An
 * archetype at its config "hi" cap scores ARCHETYPE_CONFIG.cap (85), not 100;
 * 100 is reserved for genuinely extreme outliers. Ties are broken by a
 * secondary-signal strength, then by CATALOGUE order (most specific first).
 * If no archetype clears ARCHETYPE_CONFIG.balancedMaxScore, → "Balanced".
 */

// ---------------------------------------------------------------------------
// Config — ALL thresholds live here, with comments.
// ---------------------------------------------------------------------------

export const ARCHETYPE_CONFIG = {
  /** Minimum sessions before any archetype can win (low-data → Balanced). */
  minSessions: 10,
  /** If the best archetype scores at or below this, use Balanced instead. */
  balancedMaxScore: 40,
  /** A session shorter than this many active minutes counts as "short". */
  shortSessionMinutes: 10,

  /** Marathoner: ramp on average session minutes. */
  avgSessionMinutes: { lo: 45, hi: 120 },
  /** Sprinter: sessions needed to count as "many", and short-session share. */
  sprinter: { sessions: { lo: 15, hi: 60 }, shortShare: { lo: 0.4, hi: 0.8 }, editsPerSession: { lo: 0.5, hi: 2 } },
  /** Tinkerer: many sessions, short, and few edits per session. */
  tinkerer: { sessions: { lo: 20, hi: 80 }, shortShare: { lo: 0.4, hi: 0.8 }, editsPerSession: { lo: 0.2, hi: 0.8 } },
  /** Autopilot: few prompts/session, many tool calls/prompt. */
  autopilot: { promptsPerSession: { lo: 3, hi: 10 }, toolCallsPerPrompt: { lo: 4, hi: 12 } },
  /** Conversationalist: many prompts per session. */
  promptsPerSessionHigh: { lo: 10, hi: 25 },
  /** Novelist: high average prompt length (characters). */
  promptCharsLong: { lo: 400, hi: 1200 },
  /** One-liner: short prompts, but enough of them to matter. */
  promptCharsShort: { lo: 40, hi: 150 },
  oneLinerPrompts: { lo: 10, hi: 50 },
  /** Binge coder: share of events on the single busiest day. */
  dayShareTop: { lo: 0.3, hi: 0.6 },

  /** Loyalist: share of sessions in the top project. */
  projectShareTop: { lo: 0.6, hi: 0.9 },
  /** Explorer: distinct project count. */
  projectCount: { lo: 5, hi: 15 },
  /** Founder: newly-created files + multiple projects. */
  founderNewFiles: { lo: 10, hi: 60 },
  founderProjects: { lo: 2, hi: 8 },
  /** Maintainer: edit ratio, distinct weeks, and edit volume. */
  editRatio: { lo: 0.6, hi: 0.9 },
  maintainerWeeks: { lo: 8, hi: 30 },
  maintainerEdits: { lo: 20, hi: 100 },
  /** Refactorer: edit ratio + edit volume. */
  refactorerEdits: { lo: 25, hi: 120 },
  /** Cleaner: removed/added ratio + enough added lines to be meaningful. */
  removedRatio: { lo: 0.5, hi: 1.0 },
  cleanerLinesAdded: { lo: 100, hi: 1000 },
  /** Comeback Kid: largest gap between active days. */
  maxGapDays: { lo: 12, hi: 30 },
  /** Architect: average distinct files changed per editing session. */
  avgFilesPerSession: { lo: 3, hi: 8 },
  /** Debugger: read/search calls per edit. */
  readToEdit: { lo: 3, hi: 10 },
  /** Shipper: write volume + new files, favouring few projects (depth). */
  shipperWrites: { lo: 20, hi: 100 },
  shipperNewFiles: { lo: 10, hi: 60 },
  shipperProjects: { lo: 3, hi: 8 },
  /** Polyglot: distinct languages. */
  languageCount: { lo: 5, hi: 7 },
  /** Specialist: dominant-language share (and few languages). */
  topLanguageShare: { lo: 0.8, hi: 0.95 },
  specialistLanguages: { lo: 2, hi: 5 },

  /** Domain archetypes: share of classified file touches. */
  domainShare: { lo: 0.3, hi: 0.7 },
  /** Full-stack: meaningful amounts of BOTH frontend and backend. */
  fullStackShare: { lo: 0.2, hi: 0.45 },

  /**
   * Score rescaling. A raw signal ramp reaching its `hi` maps to this cap (not
   * 100), so scores below 100 unless a signal runs past hi by `overshoot`
   * (e.g. 3× beyond the cap band) — reserving 100 for real outliers.
   */
  cap: 85,
  /** How far past `hi` a value must go to reach a full 100. */
  overshoot: 3,

  /** Number of "why" lines shown on the slide. */
  maxSignals: 2,
} as const;

// ---------------------------------------------------------------------------
// File classification + exclusion
// ---------------------------------------------------------------------------

export type Domain = "frontend" | "backend" | "test" | "docs" | "config" | "script";

/** Basenames / path fragments that never count toward any file metric. */
const IGNORED_BASENAMES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "composer.lock",
  "gemfile.lock",
  "poetry.lock",
  "cargo.lock",
  "go.sum",
  "bun.lockb",
]);

/** Path fragments that mark generated / vendored / build output. */
const IGNORED_PATH_PARTS = [
  "/node_modules/",
  "/dist/",
  "/build/",
  "/out/",
  "/.next/",
  "/coverage/",
  "/vendor/",
  "/.git/",
  "/__pycache__/",
  "/target/",
];

/** Filename suffixes for generated / minified / map files. */
const IGNORED_SUFFIXES = [".min.js", ".min.css", ".map", ".generated.ts", ".generated.js", ".pb.go", ".lock"];

function lowerPosix(p: string): string {
  return p.replace(/\\/g, "/").toLowerCase();
}

/** True if a file must be excluded from all edit/write/file counts. */
export function isIgnoredFile(filePath: string): boolean {
  const p = lowerPosix(filePath);
  const base = p.split("/").pop() ?? p;
  if (IGNORED_BASENAMES.has(base)) return true;
  if (p.includes(".commandcode/")) return true;
  if (IGNORED_PATH_PARTS.some((part) => p.includes(part))) return true;
  if (IGNORED_SUFFIXES.some((suf) => base.endsWith(suf))) return true;
  // Generic lockfiles: *.lock (handled by suffix) and *-lock.json.
  if (base.endsWith("-lock.json")) return true;
  return false;
}

/** Domain classification: extension + path patterns, one precedence order. */
export function classifyDomain(filePath: string): Domain | null {
  const p = lowerPosix(filePath);
  const base = p.split("/").pop() ?? p;
  const ext = base.includes(".") ? base.slice(base.lastIndexOf(".") + 1) : "";

  const has = (frag: string) => p.includes(frag);

  // 1. Test files (highest precedence — a test is a test regardless of language).
  if (
    /\.(test|spec)\.[a-z0-9]+$/.test(base) ||
    base.startsWith("test_") ||
    base.endsWith("_test.go") ||
    has("/__tests__/") ||
    has("/tests/") ||
    has("/test/") ||
    has("/spec/")
  ) {
    return "test";
  }

  // 2. Docs.
  if (["md", "mdx", "txt", "rst"].includes(ext) || has("/docs/") || base.startsWith("readme")) {
    return "docs";
  }

  // 3. Config / CI.
  if (
    ["json", "jsonc", "yaml", "yml", "toml", "ini", "env", "cfg", "conf"].includes(ext) ||
    base.startsWith(".env") ||
    base === "dockerfile" ||
    base.startsWith("docker-compose") ||
    has("/.github/") ||
    has("/.gitlab-ci")
  ) {
    return "config";
  }

  // 4. Scripts.
  if (["sh", "bash", "zsh", "ps1", "bat", "cmd", "py"].includes(ext)) {
    return "script";
  }

  // 5. Frontend.
  if (
    ["tsx", "jsx", "vue", "svelte", "astro", "css", "scss", "sass", "less", "html", "htm"].includes(ext) ||
    has("/components/") ||
    has("/pages/") ||
    has("/styles/") ||
    has("/public/") ||
    has("/app/") && ext === "ts"
  ) {
    return "frontend";
  }

  // 6. Backend (remaining server-side languages + paths).
  if (
    ["go", "rs", "java", "kt", "kts", "php", "rb", "cs", "sql", "ex", "exs", "scala"].includes(ext) ||
    has("/server/") ||
    has("/backend/") ||
    has("/api/") ||
    has("/controllers/") ||
    has("/models/") ||
    has("/routes/") ||
    has("/services/") ||
    has("/migrations/") ||
    has("/db/")
  ) {
    return "backend";
  }

  // Plain .ts/.js with no path hint: treat as frontend (most common in this data).
  if (["ts", "js", "mjs", "cjs"].includes(ext)) return "frontend";

  return null;
}

// ---------------------------------------------------------------------------
// Feature vector (computed by the aggregator, or crafted by tests)
// ---------------------------------------------------------------------------

export type Features = {
  sessions: number;
  prompts: number;
  messages: number;
  toolCalls: number;
  activeMinutes: number;
  promptsPerSession: number;
  toolCallsPerPrompt: number;
  avgPromptChars: number;
  edits: number;
  writes: number;
  editRatio: number;
  readCalls: number;
  readToEditRatio: number;
  filesTouched: number;
  newFiles: number;
  avgFilesPerSession: number;
  projectCount: number;
  projectShareTop: number;
  shortSessionShare: number;
  avgSessionMinutes: number;
  languageCount: number;
  topLanguageShare: number;
  distinctWeeks: number;
  dayShareTop: number;
  maxGapDays: number;
  linesAdded: number;
  linesRemoved: number;
  removedRatio: number;
  domainShare: Record<Domain, number>;
};

export const EMPTY_FEATURES: Features = {
  sessions: 0,
  prompts: 0,
  messages: 0,
  toolCalls: 0,
  activeMinutes: 0,
  promptsPerSession: 0,
  toolCallsPerPrompt: 0,
  avgPromptChars: 0,
  edits: 0,
  writes: 0,
  editRatio: 0,
  readCalls: 0,
  readToEditRatio: 0,
  filesTouched: 0,
  newFiles: 0,
  avgFilesPerSession: 0,
  projectCount: 0,
  projectShareTop: 0,
  shortSessionShare: 0,
  avgSessionMinutes: 0,
  languageCount: 0,
  topLanguageShare: 0,
  distinctWeeks: 0,
  dayShareTop: 0,
  maxGapDays: 0,
  linesAdded: 0,
  linesRemoved: 0,
  removedRatio: 0,
  domainShare: { frontend: 0, backend: 0, test: 0, docs: 0, config: 0, script: 0 },
};

// ---------------------------------------------------------------------------
// Scoring helpers
// ---------------------------------------------------------------------------

/**
 * During scoring we record the strongest *uncapped* normalized signal per
 * archetype so capped ties (e.g. two at 85) can be broken by real signal
 * strength rather than catalogue order.
 */
let strengthAccumulator = 0;
function noteStrength(t: number): void {
  if (Number.isFinite(t) && t > strengthAccumulator) strengthAccumulator = t;
}

/**
 * Map a normalized position t (0 = at baseline, 1 = at cap, >1 = overshoot)
 * into the rescaled score band:
 *  - t <= 0 → 0
 *  - t = 1  → ARCHETYPE_CONFIG.cap (85)
 *  - t >= overshoot → 100 (extreme outliers only)
 */
function band(t: number): number {
  const cap = ARCHETYPE_CONFIG.cap;
  if (!Number.isFinite(t) || t <= 0) return 0;
  if (t <= 1) return t * cap;
  const over = Math.min(1, (t - 1) / (ARCHETYPE_CONFIG.overshoot - 1 || 1));
  return cap + over * (100 - cap);
}

/**
 * Linear ramp: value <= lo → 0, value = hi → cap (85), vastly above → 100.
 * Missing/NaN → 0.
 */
function ramp(value: number, lo: number, hi: number): number {
  if (!Number.isFinite(value) || hi <= lo) return 0;
  const t = (value - lo) / (hi - lo);
  noteStrength(t);
  return band(t);
}

/** Inverse ramp: value <= lo → 100-side, value >= hi → 0. */
function invRamp(value: number, lo: number, hi: number): number {
  if (!Number.isFinite(value) || hi <= lo) return 0;
  const t = (hi - value) / (hi - lo);
  noteStrength(t);
  return band(t);
}

/** All conditions must hold (score = the weakest link). */
function allOf(...scores: number[]): number {
  if (scores.length === 0) return 0;
  return Math.min(...scores);
}

const pct = (x: number): string => `${Math.round(x * 100)}%`;

// ---------------------------------------------------------------------------
// Archetypes
// ---------------------------------------------------------------------------

export type ArchetypeDef = {
  key: ArchetypeKey;
  title: string;
  description: string;
  /** 0–100 score from normalized signals. Never throws on missing data. */
  score: (f: Features) => number;
  /** Up to 3 short human-readable "why" lines. */
  signals: (f: Features) => string[];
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

/** Ordered by tie-break priority: most specific / rarest first. */
export const ARCHETYPES: ArchetypeDef[] = [
  {
    key: "architect",
    title: "The Architect",
    description: "You think in systems — your changes ripple across many files at once.",
    score: (f) => ramp(f.avgFilesPerSession, ARCHETYPE_CONFIG.avgFilesPerSession.lo, ARCHETYPE_CONFIG.avgFilesPerSession.hi),
    signals: (f) => [
      `${f.avgFilesPerSession.toFixed(1)} files changed per editing session`,
      `across ${f.filesTouched} distinct files`,
    ],
  },
  {
    key: "debugger",
    title: "The Debugger",
    description: "You read far more than you write — a detective before a surgeon.",
    score: (f) => ramp(f.readToEditRatio, ARCHETYPE_CONFIG.readToEdit.lo, ARCHETYPE_CONFIG.readToEdit.hi),
    signals: (f) => [
      `${f.readToEditRatio.toFixed(1)}x more reads/searches than edits`,
      `${f.readCalls} read/search calls`,
    ],
  },
  {
    key: "cleaner",
    title: "The Cleaner",
    description: "You delete as much as you add. Less code, more clarity.",
    score: (f) =>
      allOf(
        ramp(f.removedRatio, ARCHETYPE_CONFIG.removedRatio.lo, ARCHETYPE_CONFIG.removedRatio.hi),
        ramp(f.linesAdded, ARCHETYPE_CONFIG.cleanerLinesAdded.lo, ARCHETYPE_CONFIG.cleanerLinesAdded.hi),
      ),
    signals: (f) => [
      `${f.linesRemoved.toLocaleString("en-US")} lines removed vs ${f.linesAdded.toLocaleString("en-US")} added`,
      `${pct(f.removedRatio)} deletion ratio`,
    ],
  },
  {
    key: "refactorer",
    title: "The Refactorer",
    description: "You don't just add code — you reshape it with surgical edits.",
    score: (f) =>
      allOf(
        ramp(f.editRatio, ARCHETYPE_CONFIG.editRatio.lo, ARCHETYPE_CONFIG.editRatio.hi),
        ramp(f.edits, ARCHETYPE_CONFIG.refactorerEdits.lo, ARCHETYPE_CONFIG.refactorerEdits.hi),
      ),
    signals: (f) => [
      `${pct(f.editRatio)} of your edits were surgical`,
      `${f.edits} edits to existing files`,
    ],
  },
  {
    key: "tester",
    title: "The Tester",
    description: "If it isn't tested, it isn't done. You live in the test suite.",
    score: (f) => ramp(f.domainShare.test, ARCHETYPE_CONFIG.domainShare.lo, ARCHETYPE_CONFIG.domainShare.hi),
    signals: (f) => [`${pct(f.domainShare.test)} of file touches were test files`],
  },
  {
    key: "scribe",
    title: "The Scribe",
    description: "You document as you build — the README is always current.",
    score: (f) => ramp(f.domainShare.docs, ARCHETYPE_CONFIG.domainShare.lo, ARCHETYPE_CONFIG.domainShare.hi),
    signals: (f) => [`${pct(f.domainShare.docs)} of file touches were docs`],
  },
  {
    key: "configurator",
    title: "The Configurator",
    description: "JSON, YAML, CI — you keep the machine humming and the pipelines green.",
    score: (f) => ramp(f.domainShare.config, ARCHETYPE_CONFIG.domainShare.lo, ARCHETYPE_CONFIG.domainShare.hi),
    signals: (f) => [`${pct(f.domainShare.config)} of file touches were config/CI`],
  },
  {
    key: "scripter",
    title: "The Scripter",
    description: "You automate everything — shell, Python, a script for every task.",
    score: (f) => ramp(f.domainShare.script, ARCHETYPE_CONFIG.domainShare.lo, ARCHETYPE_CONFIG.domainShare.hi),
    signals: (f) => [`${pct(f.domainShare.script)} of file touches were scripts`],
  },
  {
    key: "frontend-artisan",
    title: "The Frontend Artisan",
    description: "Components, styles, pixels — the visible layer is your canvas.",
    score: (f) => ramp(f.domainShare.frontend, ARCHETYPE_CONFIG.domainShare.lo, ARCHETYPE_CONFIG.domainShare.hi + 0.1),
    signals: (f) => [`${pct(f.domainShare.frontend)} of file touches were frontend`],
  },
  {
    key: "backend-brain",
    title: "The Backend Brain",
    description: "APIs, services, data — you build the engine under the hood.",
    score: (f) => ramp(f.domainShare.backend, ARCHETYPE_CONFIG.domainShare.lo, ARCHETYPE_CONFIG.domainShare.hi + 0.1),
    signals: (f) => [`${pct(f.domainShare.backend)} of file touches were backend`],
  },
  {
    key: "full-stack",
    title: "The Full-Stack",
    description: "Front to back, you own the whole stack.",
    score: (f) =>
      allOf(
        ramp(f.domainShare.frontend, ARCHETYPE_CONFIG.fullStackShare.lo, ARCHETYPE_CONFIG.fullStackShare.hi),
        ramp(f.domainShare.backend, ARCHETYPE_CONFIG.fullStackShare.lo, ARCHETYPE_CONFIG.fullStackShare.hi),
      ),
    signals: (f) => [
      `${pct(f.domainShare.frontend)} frontend / ${pct(f.domainShare.backend)} backend`,
    ],
  },
  {
    key: "polyglot",
    title: "The Polyglot",
    description: "Many languages, one toolbox. You switch syntax without blinking.",
    score: (f) => ramp(f.languageCount, ARCHETYPE_CONFIG.languageCount.lo, ARCHETYPE_CONFIG.languageCount.hi),
    signals: (f) => [`you touched ${f.languageCount} languages`],
  },
  {
    key: "specialist",
    title: "The Specialist",
    description: "One language, mastered deeply. You go all-in.",
    score: (f) =>
      allOf(
        ramp(f.topLanguageShare, ARCHETYPE_CONFIG.topLanguageShare.lo, ARCHETYPE_CONFIG.topLanguageShare.hi),
        invRamp(f.languageCount, ARCHETYPE_CONFIG.specialistLanguages.lo, ARCHETYPE_CONFIG.specialistLanguages.hi),
      ),
    signals: (f) => [
      `${pct(f.topLanguageShare)} of files in one language`,
      `only ${f.languageCount} language${f.languageCount === 1 ? "" : "s"} total`,
    ],
  },
  {
    key: "founder",
    title: "The Founder",
    description: "New projects, new files, new bets. You birth ideas into repos.",
    score: (f) =>
      allOf(
        ramp(f.newFiles, ARCHETYPE_CONFIG.founderNewFiles.lo, ARCHETYPE_CONFIG.founderNewFiles.hi),
        ramp(f.projectCount, ARCHETYPE_CONFIG.founderProjects.lo, ARCHETYPE_CONFIG.founderProjects.hi),
      ),
    signals: (f) => [
      `${f.newFiles} files created from scratch`,
      `across ${f.projectCount} projects`,
    ],
  },
  {
    key: "maintainer",
    title: "The Maintainer",
    description: "You keep the lights on — steady edits to existing code, week after week.",
    score: (f) =>
      allOf(
        ramp(f.editRatio, ARCHETYPE_CONFIG.editRatio.lo, ARCHETYPE_CONFIG.editRatio.hi),
        ramp(f.distinctWeeks, ARCHETYPE_CONFIG.maintainerWeeks.lo, ARCHETYPE_CONFIG.maintainerWeeks.hi),
        ramp(f.edits, ARCHETYPE_CONFIG.maintainerEdits.lo, ARCHETYPE_CONFIG.maintainerEdits.hi),
      ),
    signals: (f) => [
      `${pct(f.editRatio)} edits to existing files`,
      `active across ${f.distinctWeeks} weeks`,
    ],
  },
  {
    key: "loyalist",
    title: "The Loyalist",
    description: "One project, all your heart. Depth over breadth.",
    score: (f) => ramp(f.projectShareTop, ARCHETYPE_CONFIG.projectShareTop.lo, ARCHETYPE_CONFIG.projectShareTop.hi),
    signals: (f) => [`${pct(f.projectShareTop)} of sessions in one project`],
  },
  {
    key: "explorer",
    title: "The Explorer",
    description: "You roam across many repos, never staying in one place long.",
    score: (f) => ramp(f.projectCount, ARCHETYPE_CONFIG.projectCount.lo, ARCHETYPE_CONFIG.projectCount.hi),
    signals: (f) => [`you worked across ${f.projectCount} projects`],
  },
  {
    key: "binge-coder",
    title: "The Binge Coder",
    description: "When inspiration hits, one day carries the whole year.",
    score: (f) => ramp(f.dayShareTop, ARCHETYPE_CONFIG.dayShareTop.lo, ARCHETYPE_CONFIG.dayShareTop.hi),
    signals: (f) => [`${pct(f.dayShareTop)} of all activity on your busiest day`],
  },
  {
    key: "comeback-kid",
    title: "The Comeback Kid",
    description: "You disappear, then return with a vengeance.",
    score: (f) => ramp(f.maxGapDays, ARCHETYPE_CONFIG.maxGapDays.lo, ARCHETYPE_CONFIG.maxGapDays.hi),
    signals: (f) => [`longest quiet gap: ${Math.round(f.maxGapDays)} days, then a burst`],
  },
  {
    key: "marathoner",
    title: "The Marathoner",
    description: "Once you start, you go the distance. Long, deep sessions.",
    score: (f) => ramp(f.avgSessionMinutes, ARCHETYPE_CONFIG.avgSessionMinutes.lo, ARCHETYPE_CONFIG.avgSessionMinutes.hi),
    signals: (f) => [`avg session: ${Math.round(f.avgSessionMinutes)} minutes`],
  },
  {
    key: "sprinter",
    title: "The Sprinter",
    description: "Many short, sharp bursts — in and out, done.",
    score: (f) =>
      allOf(
        ramp(f.sessions, ARCHETYPE_CONFIG.sprinter.sessions.lo, ARCHETYPE_CONFIG.sprinter.sessions.hi),
        ramp(f.shortSessionShare, ARCHETYPE_CONFIG.sprinter.shortShare.lo, ARCHETYPE_CONFIG.sprinter.shortShare.hi),
        ramp(f.edits / Math.max(1, f.sessions), ARCHETYPE_CONFIG.sprinter.editsPerSession.lo, ARCHETYPE_CONFIG.sprinter.editsPerSession.hi),
      ),
    signals: (f) => [`${pct(f.shortSessionShare)} of sessions were quick bursts`],
  },
  {
    key: "tinkerer",
    title: "The Tinkerer",
    description: "Lots of tiny sessions, endless little pokes and experiments.",
    score: (f) =>
      allOf(
        ramp(f.sessions, ARCHETYPE_CONFIG.tinkerer.sessions.lo, ARCHETYPE_CONFIG.tinkerer.sessions.hi),
        ramp(f.shortSessionShare, ARCHETYPE_CONFIG.tinkerer.shortShare.lo, ARCHETYPE_CONFIG.tinkerer.shortShare.hi),
        invRamp(f.edits / Math.max(1, f.sessions), ARCHETYPE_CONFIG.tinkerer.editsPerSession.lo, ARCHETYPE_CONFIG.tinkerer.editsPerSession.hi),
      ),
    signals: (f) => [
      `${f.sessions} sessions, ${pct(f.shortSessionShare)} very short`,
      `few edits per session`,
    ],
  },
  {
    key: "autopilot",
    title: "The Autopilot",
    description: "Sparse prompts, heavy action — you point and the agent executes.",
    score: (f) =>
      allOf(
        invRamp(f.promptsPerSession, ARCHETYPE_CONFIG.autopilot.promptsPerSession.lo, ARCHETYPE_CONFIG.autopilot.promptsPerSession.hi),
        ramp(f.toolCallsPerPrompt, ARCHETYPE_CONFIG.autopilot.toolCallsPerPrompt.lo, ARCHETYPE_CONFIG.autopilot.toolCallsPerPrompt.hi),
      ),
    signals: (f) => [
      `${f.promptsPerSession.toFixed(1)} prompts per session`,
      `${f.toolCallsPerPrompt.toFixed(1)} tool calls per prompt`,
    ],
  },
  {
    key: "conversationalist",
    title: "The Conversationalist",
    description: "You talk it through. Many prompts, a real dialogue with the agent.",
    score: (f) => ramp(f.promptsPerSession, ARCHETYPE_CONFIG.promptsPerSessionHigh.lo, ARCHETYPE_CONFIG.promptsPerSessionHigh.hi),
    signals: (f) => [`${f.promptsPerSession.toFixed(1)} prompts per session`],
  },
  {
    key: "novelist",
    title: "The Novelist",
    description: "Your prompts are essays — context, nuance, and detail.",
    score: (f) => ramp(f.avgPromptChars, ARCHETYPE_CONFIG.promptCharsLong.lo, ARCHETYPE_CONFIG.promptCharsLong.hi),
    signals: (f) => [`avg prompt length: ${Math.round(f.avgPromptChars)} characters`],
  },
  {
    key: "one-liner",
    title: "The One-Liner",
    description: "Terse and to the point — you say it in as few words as possible.",
    score: (f) =>
      allOf(
        invRamp(f.avgPromptChars, ARCHETYPE_CONFIG.promptCharsShort.lo, ARCHETYPE_CONFIG.promptCharsShort.hi),
        ramp(f.prompts, ARCHETYPE_CONFIG.oneLinerPrompts.lo, ARCHETYPE_CONFIG.oneLinerPrompts.hi),
      ),
    signals: (f) => [`avg prompt length: ${Math.round(f.avgPromptChars)} characters`],
  },
  {
    key: "shipper",
    title: "The Shipper",
    description: "New files, new features, new momentum — deep in a couple of projects.",
    score: (f) =>
      allOf(
        ramp(f.writes, ARCHETYPE_CONFIG.shipperWrites.lo, ARCHETYPE_CONFIG.shipperWrites.hi),
        ramp(f.newFiles, ARCHETYPE_CONFIG.shipperNewFiles.lo, ARCHETYPE_CONFIG.shipperNewFiles.hi),
        invRamp(f.projectCount, ARCHETYPE_CONFIG.shipperProjects.lo, ARCHETYPE_CONFIG.shipperProjects.hi),
      ),
    signals: (f) => [
      `${f.writes} files written`,
      `${f.newFiles} brand-new files`,
    ],
  },
];

/** Balanced fallback (evaluated separately, never competes numerically). */
export const BALANCED_DEF: ArchetypeDef = {
  key: "balanced",
  title: "The Balanced Builder",
  description: "Steady, versatile, and consistent — a healthy rhythm across writing, editing, and exploring.",
  score: () => 0,
  signals: () => ["no single signal dominates your year", "consistent, all-round activity"],
};

/** Full catalogue including Balanced (used for title lookup). */
export const ARCHETYPE_CATALOGUE: ArchetypeDef[] = [...ARCHETYPES, BALANCED_DEF];

// ---------------------------------------------------------------------------
// Winner selection
// ---------------------------------------------------------------------------

export type ArchetypeOutcome = {
  key: ArchetypeKey;
  title: string;
  description: string;
  score: number;
  runnerUp: ArchetypeKey | null;
  signals: string[];
  /** All archetype scores, sorted desc (kept in JSON for ranking/“also”). */
  ranked: { key: ArchetypeKey; score: number }[];
};

/**
 * Turn a sorted list of raw scores into strictly-descending integer display
 * scores. The leader keeps 100 only if its raw signal genuinely overshot the
 * cap (>=99.5); everyone else is at most 99 and strictly below the one above,
 * so ties (especially at 100) can never occur.
 */
function assignDisplayScores(sortedRaw: number[]): number[] {
  const out: number[] = [];
  let prev = Number.POSITIVE_INFINITY;
  for (let i = 0; i < sortedRaw.length; i++) {
    const raw = Math.max(0, Math.min(100, sortedRaw[i]));
    let disp = Math.round(raw);
    if (i === 0) {
      // Winner: 100 only on a genuine overshoot, else <= 99.
      disp = raw >= 99.5 ? 100 : Math.min(99, disp);
    } else {
      disp = Math.min(99, disp);
    }
    // Enforce strict descent relative to the previous displayed score.
    if (disp >= prev) disp = prev - 1;
    disp = Math.max(0, disp);
    out.push(disp);
    prev = disp;
  }
  return out;
}

/**
 * Score every archetype and pick the winner. Missing/low data yields Balanced.
 * Ties are broken by secondary-signal strength, then catalogue order.
 * Never throws.
 */
export function scoreArchetype(features: Features): ArchetypeOutcome {
  const f = features;

  // Below the activity gate → Balanced, no competition.
  if (!(f.sessions >= ARCHETYPE_CONFIG.minSessions)) {
    return {
      key: "balanced",
      title: BALANCED_DEF.title,
      description: BALANCED_DEF.description,
      score: 0,
      runnerUp: null,
      signals: BALANCED_DEF.signals(f),
      ranked: [{ key: "balanced", score: 0 }],
    };
  }

  const scored = ARCHETYPES.map((a, order) => {
    let score = 0;
    strengthAccumulator = 0;
    try {
      score = Math.max(0, Math.min(100, a.score(f)));
    } catch {
      score = 0;
    }
    // Uncapped secondary-signal strength recorded during scoring.
    const strength = strengthAccumulator;
    return { def: a, key: a.key, score, strength, order };
  });

  // Sort: display score desc, then secondary strength desc, then catalogue order.
  const ranked = [...scored].sort(
    (a, b) => b.score - a.score || b.strength - a.strength || a.order - b.order,
  );
  const best = ranked[0];
  const bestOther = ranked.find((r) => r.score > 0) ?? null;
  const maxNonBalanced = Math.max(0, ...scored.map((s) => s.score));
  const balancedScore = Math.max(0, Math.min(100, 100 - maxNonBalanced));

  // Strictly-descending integer display scores over the full ranked order.
  const displayByKey = new Map<ArchetypeKey, number>();
  const displays = assignDisplayScores(ranked.map((r) => r.score));
  ranked.forEach((r, i) => displayByKey.set(r.key, displays[i]));

  let winnerKey: ArchetypeKey;
  let winnerScore: number;
  let def: ArchetypeDef;
  let runnerUp: ArchetypeKey | null;

  if (best && best.score > ARCHETYPE_CONFIG.balancedMaxScore) {
    winnerKey = best.key;
    winnerScore = displayByKey.get(best.key) ?? 0;
    def = best.def;
    const second = ranked[1];
    runnerUp = second && second.score > 0 ? second.key : null;
  } else {
    winnerKey = "balanced";
    // Balanced sits at the floor when nothing meaningful wins.
    winnerScore = Math.max(0, Math.min(99, Math.round(balancedScore)));
    def = BALANCED_DEF;
    runnerUp = bestOther ? bestOther.key : null;
  }

  // Full ranking (desc) kept in JSON; Balanced folded in when it wins.
  const rankList = ranked
    .map((s) => ({ key: s.key, score: displayByKey.get(s.key) ?? 0 }))
    .filter((s) => s.score > 0);
  if (winnerKey === "balanced") {
    rankList.unshift({ key: "balanced", score: winnerScore });
  }

  return {
    key: winnerKey,
    title: def.title,
    description: def.description,
    score: winnerScore,
    runnerUp,
    signals: def.signals(f).slice(0, ARCHETYPE_CONFIG.maxSignals),
    ranked: rankList,
  };
}

/** Title lookup for any key (used by UI). */
export function archetypeTitle(key: ArchetypeKey): string {
  const def = ARCHETYPE_CATALOGUE.find((a) => a.key === key);
  return def?.title ?? "The Coder";
}
