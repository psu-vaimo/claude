---
name: pen
description: Read and edit Ord and markdown text files in GitHub repositories through the pen MCP server, and the only way to take, find and change notes. All notes go to the user's NOTES repo in Ord. Use when the user says "pen" (e.g. "pen a note", "pen this to X"), "note that…", "jot down…", "add a task…", "TODO:", asks to take, write, update, or read notes, says "stash this" or asks what is stashed, asks "what do I know about X", "what did we decide about…", "what's open for ACME", "what's on my plate", "mark X done", wants meeting notes written or a meeting prepped, decisions, todos, project facts or a daily plan, asks to write or read docs in a GitHub repo, or refers to a repo served by pen. Other skills (proj, daily, worklog, jira) hand all note reading and writing to this skill.
---

# pen

pen edits text files in GitHub repositories: Ord (preferred) and markdown (`.md`, `.markdown`). `.txt` and `.ord` files are Ord; a path with no extension gets `.txt`. Every edit is a real commit; nothing is staged. For how to write Ord itself, use the `ord` skill. Where notes go is in "Notes in NOTES" below.

## Before you start

- Every tool takes `repo` (`"name"` or `"owner/name"`). Notes always go to the NOTES repo without asking (see "Which repo" under "Notes in NOTES"). For anything else, if the user hasn't named a repo, ask.
- Single-repo mode: if the connector's instructions say the PAT reaches exactly one repository, `repo` is optional and defaults to it. Use that repository without asking.
- Starting work in a repo: call `overview(repo)` first. It returns the root index, `INDEX.txt`, `INDEX.ord` or `INDEX.md` (the map of what lives where), every file path with its size, and each text file's blob SHA.
- Text files are `.txt`, `.ord`, `.md` and `.markdown`. All tools read and search them the same way. In Ord files (`.txt`, `.ord`) the outline lists nodes with children; in markdown, headings.

## Reading

- `read_md` returns exact text, blob SHA, and an outline (headings, or Ord nodes with children) with line ranges. Batch with `paths:[...]` (up to 20) instead of one call per file. For a long file, `offset_lines` starts at a line; `max_bytes` caps the call.
- `list_md` lists files with blob SHAs. Use `outline:true` on a narrowed listing (40 files at most) to see sections without reading. `path_prefix` is a folder (`"docs"` means `docs/…`).
- `search_md(query)` finds literal text (not regex) across text files and returns path, line number and the line. Case-insensitive unless `case_sensitive:true`. It scans up to 400 files; narrow with `path_prefix`. Use it to find a phrase, name, `^id` or `[[link]]` instead of reading files hoping to find it.
- `query(query)` runs an Ord query over an Ord workspace and returns the matching nodes with path and line: `+task ([ ] | [-]) #ACME`, `+meeting [date:: 2026-10-23]`, `[key:: ACMEPIM]`, `@^stash` (the node with that ID), `[_state:: dropped]` (a state by its name, custom ones included), `=(due < $today())`. Use it to find nodes by what they are; use `search_md` for words and phrases. Plain words in a query match node labels only.
- `find_day(date)` returns a journal day node by its date. It never writes: when the day is missing, it returns the edit that adds it, with its label and its place, and a missing week or month node or file too, ready for `commit_edits`.
- `check_links()` lists links that point at nothing. `check_links(target)` lists every link pointing at a file or folder, with the full line. Both read markdown links and paths in field values and prose, from the root (`/work/plan.txt`) or from the file (`./plan.txt`).
- `check_ord` lists the Ord warnings and errors of a workspace, a folder or a file: path, line, message and rule, and what each rule means. It never writes. Hints are only counted, and paths to missing files are left to `check_links`.
- `history` and `show_commit` answer who changed what and when.

