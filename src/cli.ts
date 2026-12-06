#!/usr/bin/env node
/**
 * command-code-wrapped — generate a Spotify-Wrapped-style recap of your year
 * with the Command Code coding agent.
 *
 * Everything runs locally: it reads your local session logs, aggregates them,
 * and serves a static UI on localhost. No network calls, no telemetry.
 */

import { existsSync, readFileSync } from "node:fs";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { aggregate, resolveDataDir } from "../lib/aggregate";
import { anonymizeWrapped } from "../lib/anonymize";
import { openBrowser } from "./open";
import { serve } from "./server";
import type { Wrapped } from "../lib/types";

/** Directory of the running module. tsup emits CJS, so `__dirname` is set. */
function moduleDir(): string {
  return typeof __dirname !== "undefined" ? __dirname : process.cwd();
}

const DEFAULT_YEAR = 2026;
const DEFAULT_PORT = 4173;

type CliOptions = {
  dir?: string;
  year: number;
  out?: string;
  port: number;
  open: boolean;
  anonymize: boolean;
  help: boolean;
  version: boolean;
};

const HELP = `command-code-wrapped — your year with the Command Code coding agent

Usage:
  npx command-code-wrapped [options]

Options:
  --dir <path>      Command Code data directory (default: ~/.commandcode,
                    or the COMMAND_CODE_DIR env var)
  --year <yyyy>     Calendar year to summarize (default: ${DEFAULT_YEAR})
  --out <file>      Write wrapped.json and exit (no UI / no server)
  --port <n>        Port for the local preview server (default: ${DEFAULT_PORT})
  --no-open         Don't open a browser (print the URL instead)
  --anonymize       Replace project names with "Project #N"
  -h, --help        Show this help
  -v, --version     Print the version

Everything runs locally. No network calls, no telemetry.
`;

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    year: DEFAULT_YEAR,
    port: DEFAULT_PORT,
    open: true,
    anonymize: false,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const takeValue = () => argv[++i] ?? "";

    if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "-v" || a === "--version") opts.version = true;
    else if (a === "--no-open") opts.open = false;
    else if (a === "--anonymize") opts.anonymize = true;
    else if (a === "--dir" || a === "-d") opts.dir = takeValue();
    else if (a.startsWith("--dir=")) opts.dir = a.slice("--dir=".length);
    else if (a === "--year" || a === "-y") opts.year = Number(takeValue());
    else if (a.startsWith("--year=")) opts.year = Number(a.slice("--year=".length));
    else if (a === "--out" || a === "-o") opts.out = takeValue();
    else if (a.startsWith("--out=")) opts.out = a.slice("--out=".length);
    else if (a === "--port" || a === "-p") opts.port = Number(takeValue());
    else if (a.startsWith("--port=")) opts.port = Number(a.slice("--port=".length));
    else if (a.startsWith("-")) {
      throw new FriendlyError(`Unknown option: ${a}`, "Run with --help for usage.");
    }
  }

  if (!Number.isFinite(opts.year) || opts.year < 1970 || opts.year > 3000) {
    throw new FriendlyError(
      `Invalid --year: ${opts.year}`,
      "Pass a four-digit year like --year 2026.",
    );
  }
  if (!Number.isFinite(opts.port) || opts.port < 0 || opts.port > 65535) {
    throw new FriendlyError(
      `Invalid --port: ${opts.port}`,
      "Pass a port between 0 and 65535.",
    );
  }
  return opts;
}

/** A user-facing error with an optional hint, printed without a stack trace. */
class FriendlyError extends Error {
  hint?: string;
  constructor(message: string, hint?: string) {
    super(message);
    this.name = "FriendlyError";
    this.hint = hint;
  }
}

function anonymizeNames(wrapped: Wrapped): Wrapped {
  return anonymizeWrapped(wrapped);
}

function packageVersion(): string {
  try {
    const here = moduleDir();
    const candidates = [
      path.join(here, "..", "package.json"),
      path.join(here, "package.json"),
    ];
    for (const c of candidates) {
      if (existsSync(c)) {
        const pkg = JSON.parse(readFileSync(c, "utf8")) as { version?: string };
        if (pkg.version) return pkg.version;
      }
    }
  } catch {
    // ignore
  }
  return "0.0.0";
}

