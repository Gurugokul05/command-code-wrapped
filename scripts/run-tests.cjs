#!/usr/bin/env node
/**
 * Cross-platform test runner. Node's `--test` glob is only expanded by the
 * shell, which does not happen on Windows `cmd`. We expand the test files here
 * in Node so `npm test` behaves identically on Linux, macOS, and Windows.
 */
const { readdirSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const testsDir = path.join(__dirname, "..", "tests");
const files = readdirSync(testsDir)
  .filter((f) => f.endsWith(".test.ts"))
  .sort()
  .map((f) => path.join(testsDir, f));

if (files.length === 0) {
  console.error("No test files found in", testsDir);
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ["--test", "--import", "tsx", ...files],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