## Writing
- **Edit lines, not files.** Ord is plain text, one node per line. The user edits the same files in an editor and in other sessions. Edits that touch only the lines they change merge cleanly, keep `git diff` readable as a list of what changed, and don't overwrite someone else's change. Rewriting a file or a section loses whatever changed since you read it.
- `commit_edits` is the only way to edit. One call = one commit, all edits or none. Put every change in one call. Later edits see earlier ones.
- Pick the smallest operation:
  - `str_replace` for exact text changes. Copy `old_string` straight from `read_md` or `search_md` output, tabs included. `replace_all:true` replaces every match.
  - `edit_section` to replace, append, prepend, or delete a section by its heading, or in Ord by any node, leaves included. Address a node by its text, by a path (`"Guide > Install"`), by an index (`"Notes#2"`), or by its `^id` (`heading:"^milk"`). Marks may be left out: `"Call Bo"` finds `[ ] Call Bo #ACME +task`. In Ord, `content` is re-indented under the node at every depth in the file's own indentation, so write it unindented and use tabs for deeper levels. `append` on a leaf gives it its first child; `replace` changes the children only; `delete` removes the node and its children.
  - `move_node` (Ord only) to move a node with its children: `heading` is the node, `under` the new parent (omit for top level), `to` another existing file (omit for the same file), `mode` `"append"` (default, last child) or `"prepend"` (first child). Use it to file a task under Done or move a note from an inbox to a project. When the node lands in another folder, file-relative paths inside it are rewritten to point to the same files.
  - `write` with `mode:"append"` to add to the end of a file.
  - `write` with `mode:"create"` (default) for new files. Fails if the file exists.
  - `write` with `mode:"overwrite"` only when rewriting a whole file.
  - `move` with `path` and `to` to rename or move a file. Keeps the content, never overwrites `to`; later edits in the same call can target the new path. Every link to the file is rewritten in the same commit, in the form it had, so don't fix links before a move. The result lists what it rewrote and what it left, such as paths in code spans and URLs: fix those that should follow.
- Before a `delete`, call `check_links(target:"<old path>")` and fix every link it lists in the same `commit_edits` call.
- `fix_ord` fixes what has one safe fix, the indentation warnings C9.1 and C9.2, in one commit, and lists the lines it changed. The rest is left as it is and listed with what fixes it: do that with `commit_edits`. Run it only when the user asks for fixes; `check_ord` is enough to look. Take the parameters of both from their schemas.
- `expect_sha` is required for `delete` and `overwrite`. Get it from `overview`, `read_md` or `list_md`.
- Paths given to tools are repo-relative, with no leading slash (a path written in an Ord file does have one, see the `ord` skill). **Write new files as Ord with the `.txt` ending**; a path with no extension gets `.txt`. Use `.ord`, `.md` or `.markdown` only when the user asks for it or the file already has that ending. Keep an existing file's format.
- Write a short, specific commit message.
- If a commit fails, the batch is held as a `retry_ref`; once the cause is fixed, resend it with the exact call the error gives instead of retyping the edits.
- A rate-limit error says when GitHub's limit resets. Wait until then; don't retry in a loop.

## Ord in pen
How to write Ord is in the `ord` skill only: load it before writing Ord, and don't rely on a summary here or in the server's instructions. What is specific to pen:

- In `str_replace`, include the leading tabs in both strings, and indent new lines like their siblings. Prefer `edit_section` or `move_node`, which indent for you.
- Adding to a node: `edit_section` with `mode:"append"` and unindented `content` puts the lines last under it, at the right depth, even when the node has no children yet.
- **Adding to a day: append blindly.** A day node's ID is `^date-` and the date, and with `Ord.workspace`'s `date::` set to `file:: week` and `folder:: journal`, it is in `journal/date-<ISO week>.ord`. The ISO week is the one that contains the date's Thursday: 2026-11-04 is in `2026-W45`, and 2027-01-01 is in `2026-W53`. So add to a day without reading or finding anything: `commit_edits` with `edit_section`, `path:"journal/date-2026-W45.ord"`, `heading:"^date-2026-11-04"`, `mode:"append"` and the new lines unindented. This works under a week node or at the top of the file alike.
- **When the day is missing,** that commit fails with "does not exist" or "No node … carries the id", and nothing is written. Then call `find_day(date)` and send a new `commit_edits` call: first the edit `find_day` returned, as it is once its path is right (see Gotchas, 2026-12-22), then the same `edit_section` append. Don't invent day, week or month labels or placement yourself. To only read a day, `find_day` is enough; it changes nothing.
- Commit results warn, without blocking, when an edit introduces mixed tabs and spaces, a line more than one level deeper than its parent, or a `note::`/`[note:: …]` field, and list the Ord diagnostics the edit added: references that don't resolve or are ambiguous, duplicate IDs, a second state or ID on a node, state markers no type defines, unknown settings on definitions. Fix what you caused in a follow-up commit.

