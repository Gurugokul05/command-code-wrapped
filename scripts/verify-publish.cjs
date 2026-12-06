#!/usr/bin/env node
/**
 * Verify what the registry actually serves, so a release can't ship a package
 * that `npx <name>` cannot run. Unpublishing the `latest` version moves the tag
 * to whatever remains — historically a placeholder with no `bin` and no bundle.
 *
 * Checks the `latest` dist-tag resolves to a version that actually ships the
 * CLI entry point and the static UI, and that no shipped file contains a real
 * user's home path.
 */
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const NAME = process.env.WRAPPED_PKG ?? "command-code-wrapped";
const PLACEHOLDER_USERS = /^(you|your|user|username|name|me|example|sample|someone|dev)$/i;
const HOME_PATHS = [/\/Users\/([^/"'\s<>]+)\/\.commandcode/i, /\/home\/([^/"'\s<>]+)\/\.commandcode/i];
const SECRETS = [/npm_[A-Za-z0-9]{30,}/, /gh[pousr]_[A-Za-z0-9]{30,}/, /sk-[A-Za-z0-9]{32,}/];

const problems = [];
const note = (msg) => problems.push(msg);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

async function main() {
  const packument = await (await fetch(`https://registry.npmjs.org/${NAME}`)).json();
  const requested = process.argv[2];
  const latest = requested ?? packument["dist-tags"]?.latest;

  console.log(`package: ${NAME}`);
  console.log(`versions: ${Object.keys(packument.versions).join(", ")}`);
  console.log(`latest: ${packument["dist-tags"]?.latest ?? "(none)"}`);
  if (requested) console.log(`checking specified version: ${requested}`);

  if (!latest) {
    note("no `latest` dist-tag");
  } else {
    const manifest = packument.versions[latest];
    if (!manifest) {
      note(`latest (${latest}) is not in versions`);
    } else {
      const bin = manifest.bin?.[NAME] ?? manifest.bin;
      if (!bin) note(`latest (${latest}) has no \`bin\` field, so \`npx ${NAME}\` cannot run`);
      if (/(stage|beta|alpha|canary|next)$/i.test(latest) && latest === packument["dist-tags"]?.latest) {
        note(`latest points at a pre-release (${latest})`);
      }

      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ccw-verify-"));
      try {
        const tgz = path.join(tmp, "pkg.tgz");
        const res = await fetch(manifest.dist.tarball);
        if (!res.ok) throw new Error(`tarball fetch ${res.status}`);
        fs.writeFileSync(tgz, Buffer.from(await res.arrayBuffer()));
        execFileSync("tar", ["-xzf", tgz, "-C", tmp]);
        const dir = path.join(tmp, "package");
        const files = walk(dir);

        if (!fs.existsSync(path.join(dir, "dist", "cli.cjs"))) {
          note(`${latest} tarball is missing dist/cli.cjs`);
        }
        if (!fs.existsSync(path.join(dir, "dist", "ui", "index.html"))) {
          note(`${latest} tarball is missing dist/ui/index.html`);
        }

        for (const file of files) {
          let text;
          try {
            text = fs.readFileSync(file, "utf8");
          } catch {
            continue;
          }
          const normalized = text.replace(/\\+/g, "/");
          const rel = path.relative(dir, file);
          for (const re of HOME_PATHS) {
            for (const m of normalized.matchAll(new RegExp(re, "gi"))) {
              if (PLACEHOLDER_USERS.test(m[1])) continue;
              note(`${rel}: real home path ${m[0]}`);
            }
          }
          for (const re of SECRETS) {
            if (re.test(text)) note(`${rel}: credential-like string`);
          }
        }
        console.log(`scanned ${files.length} files in ${latest}`);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    }
  }

  if (problems.length > 0) {
    console.error("\nFAILED:");
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log("\nOK: latest ships a runnable CLI and no personal data.");
}

main().catch((err) => {
  console.error("[verify-publish] Unexpected error:", err.message);
  process.exit(1);
});
