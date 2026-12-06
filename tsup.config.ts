import { defineConfig } from "tsup";

// Bundle the CLI (and the aggregation library it imports) into a single
// CommonJS file with a shebang, then rely on the `copy-ui` step in the build
// script to place the static UI at `dist/ui`.
export default defineConfig({
  entry: { cli: "src/cli.ts" },
  format: ["cjs"],
  platform: "node",
  target: "node18",
  outDir: "dist",
  // Emit `cli.cjs` (matches the `bin` field and avoids ESM/CJS ambiguity).
  outExtension() {
    return { js: ".cjs" };
  },
  clean: false,
  splitting: false,
  sourcemap: false,
  minify: false,
  // The source file's own `#!/usr/bin/env node` shebang is preserved by tsup.
  // Keep Node built-ins external; everything else is bundled.
  external: ["node:fs", "node:fs/promises", "node:path", "node:os", "node:http", "node:url", "node:child_process", "node:readline"],
});