## Repo conventions

- A repo may describe itself in a root index (`INDEX.txt`, `INDEX.ord` or `INDEX.md`), often with a folder index per folder. When it has one, update the index that lists a file whenever you add, move or delete that file, in the same commit. Do this without asking the user; it is part of the edit. Write the entry in the index's own format.
- If a commit result ends with a note that no index was updated, update it right away in a follow-up commit.
- `create_repo` makes a new private repo seeded with `INDEX.txt`. Its `overview` is written in Ord and placed under a root node named after the repo, so write it unindented, as the landing page: what's here and where to go.

## Notes in NOTES

All note taking goes through this skill, into the NOTES repo, in Ord. That covers meeting notes, decisions, tasks, open questions, contacts, project facts, daily plans and captures. Never write notes anywhere else: not a project repo, local files or memory. If the pen connector isn't available, use the git fallback below.

**Which repo.** The NOTES repo is the repository named `NOTES` that pen reaches: pass `repo:"NOTES"`. In single-repo mode it is that one repository. If pen reaches no `NOTES` repo, or more than one, ask the user once for `owner/name`.

**The user's settings.** Facts about the user that the skills need sit as fields on the node `Me ^me` in NOTES (`query("@^me")`), never in a skill:

```
Me ^me
	github:: octocat
	role:: PIM consultant, application design team
	no-log:: Project Management
	day:: 8h
	leave:: On leave
```

- `github` is the user's work GitHub account, `role` their role in a few words, `no-log` the kinds of Jira ticket the user may not log time on (matched against the issue summary or type, several separated by commas), `day` the normal working day, `leave` the title of the calendar events that mark leave.
- Read the node once per run when a skill needs a value. If the node or a field is missing, ask the user for the value, then write it here.

**Find things by what they are, never by file name.** The user moves nodes between files and folders freely, so no skill assumes a file name, folder or file-per-anything layout. Find a node with `query`, which returns the path and line, then `read_md` that file and edit by the node's `^id` or text. Use `search_md` for words and phrases:

- **By type:** `query("+project")`, `+task`, `+meeting`, `+issue`, `+note`. `Ord.workspace` defines the types, their fields and the journal settings.
- **By field value:** `query("[key:: ACMEPIM]")`, `[status:: active]`, `[date:: 2026-10-23]` (field lines and inline fields alike).
- **By tag:** `query("#ACME")` for everything about a project, tagged or with `project:: ACME`.
- **By id:** `query("@^stash")`. IDs in use: `^date-2026-10-22` for a day, `^date-2026-W43` for a week, `^stash` for the stash, `^issue-mapping` for the user's rules that route recurring tasks and meetings to Jira issues, `^internal-tickets` for the internal tickets for work that isn't for a client and isn't in the mapping.

If a search finds nothing, the node doesn't exist yet: say so, and create it only when the work needs it. **Appending needs no read:** adding a capture, task or note under a node you can address (`^date-…`, `^stash`, a unique project label or its section, such as `"ACME > Tasks"`) is one `commit_edits` call; a wrong address fails and writes nothing. Read first only when placement or duplicates matter: before adding a person, company, project or meeting, and before adding notes to a meeting that may already have them. Project codes, clients, Jira keys and people are only in NOTES; look them up there, the skills only use placeholders.

**New nodes** go under the node they belong to: project things under the project's `+project` node, day-bound things under the day node. A node with no obvious parent, such as a new project, goes next to existing nodes of the same type. Only when there are none, create a file named after it and say where.

**Project node.** A `+project` node carries the project's facts as fields, then sections created as needed:

```
ACME +project
	key:: ACMEPIM
	planned:: 10h per week
	status:: active
	notify:: #proj-acme
	client:: Acme AB
	manager:: Jane Doe
	start:: 2026-09-01
	end:: 2026-12-31
	Meetings
		Weekly sync 2026-10-23 #ACME +meeting
			date:: 2026-10-23
			Data import moves to week 45
	Decisions
	Tasks
		[ ] Send mapping draft to Anna #ACME +task
			due:: 2026-10-26
	Questions
	Contacts
```