function summaryLine(wrapped: Wrapped): string {
  const s = wrapped.totals.sessions ?? 0;
  const p = wrapped.totals.prompts ?? 0;
  const h = wrapped.totals.activeHours ?? 0;
  const a = wrapped.archetype?.title ?? "The Coder";
  return `${s} sessions · ${p} prompts · ${h} active hours · ${a}`;
}

async function main(): Promise<void> {
  let opts: CliOptions;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    if (err instanceof FriendlyError) {
      console.error(`\n  ✖ ${err.message}`);
      if (err.hint) console.error(`    ${err.hint}`);
      console.error("");
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  if (opts.help) {
    process.stdout.write(HELP);
    return;
  }
  if (opts.version) {
    console.log(packageVersion());
    return;
  }

  const root = resolveDataDir(opts.dir);
  process.stdout.write(`\n  Command Code Wrapped ${opts.year}\n`);
  process.stdout.write(`  Reading ${root} …\n\n`);

  // 1. Aggregate.
  let result;
  try {
    result = await aggregate({
      dir: opts.dir,
      year: opts.year,
      onWarn: (m) => console.warn(`  ⚠ ${m}`),
    });
  } catch (err) {
    throw new FriendlyError(
      "Couldn't read your Command Code data.",
      `Check that ${root} is readable. (${(err as Error).message})`,
    );
  }

  if (!result.dirExists) {
    throw new FriendlyError(
      `Data directory not found: ${root}`,
      "Pass --dir <path> or set COMMAND_CODE_DIR to point at your .commandcode folder.",
    );
  }

  if (!result.hasSessions) {
    throw new FriendlyError(
      `No sessions found for ${opts.year} in ${root}.`,
      `Found ${result.counts.jsonl} transcript file(s) but none had activity in ${opts.year}. Try --year with another year.`,
    );
  }

  let wrapped = result.wrapped;
  if (opts.anonymize) wrapped = anonymizeNames(wrapped);

  // 2. --out mode: write the JSON and stop.
  if (opts.out) {
    const abs = path.resolve(opts.out);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, JSON.stringify(wrapped, null, 2), "utf8");
    console.log(`  ✓ Wrote ${abs}`);
    console.log(`    ${summaryLine(wrapped)}\n`);
    return;
  }

  // 3. Serve the prebuilt static UI + data on localhost.
  const uiDir = resolveUiDir();
  if (!uiDir) {
    throw new FriendlyError(
      "The static UI bundle is missing from this installation.",
      "Reinstall the package, or use --out to write wrapped.json only.",
    );
  }

  const tempDir = await mkdtemp(path.join(tmpdir(), "cc-wrapped-"));
  try {
    await cp(uiDir, tempDir, { recursive: true });
    // Drop the current year's JSON alongside the UI so it loads at runtime.
    await writeFile(
      path.join(tempDir, "wrapped.json"),
      JSON.stringify(wrapped, null, 2),
      "utf8",
    );

    const { server, url } = await serve({
      root: tempDir,
      wrapped,
      port: opts.port,
    });

    console.log(`  ✓ ${summaryLine(wrapped)}`);
    console.log(`\n  Preview:  ${url}`);
    console.log("  Press Ctrl+C to stop.\n");

    if (opts.open) {
      const opened = openBrowser(url);
      if (!opened) console.log("  (Open the URL above in your browser.)\n");
    }

    const shutdown = async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
      process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

    // Keep alive until a signal arrives.
    await new Promise<void>(() => {});
  } catch (err) {
    await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    throw err;
  }
}

/** Locate the bundled static UI (dist/ui) relative to this module. */
function resolveUiDir(): string | null {
  try {
    const here = moduleDir();
    const candidates = [
      path.join(here, "ui"),
      path.join(here, "..", "ui"),
      path.join(here, "..", "dist", "ui"),
    ];
    for (const c of candidates) {
      if (existsSync(path.join(c, "index.html"))) return c;
    }
  } catch {
    // ignore
  }
  return null;
}

main().catch((err) => {
  if (err instanceof FriendlyError) {
    console.error(`\n  ✖ ${err.message}`);
    if (err.hint) console.error(`    ${err.hint}`);
    console.error("");
  } else {
    console.error("\n  ✖ Unexpected error:", (err as Error).message);
    console.error("");
  }
  process.exitCode = 1;
});
