#!/usr/bin/env node
/**
 * Post-build guard: strip session-derived artifacts from a static export so a
 * deploy can never serve one developer's wrap to everyone else.
 *
 * `next build` copies `public/` into `out/`, which would otherwise publish the
 * developer's local `wrapped.json`. We delete it (plus dev-only artifacts) and
 * then verify nothing remains — exiting non-zero makes CI fail rather than
 * shipping personal data.
 */
const { existsSync, readdirSync, rmSync } = require("node:fs");
const path = require("node:path");

const PERSONAL = ["wrapped.json", "index.txt"];
const SKIP_DIRS = new Set(["node_modules"]);

function find(dir, name, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) find(full, name, found);
    } else if (entry.name === name) {
      found.push(full);
    }
  }
  return found;
}

function main() {
  const dir = path.resolve(process.argv[2] ?? "out");
  if (!existsSync(dir)) {
    console.error(`[strip-personal-data] ${dir} not found. Run the build first.`);
    process.exit(1);
  }

  for (const name of PERSONAL) {
    for (const file of find(dir, name)) {
      rmSync(file, { force: true });
      console.log(`[strip-personal-data] Removed ${file}`);
    }
  }

  const leaked = PERSONAL.flatMap((name) => find(dir, name));
  if (leaked.length > 0) {
    console.error(
      `[strip-personal-data] Refusing to publish personal data:\n  ${leaked.join("\n  ")}`,
    );
    process.exit(1);
  }

  console.log(`[strip-personal-data] Clean: ${dir}`);
}

main();
