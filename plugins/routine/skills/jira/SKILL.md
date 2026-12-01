---
name: jira
description: Manage the user's Jira issues and time logging through the mcp-atlassian connector. Find the user's open work across ongoing projects, flag issues that need updating, add comments and worklogs, change statuses and check time against the planned time on the project in NOTES. Use this whenever the user asks "what are my Jira tasks", "what's open on project X", "log 1h on X", "comment on the ticket", "move it to in progress", "what needs updating", "how much time is left on project Y this week", or runs the start or end of day routine, even if Jira isn't named. For rebuilding and logging a whole day's time from chats, calendar and Slack, use the worklog skill, which follows the rules here.
---

# Jira

The user works on client projects in Jira Server with Tempo. This skill covers finding work, keeping issues current and logging time. It writes to a system clients are billed from, so every write waits for the user's go-ahead.

## Tools

Use the mcp-atlassian connector (load it with `tool_search` if deferred): `jira_search`, `jira_get_issue`, `jira_get_transitions`, `jira_transition_issue`, `jira_add_comment`, `jira_add_worklog`, `jira_get_worklog`, `jira_update_issue`. If it isn't connected in this session, say so in one line and stop. Don't fall back to guessing.

## Rules

These come from the user and hold in every action:

1. **Epics are context, not tasks.** Exclude `issuetype = Epic` from task lists. Use an issue's epic only to explain what it belongs to.
2. **The user's tasks are assigned to them or unassigned.** Search both, within their ongoing projects only.
3. **Remaining estimate never blocks a worklog.** Issues with remaining estimate are the ones to plan work on, but logging time on an issue with little or no remaining estimate is allowed. Log the full time, never cap it. Only when a log takes an issue more than 2 h past its remaining estimate, say so and propose an estimate notice (see "Estimate run out"). A smaller overrun, such as 30 min or 1 h, gets no warning. Internal tickets (INTERNAL*) usually have no estimate and no plan, and get no notice.
4. **The planned time in NOTES caps each project.** Each project's plan is on its `+project` node in NOTES (see "Planned time"). Logging that pushes a project over its plan needs the user's explicit approval: say how much over and ask before logging.
5. **Logging time on a New or To-do issue moves it forward.** After logging, if status is New, transition to To-do, then In progress. If To-do, transition to In progress. Read the available transitions with `jira_get_transitions` each time, since names differ between projects.
6. **Confirm before writing.** Show what will be logged, commented or transitioned, then wait for "yes", "log it" or similar. Batch confirmations: one table, one go-ahead.
7. **Absence comes from the calendar, not Jira.** Never read the absence ticket listed under `^internal-tickets` in NOTES (or search its worklogs) to find out when the user is away: it is too large. Look in Google Calendar for events titled as `leave` on `^me` in NOTES ("On leave" if unset), all-day or with a time, and treat those days or hours as leave.

## Ongoing projects and common tickets

