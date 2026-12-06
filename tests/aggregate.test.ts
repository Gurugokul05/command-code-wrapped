import assert from "node:assert/strict";
import { test } from "node:test";

import { aggregate, resolveDataDir, baseNameCross } from "../lib/aggregate";
import { normalizeWrapped } from "../lib/data";
import { anonymizeWrapped } from "../lib/anonymize";
import { deriveSlides, hasAnyData } from "../lib/slides";
import {
  cleanup,
  editTool,
  makeTempDir,
  sessionRecord,
  toolResult,
  usageMessage,
  userMessage,
  writeTool,
  writeTranscript,
} from "./fixtures";

const YEAR = 2026;

test("cross-platform basename handles both separators", () => {
  assert.equal(baseNameCross("E:\\AGG\\my-project"), "my-project");
  assert.equal(baseNameCross("/home/me/my-project"), "my-project");
  assert.equal(baseNameCross("E:\\AGG\\my-project\\"), "my-project");
});

test("resolveDataDir expands ~ and honors COMMAND_CODE_DIR", () => {
  const prev = process.env.COMMAND_CODE_DIR;
  try {
    process.env.COMMAND_CODE_DIR = "C:\\custom\\data";
    assert.equal(resolveDataDir(), resolveDataDir("C:\\custom\\data"));
    delete process.env.COMMAND_CODE_DIR;
    const expanded = resolveDataDir("~/somewhere");
    assert.ok(!expanded.includes("~"));
    assert.ok(expanded.endsWith("somewhere"));
  } finally {
    if (prev === undefined) delete process.env.COMMAND_CODE_DIR;
    else process.env.COMMAND_CODE_DIR = prev;
  }
});

test("aggregates a normal Windows-path fixture", async () => {
  const root = await makeTempDir("normal");
  try {
    await writeTranscript(root, "e-agg-demo", "a.jsonl", [
      sessionRecord("E:\\AGG\\demo", "2026-03-02T23:10:00.000Z"),
      userMessage("2026-03-02T23:10:05.000Z", "do the thing"),
      writeTool("2026-03-02T23:11:00.000Z", "E:\\AGG\\demo\\src\\app.ts", "a\nb\nc"),
      editTool("2026-03-02T23:12:00.000Z", "E:\\AGG\\demo\\src\\app.ts", "old", "new1\nnew2"),
      toolResult("2026-03-02T23:13:00.000Z"),
    ]);

    const result = await aggregate({ dir: root, year: YEAR });
    assert.equal(result.dirExists, true);
    assert.equal(result.hasSessions, true);
    assert.equal(result.wrapped.totals.sessions, 1);
    assert.equal(result.wrapped.totals.prompts, 1);
    // Project name derived from the Windows cwd basename.
    assert.equal(result.wrapped.topProjects?.[0].name, "demo");
    assert.equal(result.wrapped.topLanguages?.[0].name, "TypeScript");
    assert.ok((result.wrapped.totals.toolCalls ?? 0) >= 2);
  } finally {
    await cleanup(root);
  }
});

test("missing fields degrade to null and never throw", async () => {
  const root = await makeTempDir("missing");
  try {
    // A transcript with bare/minimal records — no cwd, no content, no tools.
    await writeTranscript(root, "e-agg-weird", "b.jsonl", [
      { timestamp: "2026-05-01T10:00:00.000Z" },
      { type: "message", timestamp: "2026-05-01T10:01:00.000Z" },
      { type: "message", timestamp: "2026-05-01T10:02:00.000Z", message: {} },
      { nope: true },
    ]);

    const result = await aggregate({ dir: root, year: YEAR });
    // It still produced a Wrapped object without throwing.
    assert.equal(result.dirExists, true);
    assert.equal(typeof result.wrapped.meta.generatedAt, "string");
    // No diffs → lines is null.
    assert.equal(result.wrapped.lines, null);
  } finally {
    await cleanup(root);
  }
});

