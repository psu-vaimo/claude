---
name: worklog
description: Rebuild the user's working day from Claude chats, Google Calendar, Gmail, Slack, GitHub, the NOTES repo and Jira, match every block of work to a real Jira issue the user is allowed to log on (assigned to them or unassigned, not an epic, inside the project's planned time in NOTES), show exactly what will be logged, then log it and move the issues to In progress. Use this whenever the user says "/worklog", asks what to log, wants to log time, fill the timesheet, book hours, or asks "how much time did I spend on X", even casually ("log today", "do my hours"). The daily skill runs it as part of the end of day. Start right away.
---

# Worklog

Rebuild the day, match each block to a Jira issue, show a transparent plan, log after one "yes".

Goal: few questions, full transparency. Make the best match yourself, show the evidence for it, and let the user correct the proposal instead of answering a questionnaire.

## Ground rules

- The user's role and the ticket kinds they cannot log on are `role` and `no-log` on `^me` in NOTES (pen's "The user's settings"). Never propose a ticket of a `no-log` kind.
- Every number is a reconstruction. Show what each row rests on so the user can correct it.
- Count the user's time, not Claude's. Tool calls cost the user nothing, reading and reviewing does.
- Never inflate or shrink the day. Never count the same minutes twice, never log what is already logged.
- A trace shows *when* something happened, not *how long* it took. Timestamps beat content.
- Never log on an issue that breaks the rules in "Loggable issues". Flag it instead.

## Invocation

| Argument | Period |
|---|---|
| nothing or `Today` | current date |
| `Yesterday` | previous date |
| `12.10.` or `2026-10-12` | that date (day.month) |
| `This week` or a range | those dates, one plan per day |

Take the date from system context. Use the calendar's time zone for local time.

**Day length**: `day` on `^me`, 8 h if unset, unless the user says otherwise for that day. Lunch and personal blocks are not working time. A day may land up to 1 h over or under, as long as not every day of the same week is off in the same direction. If every other day this week is already over (or under), bring this one within the day length, or say which day to adjust.

## Step 1: Collect evidence

Search narrowly by date. Never read whole inboxes or channels. Never quote message contents, a reference like "#proj-x 14:05" is enough. Run independent lookups in parallel.

1. **Already logged**: `worklogAuthor = currentUser() AND worklogDate = "YYYY-MM-DD"`, summed as the jira skill's "Summing worklogs" says, keeping the per-issue totals.
2. **Week and month so far** (for the plan check and the preview widget): one search over every project, `worklogAuthor = currentUser() AND worklogDate >= "FROM" AND worklogDate <= "YYYY-MM-DD"`, where FROM is the earlier of that week's Monday and the first of the month. Sum it as the jira skill's "Summing worklogs" says, never with one `jira_get_worklog` call per issue, into week and month totals per client project, for all internal tickets together, and in all. For `total` plans also search `project = KEY AND worklogAuthor = currentUser() AND worklogDate >= "START"`.
3. **Claude chats**: `recent_chats` around the date with a few hours' margin (times are UTC), page until covered. Count the current chat from your own view. If a chat already holds an estimate for this date, reuse it and mark it "estimated in chat".
4. **Calendar** (Google Calendar): events for the date with time, title, attendee domains, response status, attached notes.
5. **Jira activity**: `issue in updatedBy(currentUser(), "YYYY-MM-DD", "YYYY-MM-DD+1")` with changelog, keep only the user's own changes and comments. Fallback: `(assignee = currentUser() OR reporter = currentUser()) AND updated >= "YYYY-MM-DD"`, filter changelog by author.
6. **Slack**: the user's sent messages only, `from:me on:YYYY-MM-DD`.
7. **Gmail**: sent only, `in:sent after:YYYY/MM/DD before:YYYY/MM/DD+1`.
8. **NOTES** (through the pen skill): `history` for commits on the date (their times are good anchors), the day node `^journal-YYYY-MM-DD`, and `+meeting` nodes with `date::` that day. A task with a project is good evidence of what the work was about. NOTES is read only in this skill.
9. **GitHub** (`gh` CLI): always as the work account in `github` on `^me` (written `GHUSER` below), never `@me`, since `gh` may be logged into a private account. Run each search with that account's token, `GH_TOKEN=$(gh auth token --user GHUSER) gh search ...`, so private work repos are visible without switching the active account:
   - commits: `gh search commits --author=GHUSER --committer-date=YYYY-MM-DD --json repository,sha,commit`
   - PRs opened or updated: `gh search prs --author=GHUSER --updated=YYYY-MM-DD --json repository,number,title,updatedAt`
   - PRs reviewed: `gh search prs --reviewed-by=GHUSER --updated=YYYY-MM-DD --json repository,number,title,updatedAt`
   Commit times are good anchors. Repo names, branch names and commit messages often carry the issue key or point to the project. Skip the NOTES repo here, step 8 covers it. If `github` is unset or there's no token for it, skip GitHub and list it as missing.

