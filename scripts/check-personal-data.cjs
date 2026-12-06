#!/usr/bin/env node
/**
 * Pre-publish guard: refuse to publish files that contain a real user's paths
 * or credentials. Runs against the files `npm publish` would ship, so a bad
 * README/example can never be re-published by accident.
 */
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const PLACEHOLDER_USERS = /^(you|your|user|username|name|me|example|sample|someone|dev)$/i;
const HOME_PATHS = [
  /\/Users\/([^/"'\s<>]+)\/\.commandcode/i,
  /\/home\/([^/"'\s<>]+)\/\.commandcode/i,
];

const SECRETS = [
  { name: "npm token", re: /npm_[A-Za-z0-9]{30,}/ },
  { name: "github token", re: /gh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: "openai key", re: /sk-[A-Za-z0-9]{32,}/ },
  { name: "auth token field", re: /_authToken\s*=/ },
];

function publishedFiles() {
  const out = execSync("npm pack --dry-run --json", {
    encoding: "utf8",
    stdio: ["pipe", "pipe", "ignore"],
  });
  const parsed = JSON.parse(out);
  const entry = Array.isArray(parsed) ? parsed[0] : parsed;
  return entry.files.map((f) => f.path);
}

let hits = 0;
for (const rel of publishedFiles()) {
  const abs = path.resolve(rel);
  if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;

  let text;
  try {
    text = fs.readFileSync(abs, "utf8");
  } catch {
    continue;
  }
  // Windows paths appear escaped in JSON; normalize so one pattern fits all.
  const normalized = text.replace(/\\+/g, "/");

  for (const re of HOME_PATHS) {
    for (const m of normalized.matchAll(new RegExp(re, "gi"))) {
      if (PLACEHOLDER_USERS.test(m[1])) continue;
      console.error(`[check-personal-data] ${rel}: real home path → ${m[0]}`);
      hits += 1;
    }
  }

  for (const { name, re } of SECRETS) {
    const m = text.match(re);
    if (!m) continue;
    console.error(`[check-personal-data] ${rel}: ${name} → ${m[0].slice(0, 40)}…`);
    hits += 1;
  }
}

if (hits > 0) {
  console.error(`[check-personal-data] Refusing to publish (${hits} leak(s)).`);
  process.exit(1);
}
console.log("[check-personal-data] Clean: no personal paths or credentials in shipped files.");
