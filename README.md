# claude

Pontus Sundén's Claude Code plugins, published as the `pontus` plugin marketplace.

## Plugins

- **routine**: the project working routine. `daily` (start and end of day), `worklog` (rebuild and log the day's time), `jira`, `pen` (notes in the NOTES repo), `ord` (the Ord note format) and `proj` (how projects are organised).
- **pxm**: product information (PX/PXM/PIM) consulting. `abilities` (discovery analysis and the ability model), `data-audit` (profiling client exports), `data-model` (designing the product data model) and `discovery-report` (writing the discovery report).

## For PIM colleagues

`pxm` is meant to be shared. You need read access to this repo, then install only `pxm`:

```bash
claude plugin marketplace add psu-vaimo/claude
claude plugin install pxm@pontus
```

`routine` is Pontus' personal routine and depends on his NOTES repo, so skip it. The `pxm` skills work on their own. The discovery report template is partner-neutral: `<partner>` in the standing text is the company delivering the Discovery.

Feedback on any `pxm` skill, and on the ability model in particular, goes to Pontus Sundén.

## Install

```bash
claude plugin marketplace add psu-vaimo/claude
claude plugin install routine@pontus
claude plugin install pxm@pontus
```

Skills are then available as `/routine:daily`, `/pxm:data-audit` and so on. Update with:

```bash
claude plugin marketplace update pontus
claude plugin update routine@pontus
claude plugin update pxm@pontus
```

New skills and changes take effect in the next session.