- `key` is the Jira project key, `planned` the planned time as an amount and a period (`2h per day`, `10h per week` or `20h total`; never a bare number), `start` and `end` the dates the plan applies (optional, inclusive), `status` is `active`, `paused` or `closed`, `manager` the project manager on the user's side, `notify` the Slack user (`@name`) or channel (`#channel`) to tell when an issue runs out of estimate.
- When a fact changes, edit the field. Git keeps the old value.
- If a fact another skill needs is missing, ask the user, then write it on the project node.

**Where things go.**

- Anything about one project goes under its `+project` node, in the matching section: meeting notes, decisions, tasks, questions, contacts, facts.
- Day-bound things go under the day node in the journal: the daily plan, the day's meetings, captures, and tasks with no clear project (`[ ] Reply to Anna: invoice +task` with `due:: 2026-10-23` on a field line under it).
- A task is `[ ] label #ACME +task` with a `due:: …` field line under it. Complete it with `[x]`.
- Every typed node (`+task`, `+meeting`, `+issue`, …) whose type has a `project` field gets the project tag, `#ACME`, wherever it sits, under the project node too. Leave it off when the project isn't clear: an untagged node can be tagged later, a wrongly tagged one shows up in the wrong project.
- **Adding a field: a tag first, else a field line.** When the field has `tags:: true` in `Ord.workspace`, write the value as a tag: `#ACME`, not `project:: ACME`. See the `ord` skill's "Tags over fields". Otherwise write a field line under the node (`due:: 2026-10-26`, before its other children), never an inline field (`[due:: 2026-10-26]`), even for short values. This overrides the `ord` skill's "Inline or field line" in NOTES. Inline fields already in a file stay as they are: change their value where they are, don't move them.
- To list a task or meeting under the day as well, mirror it on its own line, `@ Send mapping draft to Anna`, instead of copying it. To mention it in a sentence, link it: `[[Send mapping draft to Anna]]`.
- Don't add `^id` to new nodes. Add one only when necessary, e.g. a link target whose label isn't unique. Day and week nodes always get their `^date-…` ID.
- Commit messages name the project or the day: `ACME: notes from weekly sync 2026-10-23`, `journal: plan for 2026-10-24`.

**What to confirm.** Adding notes, tasks and captures needs no confirmation. Ask first before changing more than a handful of nodes, deleting or moving nodes, editing text you didn't write in this session, or changing `Ord.workspace`.

## Capturing

From something the user said to the right line in the right place, with at most one question.

**Pick the shape** from what was said; don't ask.

| Sounds like | Write |
|---|---|
| an action: "I need to…", "remind me to…", starts with a verb | `[ ] … +task` |
| a decision | a line under the project's Decisions |
| an observation or fact worth keeping | a plain line under the project's section or the day node, or `… +note` with a `date:: …` field line when it stands on its own |
| an open question | a line under the project's Questions, or `… #question` on the day node |
| a proposal or "what if" | `… #idea` |
| something to raise with someone | `… #discuss` with the person in the text |
| a plain scrap | a plain line under the day node |

A plain line is a fine result; don't tag for the sake of it. Don't invent types: `#question`, `#idea` and `#discuss` are tags.

- **Several items:** split dictation into sibling lines, all in one commit, not one run-on line.
- **Wording:** use the user's own words. Fix dictation garble and punctuation, but don't rephrase, expand shorthand, translate or "improve" the thought. Keep each point in the language it was said in; several languages are often mixed. If something can't be parsed, capture it as said and say so.
- **Due dates** only when stated. Never infer one from urgent phrasing. Resolve "Friday" or "next week" to an ISO date yourself.
- **Project:** tag it when the project is named or obvious from the conversation. If two projects fit equally, ask. Otherwise leave it off.
- **Finish** with one line: what was captured, where, and the commit.

**People, companies and projects.** Before creating one, search for it: the full name, the surname alone, a company without its legal suffix (AB, Oy, AS), and other spellings (ø/o, ö/o, å/a, é/e). Two nodes with one label break every link to that label. If something close exists, show it and ask. Fill only the facts you were given: a blank field beats an invented title or email, which later reads as verified.

