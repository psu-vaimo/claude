#!/usr/bin/env node
// Fails when files of a plugin changed since <base> but its plugin.json version didn't,
// since installed copies only update when the version changes.
//
//   node scripts/check-plugin-versions.mjs <base commit>

import { execFileSync } from "node:child_process";

const base = process.argv[2];
const git = (...a) => execFileSync("git", a, { encoding: "utf8" });

if (!base || /^0+$/.test(base)) {
  console.log("No base commit; skipping");
  process.exit(0);
}

const changed = git("diff", "--name-only", base, "HEAD").split("\n").filter(Boolean);
const plugins = [...new Set(changed.map((f) => f.match(/^plugins\/([^/]+)\//)?.[1]).filter(Boolean))];

const version = (rev, plugin) => {
  try {
    return JSON.parse(git("show", `${rev}:plugins/${plugin}/.claude-plugin/plugin.json`)).version;
  } catch {
    return null;
  }
};

let bad = 0;
for (const p of plugins) {
  const before = version(base, p);
  const after = version("HEAD", p);
  if (before !== null && before === after) {
    console.log(`plugins/${p}: files changed but version is still ${after}; bump it in plugins/${p}/.claude-plugin/plugin.json`);
    bad++;
  } else {
    console.log(`plugins/${p}: ${before ?? "new"} -> ${after}`);
  }
}
process.exit(bad ? 1 : 0);
