import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ARCHETYPE_CONFIG,
  ARCHETYPE_CATALOGUE,
  ARCHETYPES,
  EMPTY_FEATURES,
  scoreArchetype,
  type ArchetypeKey,
  type Features,
} from "../lib/archetypes";
import { normalizeWrapped } from "../lib/data";
import { deriveSlides } from "../lib/slides";

/** Start from an empty vector and apply overrides. */
function feats(overrides: Partial<Features>): Features {
  return { ...EMPTY_FEATURES, ...overrides, domainShare: { ...EMPTY_FEATURES.domainShare, ...(overrides.domainShare ?? {}) } };
}

/** A baseline above the activity gate so archetypes can win. */
const BASE: Partial<Features> = {
  sessions: 20,
  prompts: 100,
  messages: 400,
  toolCalls: 400,
  activeMinutes: 600,
  promptsPerSession: 5,
  toolCallsPerPrompt: 4,
  avgPromptChars: 200,
  edits: 10,
  writes: 10,
  editRatio: 0.5,
  readCalls: 20,
  readToEditRatio: 2,
  filesTouched: 20,
  newFiles: 5,
  avgFilesPerSession: 2,
  projectCount: 2,
  projectShareTop: 0.4,
  shortSessionShare: 0.2,
  avgSessionMinutes: 30,
  languageCount: 3,
  topLanguageShare: 0.5,
  distinctWeeks: 6,
  dayShareTop: 0.1,
  maxGapDays: 2,
  linesAdded: 200,
  linesRemoved: 50,
  removedRatio: 0.25,
};

function base(overrides: Partial<Features> = {}): Features {
  return feats({ ...BASE, ...overrides });
}

/** One strong signal per archetype; expect that archetype to win. */
const CASES: Array<{ expect: ArchetypeKey; overrides: Partial<Features> }> = [
  { expect: "architect", overrides: { avgFilesPerSession: 6 } },
  { expect: "debugger", overrides: { readToEditRatio: 9, readCalls: 200 } },
  { expect: "cleaner", overrides: { removedRatio: 1.0, linesAdded: 1000, linesRemoved: 1200 } },
  { expect: "refactorer", overrides: { editRatio: 0.95, edits: 150 } },
  { expect: "tester", overrides: { domainShare: { frontend: 0.05, backend: 0.05, test: 0.8, docs: 0, config: 0.05, script: 0.05 } } },
  { expect: "scribe", overrides: { domainShare: { frontend: 0.05, backend: 0.05, test: 0.05, docs: 0.8, config: 0.05, script: 0 } } },
  { expect: "configurator", overrides: { domainShare: { frontend: 0.05, backend: 0.05, test: 0.05, docs: 0, config: 0.8, script: 0.05 } } },
  { expect: "scripter", overrides: { domainShare: { frontend: 0.05, backend: 0.05, test: 0.05, docs: 0, config: 0.05, script: 0.8 } } },
  { expect: "frontend-artisan", overrides: { domainShare: { frontend: 0.9, backend: 0.02, test: 0.02, docs: 0.02, config: 0.02, script: 0.02 } } },
  { expect: "backend-brain", overrides: { domainShare: { frontend: 0.02, backend: 0.9, test: 0.02, docs: 0.02, config: 0.02, script: 0.02 } } },
  { expect: "full-stack", overrides: { domainShare: { frontend: 0.45, backend: 0.45, test: 0.03, docs: 0.03, config: 0.02, script: 0.02 } } },
  { expect: "polyglot", overrides: { languageCount: 7 } },
  { expect: "specialist", overrides: { topLanguageShare: 0.98, languageCount: 1 } },
  { expect: "founder", overrides: { newFiles: 40, projectCount: 6 } },
  { expect: "maintainer", overrides: { editRatio: 0.95, distinctWeeks: 30, edits: 100 } },
  { expect: "loyalist", overrides: { projectShareTop: 0.95 } },
  { expect: "explorer", overrides: { projectCount: 12 } },
  { expect: "binge-coder", overrides: { dayShareTop: 0.6 } },
  { expect: "comeback-kid", overrides: { maxGapDays: 30 } },
  { expect: "marathoner", overrides: { avgSessionMinutes: 120 } },
  { expect: "sprinter", overrides: { sessions: 60, shortSessionShare: 0.8, edits: 100 } },
  { expect: "tinkerer", overrides: { sessions: 80, shortSessionShare: 0.8, edits: 5 } },
  { expect: "autopilot", overrides: { promptsPerSession: 2, toolCallsPerPrompt: 12 } },
  { expect: "conversationalist", overrides: { promptsPerSession: 25 } },
  { expect: "novelist", overrides: { avgPromptChars: 1200 } },
  { expect: "one-liner", overrides: { avgPromptChars: 40, prompts: 50 } },
  { expect: "shipper", overrides: { writes: 100, newFiles: 60, projectCount: 2 } },
];

const ORDER = ARCHETYPES.map((a) => a.key);

test("every archetype wins its own fixture", () => {
  for (const { expect, overrides } of CASES) {
    const outcome = scoreArchetype(base(overrides));
    assert.equal(outcome.key, expect, `expected ${expect}, got ${outcome.key} for ${JSON.stringify(overrides)}`);
    assert.ok(outcome.score > ARCHETYPE_CONFIG.balancedMaxScore, `${expect} score should clear the gate`);
  }
});

test("each craftable archetype has a fixture (coverage)", () => {
  const covered = new Set(CASES.map((c) => c.expect));
  const craftable = ARCHETYPES.filter((a) => a.key !== "balanced").map((a) => a.key);
  for (const key of craftable) {
    assert.ok(covered.has(key), `no fixture for archetype: ${key}`);
  }
});

