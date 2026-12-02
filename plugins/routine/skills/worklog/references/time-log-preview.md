# Time log preview

The widget in [../assets/time-log.template.html](../assets/time-log.template.html) shows the proposed worklogs and how the week and month stand, per project and in all. It renders everything from one `DATA` object.

Render it with the Visualizer (`show_widget`): pass the template exactly as it is, with only the `DATA` object replaced. Don't restyle it or add anything around it. If the Visualizer isn't available, write the text fallback below instead.

All hours are decimal numbers (2.5, not "2h 30m"), the rounded figures from Step 5. Leave a field out or set it to `null` to hide it. Text is escaped by the template, so Jira text goes in as is. Long text ends with an ellipsis, the full text shows on hover.

## Log entries: `DATA.logs[]`, one per proposed row

In the order of the Step 6 table.

| Field | Type | Shown as | Source |
|---|---|---|---|
| `id` | string | not shown, matches a thumbs click to the row | running number, 1 up |
| `text` | string | log text, row 1 left | the row's Work (worklog comment) |
| `hours` | number | duration, row 2 left | the row's Time |
| `issue.key` | string | issue key, row 2 right | Jira issue key |
| `issue.summary` | string | issue summary, row 1 right, in the issue type colour | Jira `summary` |
| `issue.type` | string | colour: Task blue, Story green, Bug red, Sub-task purple, any other type its own colour from a fixed set. Without a type, the colour follows the project key | Jira `issuetype.name`, always pass it |
| `issue.url` | string | link on the key | `https://<site>/browse/<key>`, site from the Jira connector |
| `issue.estimate` | number | `y` in "left: x/y h". Hides the "left" part when missing | `timeoriginalestimate` / 3600. Leave out for internal tickets without an estimate |
| `issue.remaining` | number | `x` in "left: x/y h", remaining after this log | `timeestimate` / 3600 minus `hours`. Can go negative |

## All projects box: `DATA.total`

| Field | Type | Shown as | Source |
|---|---|---|---|
| `week` | number | Week, log | the user's worklogs Monday to the date, all projects and internal tickets, plus every row in this preview |
| `month` | number | Month, log | same, from the first of the month |
| `weekCapacity` | number | Week, tot | working days (Monday to Friday) in the ISO week times `day` on `^me` (8 h if unset) |
| `monthCapacity` | number | Month, tot | working days in the calendar month times the same day length |

## Project boxes: `DATA.projects[]`

One per client project that has a row in this preview or time this week, ordered by `week` descending, then one last box with key `"Internal"` for all internal tickets together, whatever Jira project they are in. Internal tickets are those in `^internal-tickets` or the issue mapping's internal entries, and any ticket in a project with no `+project` node in NOTES. Leave the Internal box out when it has no time this week or month.

| Field | Type | Shown as | Source |
|---|---|---|---|
| `key` | string | box heading | Jira project key (the `key::` on the `+project` node), or `Internal` |
| `week` | number | Week, log | the user's worklogs on the project Monday to the date, plus this preview's rows on it |
| `month` | number | Month, log | same, from the first of the month |
| `weekPlan` | number | Week, plan | from `planned::`: `per day` times the working days in the week, `per week` as is, both counted only inside `start`–`end`. `null` for `total` plans, no plan and Internal |
| `monthPlan` | number | Month, plan | the month plan from the jira skill's "Planned time". `null` for `total` plans, no plan and Internal |

## Example

```js
const DATA = {
  logs: [
    { id: "1", text: "Mapped ETIM classes to product families", hours: 2.5,
      issue: { key: "ESSPIMIMPL-123", summary: "Product family structure", type: "Task",
               url: "https://<site>/browse/ESSPIMIMPL-123", remaining: 3.5, estimate: 8 } }
  ],
  total: { week: 18.5, month: 5.75, weekCapacity: 40, monthCapacity: 168 },
  projects: [
    { key: "ESSPIMIMPL", week: 12.5, month: 4.25, weekPlan: 16, monthPlan: 64 },
    { key: "Internal", week: 3, month: 1.5, weekPlan: null, monthPlan: null }
  ]
};
```

A box whose `weekPlan` and `monthPlan` are both `null`, such as Internal, has no plan column.

## Thumbs

Each row has thumbs up and down, stacked beside it. Pressing one sends a chat message through the Visualizer's `sendPrompt`: thumbs up sends `use: <text>`, thumbs down sends `change: <text>`, where `<text>` is the row's `text`. Pressing a pressed thumb again only clears it and sends nothing. SKILL.md Step 6 says how to answer each.

## Text fallback

Without the Visualizer, write the same content as text, as SKILL.md Step 6 shows: one line per log, `text (hours h) - summary (key)`, then one line per box, `key - week log / plan h - month log / plan h` (log alone where the plan is `null`), starting with All projects (log / tot) and ending with Internal.