The user keeps these in their NOTES repo. Read them through the pen skill before searching Jira (layout in pen's "Notes in NOTES"):

- **Ongoing projects:** the `+project` nodes with `status:: active`, wherever they sit. Take `key` (Jira project key) from each.
- **Common tickets:** the node `^issue-mapping` routes recurring tasks and meetings to issues. Other internal work goes to the internal tickets listed under `^internal-tickets`.

If a project has no `key` in NOTES, ask once, then have pen write it there. Don't keep projects, clients, Jira keys or ticket numbers inside this skill. They live in NOTES.

## Find my work

```
project in (KEYS) AND issuetype != Epic AND statusCategory != Done
AND (assignee = currentUser() OR assignee is EMPTY)
ORDER BY project, status, updated DESC
```

Request fields `summary,status,assignee,timeestimate,timeoriginalestimate,parent,customfield for epic link if present,updated,duedate`. Show one compact table grouped by project:

| Key | Summary | Status | Remaining | Note |
|---|---|---|---|---|

Mark unassigned issues "unassigned", and issues without remaining estimate "no estimate, not workable".

## What needs updating

Run this as part of the start or end of day, or when asked. Flag, don't fix:

- **In progress but untouched:** status In progress and `updated <= -5d`.
- **Logged on but not moved:** the user has worklogs on it (`worklogAuthor = currentUser()`) but status is still New or To-do.
- **Out of estimate:** open, the user's, and remaining estimate is 0 or empty. Propose an estimate notice (see "Estimate run out").
- **Overdue:** `duedate < now()` and not done.
- **Waiting on the user:** issues where someone else commented after their last activity (read the comments on the few candidates, not every issue).
- **No real description:** the description is empty, or holds only template boilerplate (headings or prompts such as "As a … I want …" or "Acceptance criteria" with nothing filled in). Request `description` for this check. Suggest a short description, two or three lines on what the issue covers and what done looks like, drafted from the summary, epic, comments and the project's NOTES.

List each with one line saying what update seems needed. Ask before changing anything.

## Log time

1. **Pick the ticket.** Client work goes to that client's ticket, never a ticket of a kind listed in `no-log` on `^me` in NOTES, which the user can't log on. Recurring work follows `^issue-mapping`, other internal work `^internal-tickets`, both in NOTES. If unsure, ask.
2. **Check the issue.** Compare the time to log with the remaining estimate. It never stops the log. If the log goes more than 2 h past the remaining estimate, note it on the row and propose an estimate notice. Otherwise say nothing.
3. **Check the plan**, as "Planned time" says: for `per day` and `per week` plans only from the 16th of the month, against the whole month. Sum the user's worklogs on the project over the period, e.g.
   `project = KEY AND worklogAuthor = currentUser() AND worklogDate >= startOfMonth()`, summed as "Summing worklogs" says. Show "logged / planned" with the period, e.g. "38h / 42h in November".
4. **Fill in time and start yourself.** Never ask the user for a start time or a duration. Take them from what the user said ("this morning", "2h on the mapping"), the calendar, commits, chats or NOTES. With no hint, start is now (from `user_time_v0`) and the time is the 30 minute minimum. The user corrects the row if it's wrong.
5. **Show and confirm.** One row per worklog: key, time, start, comment, then the status change it will trigger under rule 5.
6. **Write.** `jira_add_worklog` with `time_spent` in Jira format (`1h 30m`), `started` as local time with offset (get it from `user_time_v0`, e.g. `2026-10-22T09:00:00.000+0200`), and the comment. Avoid underscores in comments, the connector mangles them. Then apply rule 5 transitions.
7. **Report** what was written in a short table. The connector can't edit or delete worklogs, so tell the user which entry to fix by hand if a number was wrong.

Round each ticket's total for the day up to the next 15 minutes, and never log less than 30 minutes on a ticket. Time logging and administration have no ticket of their own, they are baked into the tickets the day's work went to.

## Summing worklogs

To sum the user's time over a period, use one `jira_search` with fields `project,worklog` and the JQL for the period, covering every project at once (`project in (KEYS) AND worklogAuthor = currentUser() AND worklogDate >= "FROM" AND worklogDate <= "TO"`). Each issue's `worklog` field holds its **oldest** 20 entries plus `total`. Keep only the user's entries with `started` inside the period and sum `timeSpentSeconds` per project. If `total` is 20 or less, the field is complete and needs no further call. If it is larger, the recent entries are missing: call `jira_get_worklog` for that issue only. Don't call it per issue otherwise.

Shared internal tickets (INTERNAL*) hold hundreds of worklogs from everyone, so the field never has the user's recent time on them. Keep them out of plan sums: they have no plan, so search only the planned client projects' keys. Where their time is needed (the day's "already logged"), call `jira_get_worklog` for those few issues.

## Planned time

The plan for each project is on its `+project` node in NOTES, read through pen. Tempo Planning is never reachable, so don't look for it or ask for it there. Find the node whose `key::` is the Jira project key (pen's `search_md` for `+project`) and read:

- `planned::`: an amount in `h` and/or `m`, then a period:
  - `2h per day`: each working day (Monday to Friday).
  - `10h per week`: each ISO week.
  - `20h total`: the whole project, from `start` to `end`.
- `start::`, `end::` (optional, `YYYY-MM-DD`, both inclusive): when the plan applies. Without `start` the plan has always applied. Without `end` it has no end date.

Never judge a single day's logging against a `per day` or `per week` plan. Judge it against the month:

- **Month plan**: `per day` times the working days in the calendar month, `per week` times the working days divided by 5. Count only working days inside `start`–`end`.
- **When**: only from the 16th of the month. Before that, skip the plan check for these plans (still flag "outside plan dates").
- **Room left** on a date: the month plan minus what the user has logged on the project from the first of the month (or `start`) up to the date (`project = KEY AND worklogAuthor = currentUser() AND worklogDate >= startOfMonth()`, summed as "Summing worklogs" says).

For `total` the room left is the planned amount minus what the user has logged from `start` (or ever) up to the date (`project = KEY AND worklogAuthor = currentUser() AND worklogDate >= "START"`). A date before `start` or after `end` has no room: flag the time as "outside plan dates".

- A bare number such as `planned:: 120` has no unit or period. Don't guess. Ask once what it means, use the answer, and have pen rewrite the field in the form above.
- If the user gives a different plan in the conversation, use it for this run and offer to have pen update `planned::`.
- If the project has no `planned::`, or NOTES can't be reached, show "plan ?" and still log once the user confirms. Never invent a plan.

## Estimate run out

When a worklog takes a client issue more than 2 h past its remaining estimate, tell the people who can raise it. A smaller overrun gets no notice. The notice never holds back the worklog:

1. **Recipient.** Read `notify::` on the project in NOTES through pen: a Slack user (`@name`) or channel (`#channel`). If it's missing, ask once and have pen write it there.
2. **Draft** one short Slack message in the user's voice, in the language the project uses: issue key and summary, time spent against the original estimate, what work is still to come, and the ask (raise the estimate or point to another issue). One message per recipient, listing every issue that ran out.
3. **Confirm, then send** with the Slack connector. If Slack isn't connected, show the draft so the user can paste it.

Don't send the same notice twice for an issue. Search the channel or DM for the issue key first.

## Comments and status changes

- **Comment:** `jira_add_comment`. Draft it in the user's voice, short, in the language the ticket uses. Show the draft, post after go-ahead.
- **Description:** `jira_update_issue` with the `description` field. Keep it short, in the ticket's language, and replace boilerplate rather than adding below it. Show the draft, write after go-ahead.
- **Status:** `jira_get_transitions`, pick the transition matching what the user asked, `jira_transition_issue`. If the target status needs fields (resolution, comment), ask for them.
- **Assign to the user:** when the user starts on an unassigned issue, offer to assign it to them with `jira_update_issue`.

## Start and end of day

- **Start of day:** run Find my work and What needs updating, and return the workable issues for today alongside the other routine sources.
- **End of day:** the daily skill runs worklog, which rebuilds the day and logs by the rules here. Then apply the remaining status changes and list issues the user touched today so they can mark any done.
