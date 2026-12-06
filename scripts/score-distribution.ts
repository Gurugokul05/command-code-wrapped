#!/usr/bin/env node
/**
 * Score distribution across all archetype fixtures.
 *
 * Runs the crafted fixtures through the scoring engine, prints the ranked scores
 * per fixture, and reports SATURATION: for each archetype, how often it scores
 * 90+ across all fixtures. The spec requires any archetype scoring 90+ for more
 * than 15% of fixtures to be fixed. Exits non-zero if saturation is exceeded or
 * any fixture doesn't win as expected.
 *
 *   npm run archetype:scores
 */

import {
  ARCHETYPES,
  ARCHETYPE_CONFIG,
  EMPTY_FEATURES,
  scoreArchetype,
  type ArchetypeKey,
  type Features,
} from "../lib/archetypes";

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

export const CASES: Array<{ expect: ArchetypeKey; overrides: Partial<Features> }> = [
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

function feats(overrides: Partial<Features>): Features {
  return {
    ...EMPTY_FEATURES,
    ...BASE,
    ...overrides,
    domainShare: { ...EMPTY_FEATURES.domainShare, ...(overrides.domainShare ?? {}) },
  };
}

const order = ARCHETYPES.map((a) => a.key);

// Per-archetype tally of raw scores across all fixtures (for saturation).
const rawScores = new Map<ArchetypeKey, number[]>();

let misses = 0;
for (const { expect, overrides } of CASES) {
  const f = feats(overrides);
  const out = scoreArchetype(f);
  const ok = out.key === expect;
  if (!ok) misses += 1;

  const all = ARCHETYPES.map((a) => {
    let s = 0;
    try {
      s = Math.max(0, Math.min(100, a.score(f)));
    } catch {
      s = 0;
    }
    const tally = rawScores.get(a.key) ?? [];
    tally.push(s);
    rawScores.set(a.key, tally);
    return { key: a.key, score: Math.round(s * 10) / 10 };
  })
    .sort((a, b) => b.score - a.score || order.indexOf(a.key) - order.indexOf(b.key))
    .filter((s) => s.score > 0);

  const top = all.slice(0, 4);
  console.log(
    `${ok ? "ok  " : "FAIL"} ${expect.padEnd(16)} → ${out.key.padEnd(16)} ` +
      `(${out.score})   ${top.map((t) => `${t.key}:${t.score}`).join("  ")}`,
  );
}

// Saturation: % of fixtures where each archetype scores 90+.
const THRESHOLD = 0.15;
console.log("\nSaturation (share of fixtures scoring 90+):");
let saturated = 0;
for (const [key, scores] of rawScores) {
  const hot = scores.filter((s) => s >= 90).length / Math.max(1, scores.length);
  if (hot > THRESHOLD) saturated += 1;
  console.log(`  ${key.padEnd(18)} ${(hot * 100).toFixed(1).padStart(5)}%${hot > THRESHOLD ? "  OVER" : ""}`);
}

// Null-heavy row.
const empty = scoreArchetype(EMPTY_FEATURES);
console.log(`\nnull-heavy → ${empty.key} (${empty.score})`);
console.log(`${CASES.length - misses}/${CASES.length} fixtures win as expected.`);
if (saturated > 0) console.log(`${saturated} archetype(s) exceed the 90+/${THRESHOLD * 100}% saturation limit.`);

process.exit(misses === 0 && saturated === 0 ? 0 : 1);
