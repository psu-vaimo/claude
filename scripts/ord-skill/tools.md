
## Tools (when available)

The Ordlang CLI (`ord`, from `psu/Ordlang`) checks your work. It implements one spec version; if it is older than this guide, trust the guide and read its diagnostics with care.
- `ord index <dir>` lists types, fields and diagnostics; it exits 1 on errors. Run it after editing.
- `ord query '<query>' <dir>` runs a query (`--count`, `--json`).
- `ord eval --node <id|label> '<expr>' <dir>` evaluates a JSONata expression on a node.
- `ord graph --today <date> <dir>` shows owners, types, IDs, states and resolved references.
- `ord fmt --labels <file>` prints a file in canonical form; `ord dump --labels <file>` shows how it reads.

Through the pen MCP server, Ord files are read with `read_md`, edited with `commit_edits` and checked with `check_ord`, with the same rules as above; the `pen` skill says how.