test("malformed JSON lines are skipped, valid ones still count", async () => {
  const root = await makeTempDir("malformed");
  try {
    const file = await writeTranscript(root, "e-agg-mix", "c.jsonl", [
      sessionRecord("E:\\AGG\\mix", "2026-06-01T09:00:00.000Z"),
      userMessage("2026-06-01T09:01:00.000Z", "hello"),
    ]);
    // Append a broken line.
    const fs = await import("node:fs/promises");
    await fs.appendFile(file, "{ this is not json\n", "utf8");

    const result = await aggregate({ dir: root, year: YEAR });
    assert.equal(result.wrapped.totals.prompts, 1);
  } finally {
    await cleanup(root);
  }
});

test("empty directory yields no sessions and empty counts", async () => {
  const root = await makeTempDir("empty");
  try {
    const result = await aggregate({ dir: root, year: YEAR });
    assert.equal(result.dirExists, true);
    assert.equal(result.hasSessions, false);
    assert.equal(result.wrapped.totals.sessions, null);
    assert.equal(result.wrapped.archetype, null);
  } finally {
    await cleanup(root);
  }
});

test("missing directory is reported, not fatal", async () => {
  const result = await aggregate({
    dir: "/definitely/does/not/exist/cc-wrapped",
    year: YEAR,
  });
  assert.equal(result.dirExists, false);
  assert.equal(result.hasSessions, false);
  assert.equal(result.wrapped.totals.sessions, null);
});

test("multi-year logs only count the chosen year", async () => {
  const root = await makeTempDir("multiyear");
  try {
    await writeTranscript(root, "e-agg-multi", "2025.jsonl", [
      sessionRecord("E:\\AGG\\multi", "2025-06-15T12:00:00.000Z"),
      userMessage("2025-06-15T12:01:00.000Z", "old year"),
      writeTool("2025-06-15T12:02:00.000Z", "E:\\AGG\\multi\\a.py", "x\ny"),
    ]);
    await writeTranscript(root, "e-agg-multi", "2026.jsonl", [
      sessionRecord("E:\\AGG\\multi", "2026-06-15T10:00:00.000Z"),
      userMessage("2026-06-15T10:01:00.000Z", "new year one"),
      userMessage("2026-06-15T10:02:00.000Z", "new year two"),
      writeTool("2026-06-15T10:03:00.000Z", "E:\\AGG\\multi\\b.rs", "fn main() {}"),
    ]);

    const r2026 = await aggregate({ dir: root, year: 2026 });
    const r2025 = await aggregate({ dir: root, year: 2025 });

    assert.equal(r2026.wrapped.totals.sessions, 1);
    assert.equal(r2026.wrapped.totals.prompts, 2);
    assert.equal(r2026.wrapped.topLanguages?.[0].name, "Rust");

    assert.equal(r2025.wrapped.totals.sessions, 1);
    assert.equal(r2025.wrapped.totals.prompts, 1);
    assert.equal(r2025.wrapped.topLanguages?.[0].name, "Python");

    // A year with no data.
    const r2024 = await aggregate({ dir: root, year: 2024 });
    assert.equal(r2024.hasSessions, false);
  } finally {
    await cleanup(root);
  }
});

test("anonymize replaces project names consistently", () => {
  const data = normalizeWrapped({
    meta: { year: 2026 },
    totals: { sessions: 5 },
    topProjects: [
      { name: "secret-alpha", count: 3 },
      { name: "secret-beta", count: 2 },
    ],
  });
  const anon = anonymizeWrapped(data);
  assert.equal(anon.topProjects?.[0].name, "Project #1");
  assert.equal(anon.topProjects?.[1].name, "Project #2");
  // Original untouched.
  assert.equal(data.topProjects?.[0].name, "secret-alpha");
});

test("normalization turns garbage into nulls without throwing", () => {
  const wrapped = normalizeWrapped({ totals: { sessions: "nope" }, taste: "x" });
  assert.equal(wrapped.totals.sessions, null);
  assert.equal(wrapped.taste, null);
  assert.equal(hasAnyData(wrapped), false);
});

