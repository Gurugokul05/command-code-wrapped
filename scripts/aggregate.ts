#!/usr/bin/env node
/**
 * Thin CLI wrapper around the aggregation library. Prefer
 * `npx command-code-wrapped` (the published CLI) — this script remains for
 * local development and `npm run aggregate`.
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { aggregate, resolveDataDir } from "../lib/aggregate";

type Config = { dir: string; year: number; out: string };

function parseArgs(argv: string[]): Config {
  const args = { dir: "", year: 0, out: "public/wrapped.json" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dir" || a === "-d") args.dir = argv[++i] ?? "";
    else if (a.startsWith("--dir=")) args.dir = a.slice("--dir=".length);
    else if (a === "--year" || a === "-y") args.year = Number(argv[++i]);
    else if (a.startsWith("--year=")) args.year = Number(a.slice("--year=".length));
    else if (a === "--out" || a === "-o") args.out = argv[++i] ?? args.out;
    else if (a.startsWith("--out=")) args.out = a.slice("--out=".length);
  }
  const year = Number.isFinite(args.year) && args.year > 0 ? args.year : 2026;
  return { dir: args.dir, year, out: args.out };
}

async function main(): Promise<void> {
  const cfg = parseArgs(process.argv.slice(2));
  const root = resolveDataDir(cfg.dir);
  console.log(`[aggregate] Scanning ${root} (year ${cfg.year})`);

  const result = await aggregate({
    dir: cfg.dir,
    year: cfg.year,
    onWarn: (m) => console.warn(`[aggregate] ${m}`),
  });
  const { wrapped, counts } = result;

  console.log(
    `[aggregate] ${counts.jsonl} JSONL, ${counts.json} JSON, ${counts.sqlite} SQLite — parsed ${counts.parsed}, failed ${counts.failed}`,
  );

  const abs = path.resolve(cfg.out);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, JSON.stringify(wrapped, null, 2), "utf8");
  console.log(`[aggregate] Wrote ${abs}`);
  console.log(
    `[aggregate] sessions=${wrapped.totals.sessions ?? 0} prompts=${wrapped.totals.prompts ?? 0} hours=${wrapped.totals.activeHours ?? 0}`,
  );
}

main().catch((err) => {
  console.error("[aggregate] Unexpected error:", err);
  process.exitCode = 0;
});
