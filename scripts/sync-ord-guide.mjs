#!/usr/bin/env node
// Builds plugins/routine/skills/ord from the Ord LLM guide at the commit in
// scripts/ord-skill/guide.lock.
//
//   node scripts/sync-ord-guide.mjs                 rewrite the skill from the locked commit
//   node scripts/sync-ord-guide.mjs --commit <sha>  move the lock to <sha>, then rewrite
//   node scripts/sync-ord-guide.mjs --check         fail if the skill differs from the locked guide or lacks a file of it
//   node scripts/sync-ord-guide.mjs --stale         fail if the guide changed upstream since the lock
//
// SKILL.md is scripts/ord-skill/frontmatter.md, then LLM_guide/brief.md, then
// LLM_guide/GUIDE.md, then scripts/ord-skill/tools.md. references/ is
// LLM_guide/references/ as is, whatever files the guide has there. A guide file
// anywhere else has no place in the skill, and fails until this script gives it
// one. Links to the specs (../X.md) become GitHub links at the locked commit,
// and links to the guide (../GUIDE.md) go to SKILL.md.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SKILL = "plugins/routine/skills/ord";
const LOCAL = "scripts/ord-skill";
const LOCK = join(LOCAL, "guide.lock");

const args = process.argv.slice(2);
const check = args.includes("--check");
const newCommit = args.includes("--commit") ? args[args.indexOf("--commit") + 1] : null;

function readLock() {
  const lock = {};
  for (const line of readFileSync(LOCK, "utf8").split("\n")) {
    const m = line.match(/^(\w+):\s*(.+)$/);
    if (m) lock[m[1]] = m[2].trim();
  }
  return lock;
}

const headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};

// Every file in LLM_guide/ at the commit, as paths from there.
async function listGuide(repo, commit) {
  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${commit}:LLM_guide?recursive=1`, { headers });
  if (!res.ok) throw new Error(`list LLM_guide/ at ${commit}: ${res.status}`);
  const { tree } = await res.json();
  return tree.filter((e) => e.type === "blob").map((e) => e.path);
}

async function fetchText(repo, commit, path) {
  const url = `https://raw.githubusercontent.com/${repo}/${commit}/LLM_guide/${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

const specLinks = (text, repo, commit, depth) =>
  text.replace(new RegExp(`\\]\\(${"\\.\\./".repeat(depth)}([A-Za-z_]+\\.md)\\)`, "g"), `](https://github.com/${repo}/blob/${commit}/$1)`);

const lock = readLock();

// --stale: fail when LLM_guide/ changed in the guide repo's main since the locked commit.
if (args.includes("--stale")) {
  const res = await fetch(`https://api.github.com/repos/${lock.repo}/compare/${lock.commit}...main`, { headers });
  if (!res.ok) throw new Error(`compare ${lock.commit}...main: ${res.status}`);
  const { ahead_by, files = [] } = await res.json();
  const guideFiles = files.map((f) => f.filename).filter((f) => f.startsWith("LLM_guide/"));
  if (guideFiles.length) {
    console.log(`The guide changed in ${lock.repo} main since ${lock.commit.slice(0, 7)}: ${guideFiles.join(", ")}`);
    console.log("Run node scripts/sync-ord-guide.mjs --commit <main's sha>, bump the routine plugin's version and commit.");
    process.exit(1);
  }
  console.log(`The guide is current: ${lock.repo} main is ${ahead_by} commits ahead of the lock, none in LLM_guide/`);
  process.exit(0);
}

if (newCommit) {
  lock.commit = newCommit;
}
const files = await listGuide(lock.repo, lock.commit);
const references = files.filter((f) => /^references\/[^/]+\.md$/.test(f));
const known = ["brief.md", "GUIDE.md", ...references];
const unplaced = files.filter((f) => !known.includes(f)).map((f) => `LLM_guide/${f}: in the guide but not in the skill; give it a place in scripts/sync-ord-guide.mjs`);
if (unplaced.length && !check) throw new Error(unplaced.join("\n"));
const guide = {};
for (const f of known) guide[f] = await fetchText(lock.repo, lock.commit, f);
const version = guide["GUIDE.md"].match(/^Version ([^,]+),/m)?.[1];
if (!version) throw new Error("GUIDE.md has no version line");
lock.version = version;

const want = {
  "SKILL.md":
    readFileSync(join(LOCAL, "frontmatter.md"), "utf8") +
    guide["brief.md"].trimEnd() +
    "\n\n" +
    specLinks(guide["GUIDE.md"], lock.repo, lock.commit, 1).replace("[Ord in brief](brief.md) first", "Ord in brief, above, first").trimEnd() +
    "\n" +
    readFileSync(join(LOCAL, "tools.md"), "utf8"),
};
for (const f of references) want[f] = specLinks(guide[f], lock.repo, lock.commit, 2).replaceAll("](../GUIDE.md)", "](../SKILL.md)");

if (check) {
  const have = readLock();
  const bad = [...unplaced];
  if (have.version !== version) bad.push(`guide.lock: version is ${have.version}, the guide at ${lock.commit} is ${version}`);
  for (const [f, text] of Object.entries(want)) {
    let current = null;
    try {
      current = readFileSync(join(SKILL, f), "utf8");
    } catch {}
    if (current !== text) bad.push(`${SKILL}/${f}: ${current === null ? "missing, but in" : "differs from"} the guide at ${lock.commit}; run node scripts/sync-ord-guide.mjs`);
  }
  const extra = readdirSync(join(SKILL, "references")).filter((f) => !want[`references/${f}`]);
  for (const f of extra) bad.push(`${SKILL}/references/${f}: not in the guide`);
  for (const b of bad) console.log(b);
  console.log(bad.length ? "ord skill is out of sync" : `ord skill matches the guide ${version} at ${lock.commit.slice(0, 7)}`);
  process.exit(bad.length ? 1 : 0);
}

rmSync(join(SKILL, "references"), { recursive: true, force: true });
mkdirSync(join(SKILL, "references"), { recursive: true });
for (const [f, text] of Object.entries(want)) writeFileSync(join(SKILL, f), text);
writeFileSync(
  LOCK,
  `# The LLM guide the ord skill is copied from. Change it only with scripts/sync-ord-guide.mjs.\nrepo: ${lock.repo}\ncommit: ${lock.commit}\nversion: ${lock.version}\n`,
);
console.log(`ord skill written from the guide ${version} at ${lock.commit.slice(0, 7)}`);