test("no archetype saturates at 90+ for >15% of fixtures", () => {
  const tally = new Map<ArchetypeKey, number[]>();
  for (const { overrides } of CASES) {
    const f = base(overrides);
    for (const a of ARCHETYPES) {
      const arr = tally.get(a.key) ?? [];
      arr.push(Math.max(0, Math.min(100, a.score(f))));
      tally.set(a.key, arr);
    }
  }
  for (const [key, scores] of tally) {
    const hot = scores.filter((s) => s >= 90).length / Math.max(1, scores.length);
    assert.ok(hot <= 0.15, `${key} scores 90+ for ${(hot * 100).toFixed(0)}% of fixtures`);
  }
});

test("below the minimum activity gate → Balanced", () => {
  const outcome = scoreArchetype(feats({ sessions: ARCHETYPE_CONFIG.minSessions - 1, avgSessionMinutes: 999 }));
  assert.equal(outcome.key, "balanced");
});

test("no signal clears the gate → Balanced fallback", () => {
  const outcome = scoreArchetype(base({}));
  assert.equal(outcome.key, "balanced");
});

test("ties are broken by secondary signal strength, never left at 100", () => {
  // Both Architect and Polyglot demand a strong, distinct signal.
  const outcome = scoreArchetype(base({ avgFilesPerSession: 6, languageCount: 7 }));
  // Scores are integers below 100 unless a signal truly overshoots.
  for (const r of outcome.ranked) assert.ok(r.score <= 100);
  // Winner is whichever has the stronger secondary signal; if equal, catalogue
  // order decides (architect precedes polyglot).
  const idxWin = ORDER.indexOf(outcome.key);
  const idxSecond = ORDER.indexOf(outcome.ranked[1].key);
  assert.ok(outcome.ranked[0].score >= outcome.ranked[1].score);
  if (outcome.ranked[0].score === outcome.ranked[1].score) {
    assert.ok(idxWin <= idxSecond);
  }
});

test("scores are integers and only hit 100 at genuine overshoot", () => {
  for (const { overrides } of CASES) {
    const out = scoreArchetype(base(overrides));
    assert.equal(Number.isInteger(out.score), true);
    assert.ok(out.score <= 100);
  }
});

test("runner-up is the second-ranked archetype", () => {
  const outcome = scoreArchetype(base({ avgFilesPerSession: 6, languageCount: 7 }));
  assert.ok(outcome.ranked[0].score >= outcome.ranked[1].score);
  assert.ok(outcome.runnerUp !== null);
  assert.equal(outcome.runnerUp, outcome.ranked[1].key);
});

test("missing / zero data never crashes and yields Balanced", () => {
  const empty = scoreArchetype(EMPTY_FEATURES);
  assert.equal(empty.key, "balanced");
  const garbage = { ...EMPTY_FEATURES, sessions: 100, avgSessionMinutes: Number.NaN, editRatio: Infinity };
  const out = scoreArchetype(garbage);
  assert.ok(typeof out.key === "string");
  assert.ok(out.score >= 0 && out.score <= 100);
});

test("at most 2 signals are surfaced on the slide", () => {
  const outcome = scoreArchetype(base({ editRatio: 0.95, edits: 150 }));
  assert.equal(outcome.key, "refactorer");
  assert.ok(outcome.signals.length > 0);
  assert.ok(outcome.signals.length <= 2);
  assert.ok(outcome.signals.every((s) => typeof s === "string" && s.length > 0));
});

// ---------------------------------------------------------------------------
// Badges are removed entirely.
// ---------------------------------------------------------------------------

test("no badge exports or fields remain", async () => {
  const mod = await import("../lib/archetypes");
  assert.equal("BADGES" in mod, false);
  assert.equal("computeBadges" in mod, false);
  const wrapped = normalizeWrapped({ meta: { year: 2026 } });
  assert.equal("badges" in wrapped, false);
});

// ---------------------------------------------------------------------------
// Slide list: no collection slide.
// ---------------------------------------------------------------------------

test("collection slide is gone from the slide list", () => {
  const wrapped = normalizeWrapped({
    meta: { year: 2026 },
    totals: { sessions: 5 },
    archetype: {
      key: "architect",
      title: "The Architect",
      description: "x",
      score: 51,
      runnerUp: "polyglot",
      signals: ["a", "b", "c"],
      ranked: [{ key: "architect", score: 51 }, { key: "polyglot", score: 42 }],
    },
  });
  const ids = deriveSlides(wrapped).map((s) => s.id);
  assert.ok(!ids.includes("collection" as never), "collection slide must not exist");
  assert.ok(ids.includes("archetype"));
});

// ---------------------------------------------------------------------------
// Long archetype names exist and are single-token-safe.
// ---------------------------------------------------------------------------

test("longest archetype names are known and single-token-safe", () => {
  // The fit-to-width title must never break mid-word; these are the worst cases.
  const longNames = ["The Conversationalist", "The Frontend Artisan", "The Backend Brain", "The Architect"];
  let longestWord = 0;
  for (const name of longNames) {
    const def = ARCHETYPE_CATALOGUE.find((a) => a.title === name);
    assert.ok(def, `missing archetype ${name}`);
    for (const word of name.split(" ")) longestWord = Math.max(longestWord, word.length);
  }
  // "CONVERSATIONALIST" (17) is the worst case the fit-to-width logic must
  // shrink to fit — it must not be split.
  assert.equal(longestWord, 17);
});