test("slide derivation always ends with summary then promo", () => {
  const empty = normalizeWrapped(null);
  const ids = deriveSlides(empty).map((s) => s.id);
  assert.deepEqual(ids, ["intro", "summary", "promo"]);

  const withData = normalizeWrapped({
    meta: { year: 2026 },
    totals: { sessions: 3, prompts: 9, activeHours: 2 },
    topProjects: [{ name: "p", count: 3 }],
  });
  const dataIds = deriveSlides(withData).map((s) => s.id);
  assert.equal(dataIds.at(-1), "promo");
  assert.equal(dataIds.at(-2), "summary");
});

test("active hours caps each gap at 30 minutes", async () => {
  const root = await makeTempDir("hours");
  try {
    await writeTranscript(root, "e-agg-hours", "h.jsonl", [
      sessionRecord("E:\\AGG\\hours", "2026-07-01T09:00:00.000Z"),
      userMessage("2026-07-01T09:00:00.000Z", "a"),
      // 5-hour gap should contribute at most 0.5h.
      userMessage("2026-07-01T14:00:00.000Z", "b"),
    ]);
    const result = await aggregate({ dir: root, year: YEAR });
    assert.equal(result.wrapped.totals.activeHours, 0.5);
  } finally {
    await cleanup(root);
  }
});

// ---------------------------------------------------------------------------
// Model + token insights
// ---------------------------------------------------------------------------

test("token + model insights from real-shaped usage records", async () => {
  const root = await makeTempDir("tokens");
  try {
    await writeTranscript(root, "e-agg-tokens", "a.jsonl", [
      sessionRecord("E:\\AGG\\tokens", "2026-04-01T09:00:00.000Z"),
      userMessage("2026-04-01T09:01:00.000Z", "build it"),
      usageMessage("m1", "2026-04-01T09:02:00.000Z", "acme/model-pro", {
        inputTokens: 1000,
        outputTokens: 200,
        cacheReadTokens: 800,
      }),
      usageMessage("m2", "2026-04-01T09:03:00.000Z", "acme/model-pro", {
        inputTokens: 500,
        outputTokens: 50,
      }),
      usageMessage("m3", "2026-04-01T09:04:00.000Z", "acme/model-flash", {
        inputTokens: 300,
        outputTokens: 30,
      }),
      userMessage("2026-04-01T09:05:00.000Z", "again"),
    ]);

    const result = await aggregate({ dir: root, year: YEAR });
    const w = result.wrapped;

    // Tokens: input = 1800, output = 280, cache = 800.
    assert.ok(w.tokens);
    assert.equal(w.tokens?.input, 1800);
    assert.equal(w.tokens?.output, 280);
    assert.equal(w.tokens?.cache, 800);
    // grandTotal must not re-add cache (subset of input).
    assert.equal(w.tokens?.total, 2080);

    // Models: pro=2 msgs, flash=1 msg; 3 total → 66.7% / 33.3%.
    assert.equal(w.topModel, "model-pro");
    assert.equal(w.modelUsage?.length, 2);
    assert.equal(w.modelUsage?.[0].name, "model-pro");
    assert.equal(w.modelUsage?.[0].messages, 2);
    assert.equal(w.modelUsage?.[0].sharePct, 66.7);
    assert.equal(w.modelUsage?.[1].name, "model-flash");

    // Averages.
    assert.equal(w.avgTokensPerSession, 2080);
    assert.equal(w.avgTokensPerPrompt, 1040); // 2080 / 2 prompts

    // Biggest session present with split + top model.
    assert.ok(w.biggestSession);
    assert.equal(w.biggestSession?.tokens, 2080);
    assert.equal(w.biggestSession?.input, 1800);
    assert.equal(w.biggestSession?.output, 280);
    assert.equal(w.biggestSession?.prompts, 2);
    assert.equal(w.biggestSession?.topModel, "model-pro");
  } finally {
    await cleanup(root);
  }
});