Missing source? Skip it and list it in the heading. If past-chat tools are missing, add one line: enable Settings > "Search and reference chats".

Limits to state when relevant: incognito chats, Teams and phone calls leave no trace.

## Step 2: Build the timeline

One local-time timeline for the day.

- **Meetings**: accepted ones become blocks of scheduled length. Tentative or unanswered ones become "attended?" rows. Declined, lunch and personal events are skipped.
- **Chats**: one block each, placed at the end of its window (see Step 3).
- **Loose traces**: Jira changes, Slack and email not explained by a chat. Cluster traces within about 10 min on the same topic into one block.
- **De-duplicate**: a trace produced inside a chat (posted comment, sent draft) belongs to that chat and pins its time. A meeting discussed in a chat counts once, as the meeting.
- **Overlaps**: if the user did active work for another topic during a meeting, carve those minutes out to the active work's issue and give the meeting the rest. Same project, no carve-out. If the carve-out exceeds half the meeting, mark the meeting "attended?". The same minute is never logged twice.

## Step 3: Estimate

**Chat window**: sort the day's chats by last update. A chat's upper bound runs from the previous chat's last update to its own, narrowed by real timestamps inside it. Cut estimates that exceed the window unless chats clearly ran in parallel, and note it.

| Activity | Typical time |
|---|---|
| Collecting source material | 3 to 5 min |
| Reading an issue or requirement | 5 to 10 min |
| Reviewing a draft Claude wrote | 3 to 5 min per draft, once |
| Further revision round | 1 to 2 min |
| Quick reply or choice | 1 to 2 min |
| Reviewing a message or invite draft | 5 min |
| Setting up a meeting | 5 min |
| Reading meeting notes | 5 min |
| Loose Slack reply or Jira comment | 3 to 5 min |
| Loose email | 5 min |
| Issue created | 10 min |
| Status or field change only | 1 min |
| Meeting | scheduled length |

Count off-screen work a chat mentions ("I did the workshop", "attached the files").

## The NOTES repo

