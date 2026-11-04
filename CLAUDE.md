# CLAUDE.md

## Session start

When working in a local checkout of this repo, start every session by pulling from origin (`git pull origin main`) so you work on the latest skills.

## Layout

This repo is a Claude Code marketplace (`pontus`, in `.claude-plugin/marketplace.json`) with its plugins under `plugins/`:

- `routine`: the project working routine (daily, worklog, jira, pen, ord, proj).
- `pxm`: product information consulting (abilities, data-audit, data-model, discovery-report).

Each plugin has its manifest in `plugins/<plugin>/.claude-plugin/plugin.json` and one folder per skill in `plugins/<plugin>/skills/`.

- A new skill is a new folder `plugins/<plugin>/skills/<name>/` with a `SKILL.md`. Skills in that folder are picked up without listing them.
- Bump `version` in the plugin's `plugin.json` with every change to it, or installed copies won't update.
- A new plugin gets its own folder under `plugins/` and an entry in `marketplace.json`.
- Run `claude plugin validate .` and `claude plugin validate plugins/<plugin>` before committing.

## Ord: one owner per fact

Ord rules are written in one place and copied, never retyped:

| Fact | Owner | Here |
|---|---|---|
| Ord syntax and meaning | the spec, `ordlang/ord` | links only |
| How an LLM writes Ord | `ordlang/ord` `LLM_guide/`: `brief.md` (syntax, also served as ordlang.org/brief.md) and `GUIDE.md`, released with the spec | `plugins/routine/skills/ord` is generated from both; never edit it by hand |
| Types and fields in NOTES | NOTES `Ord.workspace` | skills read it at run time and don't list fields |
| pen's tools | the pen server, `psu/pen-mcp` | the `pen` skill covers workflow only and points to `ord` for syntax |
| Open Ord design questions and proposals | `psu/pen` `ordlang/` (`Open questions.ord`, one `+doc` per proposal) | none |

Other skills say "follow the `ord` skill" instead of restating Ord. Skill-specific parts of the ord skill (frontmatter, the Tools section) are in `scripts/ord-skill/`.

When Ord changes, in this order:

1. Change the spec and `LLM_guide/` (brief and guide) in one commit in `ordlang/ord`; add a Gotchas line when an old form still reads but means something else.
2. Bump the `spec` submodule in `ordlang/ordlang.org` (Dependabot opens the pull request; merging deploys the site). Update the Ordlang CLI (`psu/Ordlang`) to that spec version.
3. Migrate NOTES: its definitions, and `ord::` under Settings in `Ord.workspace`.
4. Here: `node scripts/sync-ord-guide.mjs --commit <sha>`, bump `plugins/routine/.claude-plugin/plugin.json`, commit.
5. `ordlang/ord` CI fails a normative spec change that neither changes `LLM_guide/` nor says `LLM guide: no change` in the changelog. A daily workflow here (`ord-guide.yml`, `--stale`) fails when `LLM_guide/` moved past the lock. CI checks the copy matches the lock, the examples in every skill pass `ord index`, and every changed plugin has a new version. The Ord checks run once the CLI implements the locked spec version, and need the `ORDLANG_TOKEN` secret.

Checks to run locally: `node scripts/sync-ord-guide.mjs --check`, `node scripts/check-ord-examples.mjs` (needs `ord` at the same spec version), and `claude plugin eval plugins/routine --tag ord` for the Ord evals in `plugins/routine/evals/`.

A lesson about Ord goes to the guide's Gotchas in `ordlang/ord`; one about NOTES or pen goes in the `pen` skill.