test("usage is deduped by message id (no double counting)", async () => {
  const root = await makeTempDir("dedupe");
  try {
    await writeTranscript(root, "e-agg-dedupe", "d.jsonl", [
      sessionRecord("E:\\AGG\\dedupe", "2026-04-02T09:00:00.000Z"),
      userMessage("2026-04-02T09:01:00.000Z", "go"),
      usageMessage("dup", "2026-04-02T09:02:00.000Z", "m/x", {
        inputTokens: 100,
        outputTokens: 10,
      }),
      // Same id repeated (streamed/retried) — must count once.
      usageMessage("dup", "2026-04-02T09:02:00.000Z", "m/x", {
        inputTokens: 100,
        outputTokens: 10,
      }),
    ]);
    const result = await aggregate({ dir: root, year: YEAR });
    assert.equal(result.wrapped.tokens?.input, 100);
    assert.equal(result.wrapped.tokens?.output, 10);
    assert.equal(result.wrapped.tokens?.total, 110);
    assert.equal(result.wrapped.modelUsage?.[0].messages, 1);
  } finally {
    await cleanup(root);
  }
});

test("model name variants are normalized and merged", async () => {
  const root = await makeTempDir("modelnorm");
  try {
    await writeTranscript(root, "e-agg-norm", "n.jsonl", [
      sessionRecord("E:\\AGG\\norm", "2026-04-03T09:00:00.000Z"),
      usageMessage("a1", "2026-04-03T09:01:00.000Z", "acme/atlas-pro", {
        inputTokens: 1,
        outputTokens: 1,
      }),
      usageMessage("a2", "2026-04-03T09:02:00.000Z", "acme/atlas-pro:free", {
        inputTokens: 1,
        outputTokens: 1,
      }),
    ]);
    const result = await aggregate({ dir: root, year: YEAR });
    assert.equal(result.wrapped.modelUsage?.length, 1);
    assert.equal(result.wrapped.modelUsage?.[0].name, "atlas-pro");
    assert.equal(result.wrapped.modelUsage?.[0].messages, 2);
  } finally {
    await cleanup(root);
  }
});

test("no model/token data yields null insights and skips those slides", async () => {
  const root = await makeTempDir("nomodel");
  try {
    // Plain messages with no `model` or `usage`.
    await writeTranscript(root, "e-agg-plain", "p.jsonl", [
      sessionRecord("E:\\AGG\\plain", "2026-04-04T09:00:00.000Z"),
      userMessage("2026-04-04T09:01:00.000Z", "no usage here"),
      writeTool("2026-04-04T09:02:00.000Z", "E:\\AGG\\plain\\a.ts", "x"),
    ]);
    const result = await aggregate({ dir: root, year: YEAR });
    const w = result.wrapped;
    assert.equal(w.modelUsage, null);
    assert.equal(w.topModel, null);
    assert.equal(w.tokens, null);
    assert.equal(w.biggestSession, null);
    assert.equal(w.avgTokensPerSession, null);

    const ids = deriveSlides(w).map((s) => s.id);
    assert.ok(!ids.includes("model"));
    assert.ok(!ids.includes("boss"));
  } finally {
    await cleanup(root);
  }
});

test("anonymize also relabels the biggest session project", () => {
  const data = normalizeWrapped({
    meta: { year: 2026 },
    totals: { sessions: 2 },
    topProjects: [{ name: "secret-alpha", count: 1 }],
    tokens: { input: 10, output: 5, cache: null, total: 15 },
    biggestSession: {
      id: "s",
      date: "2026-04-01",
      project: "secret-unknown",
      tokens: 15,
      input: 10,
      output: 5,
      prompts: 1,
      durationMinutes: 3,
      topModel: "m",
    },
  });
  const anon = anonymizeWrapped(data);
  assert.equal(anon.topProjects?.[0].name, "Project #1");
  // The biggest-session project wasn't in topProjects, so it gets a fresh label.
  assert.ok(anon.biggestSession?.project.startsWith("Project #"));
  assert.notEqual(anon.biggestSession?.project, "secret-unknown");
});

test("formatTokens renders compact values", async () => {
  const { formatTokens } = await import("../lib/format");
  assert.equal(formatTokens(1_200_000), "1.2M");
  assert.equal(formatTokens(340_000), "340K");
  assert.equal(formatTokens(987), "987");
  assert.equal(formatTokens(null), "—");
});