## Finding

Answer from NOTES, with sources. Read-only.

1. **Resolve the anchor first** and find it with `query`: the project's tag, a type, a day's `^date-…` ID, as in `query("#ACME +task")` or `query("+meeting [date:: 2026-10-23]")`. Then fall back to words.
2. **For words, use `search_md`**: literal text over every line, children included, ignoring case. Try several phrasings and languages, and the client's own words. Narrow with `path_prefix` when the results are many.
3. **A hit is a whole node.** In Ord, one line is one node, so a `query` or `search_md` hit already carries the node's state, label, tags, type and inline fields. For "what's open", "when is X due" or "is X done", the hit lines are the answer. Read the file, or the node with its children, only when the answer is in the children (meeting notes, a decision's reasoning), in a parent (which project or day it sits under, when no tag or date says so), or in a prose line, which is often a fragment of a thought. Hits are cut at 300 characters; read the line when one ends in "…".
4. **Cite** each claim with its file and line and its date (from the day node it sits under, or its `date` field): `journal/date-2026-W44.ord:12, 2026-10-29`. Separate what the notes say from what you infer. When notes conflict, show both with their dates; the newer one usually wins, and say so.
5. **Report an empty result plainly**, with what you searched: "Nothing on X: searched `#ACME`, 'datamodell' and 'data model'." Don't fill gaps with general knowledge about the client.

**What changed.** Since one line is one node, a commit's diff is a list of what changed: `- [ ] Send mapping draft` and `+ [x] Send mapping draft` is a task done, an added line is a new note, and a changed `due` is a moved date. For "what happened on ACME this week" or "what did I close yesterday", run `history` on the files the project's nodes are in (from `query("#ACME")`), newest first, up to the first commit older than the period (raise `limit` when needed), then `show_commit` on the commits in it. Each change then comes with its exact date. Answer from the diff lines, citing the commit.

**Project status:** read the `+project` node, its open tasks (`query("#ACME +task ([ ] | [-])")`), and its recent changes (`history` and `show_commit`, as above). Lead with where things stand, then open tasks, then what is stale. Flag an `active` project with nothing new for 30 days or more, and a `closed` one with open tasks.

Quiet stretches are normal: an empty day or a project with no news is not a problem. Say what you found and move on.

## Tasks

- **Open means actionable:** `[ ]` and `[-]`, `query("+task ([ ] | [-])")`. Say that's the filter. Waiting (`[?]`), someday (`[s]`) and dropped (`[~]`) are left out unless asked for. Find those by name: `query("+task [_state:: waiting]")`, `someday` or `dropped`. A built-in marker also matches custom states based on it, so `[?]` finds someday tasks too. Overdue means a `due` before today on an open task: `query("+task ([ ] | [-]) =($exists(due) and due < $today())")`.
- **Presenting:** group by project, most urgent first: overdue, due today, due soon, undated last. Give honest counts ("14 open, 6 waiting, 3 overdue") and say when the list is cut. Flag overdue tasks and tasks with no project once, without comment on the size of the backlog.
- **Changing:** done `[x]`, started `[-]`, waiting `[?]`, someday `[s]`, dropped `[~]`; a new due date edits the `due` value. Resolve the exact task first, and ask when the reference fits several. For more than three changes, list them before committing them all in one commit.
- **A change is one line.** Find the task with `query` (`query("+task ([ ] | [-]) mapping draft")`), then change it with a `str_replace` of that hit's text, without reading the file: `old_string:"[ ] Send mapping draft to Anna #ACME"`, `new_string:"[x] Send mapping draft to Anna #ACME"`. Leading tabs aren't needed; the string only has to be unique in the file, and a non-unique or missing one fails and writes nothing. Keep everything else on the line as it is.

## Meetings