The NOTES repo (pen's "Which repo") holds the user's settings, project facts and notes, in Ord. Read it once per run, in Step 1, through the pen skill (layout in pen's "Notes in NOTES").

- **Access**: pen's `overview`, `read_md`, `query` and `search_md`. If pen isn't available, read NOTES through pen's git fallback. If that fails too, say so in one line, mark plans "plan ?", and continue without the project facts and the issue mapping.
Find everything by type, field and id as pen's "Notes in NOTES" says, never by file name.

- **User settings**: `^me`, read once (pen's "The user's settings").
- **Project facts**: each project is a `+project` node (`query("+project")`) carrying `key` (Jira project key), `planned` and optionally `start` and `end` (the plan, see the jira skill's "Planned time"). The project code may differ from the Jira key, so match on `key`.
- **Issue mapping**: the node `^issue-mapping` maps common tasks and meetings to Jira issues. It is the user's own routing, so it beats every other matching rule below.
- **Internal tickets**: the node `^internal-tickets` lists the internal tickets by kind of work, the defaults for AI tooling work, and tickets never to use.

## Step 4: Match blocks to issues

### Loggable issues

A client issue can take time only if **all** hold:

- assigned to the user, or unassigned,
- not an Epic (epics are context, use them to find the right child issue),
- not Done,
- the project still has room in its plan on the date (see below),
- not of a kind listed in `no-log` on `^me`.

Fetch candidates once per project the evidence points to, never across all of Jira:

```
project = KEY AND (assignee = currentUser() OR assignee is EMPTY)
AND issuetype != Epic AND statusCategory != Done
```

Fields: `summary,status,assignee,parent,timeestimate,timeoriginalestimate`.

### Matching, in order of confidence

0. **Issue mapping**: the block matches an entry under `^issue-mapping` (meeting title, recurring task). High. The target still has to pass the loggable checks, if it doesn't, flag it on the row.
1. **Key**: the block mentions the issue key (chat, commit, Slack, NOTES task, meeting title). High.
2. **Direct work**: the user changed or commented on the issue in that block. High.
3. **Epic or topic**: the block is about an epic or feature, pick the loggable child issue whose summary fits best. Medium, mark "?".
4. **Project only**: project is clear but no issue fits. Pick the loggable open issue that best covers general work for the project (meetings, coordination, design), never one of a `no-log` kind. If none fits, put the row in Unmatched and ask. Medium, mark "?".
5. **No match**: put the block in the "Unmatched" list. Do not invent a target.

Identify the project from issue keys, Slack channel, email recipients, attendee domains, meeting title or the `+project` node a NOTES entry sits under or the project tag it carries.

Client work always stays on a client issue, never on an internal one.

### Constraints check

For each proposed row:

- **Remaining estimate**: never cap or move time because of it. Prefer issues with remaining estimate when several fit, but log the full time on the best match. Only if a row takes a client issue more than 2 h past its remaining estimate, add a Checks line and an estimate notice (jira skill, "Estimate run out"). A smaller overrun, such as 30 min or 1 h on an issue at 0 h, gets no warning.
- **Plan**: the planned time is the `planned::` field, with optional `start::` and `end::`, on the project's `+project` node in NOTES (see "The NOTES repo"). Tempo Planning is never reachable. Read and apply it as the jira skill's "Planned time" says. Never compare one day against a `per day` or `per week` plan. For those, check only from the 16th of the month, comparing the month plan against the month so far (Step 1) + today's proposal. If over, keep the row whole, mark it "over plan" with how much, and ask for approval to log it among the Questions. Without approval, move the excess to Unmatched with "over plan". If the date is outside `start`–`end`, move it all to Unmatched with "outside plan dates". If `planned::` is a bare number, ask what it means before the plan check. If NOTES can't be reached or the project has no `planned::`, show "plan ?" on the row and continue, do not block.

### Internal work

Work that is not for a client goes to the issue the issue mapping names. If it has no entry, use `^internal-tickets` in NOTES (read only when a block is internal). If a block fits nothing there, propose the closest ticket with "?". If an internal ticket would get less than 30 min, fold it into the nearest related internal row rather than rounding it up. Tooling work done for one client's delivery goes to that client. Internal tickets are exempt from the remaining-estimate notice and the plan check, they usually have no estimate. They still must not be epics or Done.

## Step 5: Round and fill

- Fold time logging and other administration (including runs of this skill) into the day's other rows, spread over them by their share of the day. It never gets a row or ticket of its own.
- Sum blocks per issue, round each **issue total** up to the next 15 min step. Never round per block.
- Never log less than 30 min on an issue. Fold a total under 30 min into a related row on the same project or kind of work first. Only if there is none, round it up to 30 min.
- If rounding pushes the day more than 1 h over its length, or over at all when every other day this week is already over, trim the least-anchored rows first and say so.
- **Unaccounted** = day length minus (already logged + proposed). Show it as one row. Do not fill it on your own. Up to 1 h unaccounted is fine, under the same weekly rule as above.
- If the total is over the day length before rounding, recheck overlaps before showing anything.

## Step 6: Show the plan

Exactly this layout. Keep prose to a minimum.

**Worklog, Fri 23 Oct 2026, 8 h day, sources: chats 6, calendar, Jira, Slack, Gmail, NOTES**

Then the proposed logs and the week and month so far. If the Visualizer (`show_widget`) is available, render the preview widget: the template in `assets/time-log.template.html` with only its `DATA` filled, as [references/time-log-preview.md](references/time-log-preview.md) says. Otherwise write the same content as text, in the same order:

- Mapping review, client questions (1.5 h) - Product import mapping (ACME-142)
- Weekly sync (0.5 h) - Weekly sync (ACME-150)
- Team bi-weekly (0.75 h) - Internal meetings (INT-12)

Total to log: 2.75 h

- All projects - week 18.5 / 40 h - month 62 / 168 h
- ACME - week 12.5 / 10 h - month 39.5 / 44 h
- Internal - week 3 h - month 9 h

One log line per row: worklog comment, hours, issue summary, issue key. One project line per box: log / plan, or log alone without a plan. For a range, one widget or block per day, right above that day's Checks.

Already logged today: list or "none".
Unaccounted: x h y min.

**Checks** (one line per issue where it matters):
ACME-142: remaining 6 h → 4 h 30 min after logging. ACME plan 10h per week, October 44h, used 38h, after logging 39h 30m (shown from the 16th only).

**Evidence** (one row per block, unrounded):

| Block | Issue | Min | Basis |
|---|---|---|---|
| Chat: import mapping 08:50-10:05 | ACME-142 | 55 | key in chat |
| Slack #proj-acme 11:10-11:20 | ACME-142 | 10 | loose trace, confirm |
| Meeting: ACME weekly 10:00-10:30 | ACME-150 | 30 | issue mapping |

**Unmatched**: blocks with no loggable issue, with the reason (over plan, outside plan dates, no open issue, attended?).

**Questions**: only what blocks logging, at most two, use `ask_user_input_v0` when available. Typical: an unmatched block over 15 min, an "attended?" meeting, a row over the month plan. Everything marked "?" is a proposal the user can just accept.

End with: "Reply **log it** to log these, or correct any row."

**Thumbs in the widget**: thumbs up sends `use: <worklog comment>`, thumbs down sends `change: <worklog comment>`. On `use:`, keep that row as proposed and say so in one line; it is not a go-ahead to log. On `change:`, ask in one short question what to change on that row (time, issue or comment), then show the plan again with the change.

## Step 7: Log

Only after an explicit go-ahead. Corrections count as go-ahead only if the user also says to log.

Per row:

1. `jira_add_worklog` with `time_spent` (e.g. `1h 30m`), `started` at the first block's local start with offset (`2026-10-23T09:15:00.000+0300`), and the Work text as `comment`. Do not pass `remaining_estimate`, Jira reduces it automatically.
2. Status: if the issue is **New**, transition to To-do, then In progress. If it is **To-do**, transition to In progress. Use `jira_get_transitions` to find the transition ids. Other statuses stay as they are.

Worklog comments: write identifiers without underscores (the connector turns them into Markdown).

Then report in one short table: issue, time logged, new remaining estimate, status now. For each client issue now more than 2 h past its remaining estimate, propose the estimate notice from the jira skill and send it after the user's go-ahead. If anything failed, say which row and why. The connector cannot edit or delete worklogs, so for later corrections tell the user which entry to change by hand in Tempo.
