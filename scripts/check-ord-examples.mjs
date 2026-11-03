#!/usr/bin/env node
// Checks the Ord examples in skill files with the Ordlang CLI.
//
//   node scripts/check-ord-examples.mjs [--ord "ord"] [paths...]   (default: plugins)
//
// An example is a fenced block whose info string is empty or `ord`, in a .md file.
// Each example is written to a workspace of its own and indexed with `ord index`,
// so IDs in one example never clash with another's. Errors fail the check;
// warnings are printed. Tabs inside blocks are kept as written.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const args = process.argv.slice(2);
let ord = "ord";
const roots = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--ord") ord = args[++i];
  else roots.push(args[i]);
}
if (roots.length === 0) roots.push("plugins");

function* mdFiles(path) {
  if (statSync(path).isFile()) {
    if (path.endsWith(".md")) yield path;
    return;
  }
  for (const name of readdirSync(path)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    yield* mdFiles(join(path, name));
  }
}

function examples(text) {
  const out = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(/^(\s*)(`{3,})(.*)$/);
    if (!open) continue;
    const [, indent, fence, info] = open;
    const body = [];
    let j = i + 1;
    for (; j < lines.length; j++) {
      const close = lines[j].match(/^(\s*)(`{3,})\s*$/);
      if (close && close[2].length >= fence.length) break;
      body.push(lines[j].startsWith(indent) ? lines[j].slice(indent.length) : lines[j]);
    }
    const lang = info.trim();
    if (lang === "" || lang === "ord") out.push({ line: i + 1, text: body.join("\n") + "\n" });
    i = j;
  }
  return out;
}

let checked = 0;
let failed = 0;
for (const root of roots) {
  for (const file of mdFiles(root)) {
    for (const ex of examples(readFileSync(file, "utf8"))) {
      checked++;
      const dir = mkdtempSync(join(tmpdir(), "ord-example-"));
      writeFileSync(join(dir, "Ord.workspace"), "");
      writeFileSync(join(dir, "example.txt"), ex.text);
      let output = "";
      let ok = true;
      try {
        output = execFileSync(ord, ["index", dir], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      } catch (e) {
        ok = false;
        output = `${e.stdout ?? ""}${e.stderr ?? ""}`;
      }
      const diags = output
        .split("\n")
        .filter((l) => /: (error|warning) \[/.test(l))
        .map((l) => l.replace(/^.*example\.txt:(\d+):(\d+):/, (_, ln, col) => `${file}:${ex.line + Number(ln)}:${col}:`));
      for (const d of diags) console.log(d);
      if (!ok) {
        failed++;
        if (diags.length === 0) console.log(`${file}:${ex.line}: ord index failed\n${output}`);
      }
    }
  }
}
console.log(`${checked} Ord examples checked, ${failed} with errors`);
process.exit(failed ? 1 : 0);