- **Find the meeting first:** `query("+meeting [date:: 2026-10-23]")`, or its title. Add notes to the meeting node that exists; a second node for the same meeting splits the notes.
- **Notes** go as children of the meeting node, one line per topic with its points nested under it. Keep the user's words and languages, as in "Capturing".
- **Actions** become `[ ] … #ACME +task` lines nested under their topic. An owner other than the user goes in the text. With more than a couple of actions, show them and confirm before writing: a commitment put on the wrong person is worse than a missing one.
- **Prep:** earlier meetings with the same title, open tasks for the project (`query("#ACME +task ([ ] | [-])")`), and `#discuss` lines that name an attendee (`query("#discuss Anna")`). Lead with what is unresolved.

## Gotchas

Lessons about NOTES and pen. Ord's own are in the `ord` skill. Add one here, with its date, when something goes wrong in a way the rules above didn't prevent.

- `search_md` is literal, not a regex: `+task` finds the text `+task`, so `search_md("[ ] ")` and `search_md("+task")` are two different lists. For task lists use `query("+task ![x]")`. (2026-11-03)
- NOTES's journal files have two layouts: some weeks have a week node with the days under it, some have the days at the top. Appending by `^date-…` ID works in both, and `find_day` follows each file's layout in what it proposes; don't tidy them unasked. (2026-11-04)
- `find_day` can propose the wrong file: in `psu/pen` it wanted to create `journal-2026.ord` at the root, though `Ord.workspace` says weekly files in the folder `journal`. The cause isn't known yet. Before sending its edit, check the path against `Ord.workspace` and the date files already there. If it's wrong, don't send it: add the day as the `ord` skill's "Date nodes" recipe says, in a file named like the others. (2026-12-22)
- A tag in a field value is text: `notify:: #proj-acme` is the Slack channel's name, not a tag. (2026-11-03)

## Stash

Work that is interrupted, paused or has to continue another time goes to the stash in NOTES, so a later session can pick it up.

- When a session stops before the work is done, suggest stashing it. The user can also ask, e.g. "stash this".
- The stash is the node `Stash ^stash`, wherever it sits; find it with `query("@^stash")`. Add each item with `edit_section` append on `heading:"^stash"`, as one node `YYYY-MM-DD topic`, plus the project tag (`#ACME`) when the project is clear. Children say where it stopped, what is done, the open questions and the next step, enough for a session with no other context.
- Lifting an item: when the work is picked up, delete its node if it is finished in that session, otherwise move it where it belongs with `move_node`, e.g. to the project's Tasks or today's day node. A lifted item never stays in the stash.
- Commit messages: `stash: <topic>` and `stash: lift <topic>`.

## Git fallback

When the pen connector isn't connected, work on a git clone of the NOTES repo instead. Say so in one line, then follow every other rule in this skill: Ord, finding by type, field and id, index updates, one commit per change, the commit message style.

- Use an existing clone if the session has one, otherwise `git clone https://github.com/<owner>/NOTES`, with the owner from `github` on `^me` if you know it, else from the user's GitHub login (`gh api user --jq .login`), else ask. Pull before editing.
- `overview` is the root index, if any, plus `git ls-files`. `read_md` is reading the file, `search_md` is `grep -rn`, `query` is the Ordlang CLI's `ord query '<query>' .`, `check_ord` is its `ord index .`, `history` is `git log`. Moving a file fixes no links here: find them with `grep` and change them in the same commit. Make missing day nodes by hand, as the `ord` skill's recipes describe.
- Edit only the lines the change needs, with tabs for indentation, as `str_replace` would. Check that no line mixes tabs and spaces or sits more than one level deeper than its parent.
- Commit all edits of one change in one commit, then push. Push to the branch the session assigns, otherwise to `main`. If the push is rejected, pull with rebase and push again.
- If git can't reach the repo either, show the Ord lines that would have been written and stop.

## Interpreting requests

- "stash this" means add the current work to the stash, see "Stash".
- "pen X", "note X" or "take a note" means write X to NOTES, under the project's `+project` node when the project is clear, otherwise under today's day node.
- "pen X to file" means append to that file unless the user asks to replace it. In Ord, "add X under Y" means `edit_section` append on node Y, and "move X to Y" means `move_node` with `under:"Y"`.
- If the target file or wording is unclear, make a sensible choice and say what you did, or ask if it matters.

## After a commit

Report the file path and the short commit SHA with its link. Don't re-read the file to confirm; the commit result is the confirmation.
