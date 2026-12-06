/**
 * Post-build step: copy the Next static export (`out/`) into `dist/ui` so the
 * published package ships the prebuilt UI alongside the CLI. Cross-platform.
 *
 * The developer's own `wrapped.json` (and other local-only artifacts) are
 * removed from the copied bundle so personal data never gets published.
 */
import { cp, rm, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const OUT = path.resolve("out");
const DEST = path.resolve("dist", "ui");

// Never publish real session-derived data or dev-only artifacts.
const EXCLUDE = ["wrapped.json", "index.txt"];

async function main() {
  if (!existsSync(OUT)) {
    console.error(
      "[copy-ui] `out/` not found. Run `next build` (output: 'export') first.",
    );
    process.exit(1);
  }
  await rm(DEST, { recursive: true, force: true });
  await mkdir(DEST, { recursive: true });
  await cp(OUT, DEST, { recursive: true });
  for (const file of EXCLUDE) {
    await rm(path.join(DEST, file), { force: true });
  }
  console.log(`[copy-ui] Copied ${OUT} → ${DEST} (excluded: ${EXCLUDE.join(", ")})`);
}

main().catch((err) => {
  console.error("[copy-ui] Failed:", err);
  process.exit(1);
});
