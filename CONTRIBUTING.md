# Contributing to Orchestration Atlas

Thanks for helping keep the index useful. Adding a tool, fixing a description, and reporting a dead or wrong entry are all welcome.

## What qualifies

A tool belongs here if it **runs, coordinates, or loops AI agents**: parallel coding-agent managers, multi-agent swarms, loop runners, task runners, orchestration infrastructure, or personal assistants that run agents. General LLM wrappers and single chat apps do not qualify.

- **Open source or source-available:** the GitHub repository needs **at least 10 stars**.
- **Commercial tools are welcome too.** They go in [COMMERCIAL.md](COMMERCIAL.md) and need a public pricing or plans page.
- Say in the pull request whether you maintain or work on the tool. That is fine, we just want to know.

The 10-star minimum is a review rule: nothing checks it automatically yet, so please check it yourself before you open the PR.

## Add an open-source or source-available tool

Edit **`data/projects.json`** and append an object to `projects`:

```json
{
  "repo": "owner/name",
  "name": "Example Agent Runner",
  "category": "terminal",
  "origin": "discovered",
  "description": "Runs several coding agents in parallel tmux panes.",
  "how_found": "Submitted by pull request"
}
```

- `repo` is `owner/name` on GitHub. It must not already be in the file.
- `category` is one of: `terminal`, `desktop`, `swarms`, `loops`, `tasks`, `infra`, `assistants`, `adjacent`. Pick where the tool's centre of gravity is. `resting` is set by maintainers for projects that went quiet.
- `origin` is `discovered` for submissions.
- `description` is one plain sentence in the style of the existing entries: what it does and which agents it supports, no marketing words.

Do **not** edit `README.md`, `catalog.html`, `data/projects.csv`, `assets/activity.svg`, or `data/metrics.json`. They are generated, and the repository rebuilds them after a merge. Metrics for a new entry arrive in the next daily refresh.

## Add a commercial tool

Edit **`COMMERCIAL.md`**. Add one line under the section that fits (session managers and workspaces, coding agents and development tools, or cloud agents and team platforms), and raise the number in the "**N candidates reviewed on …**" line by one:

```markdown
- **[ExampleCo](https://example.com/)** — Run agents in parallel workspaces and review their changes together. [Free and Pro](https://example.com/pricing)
```

The first link is the product, the second link is the public pricing or plans page. Both must be HTTPS. Describe what the product does, as documented by the vendor.

## Check your change locally

You need Python 3 and no network access:

```sh
python3 scripts/update.py --check
python3 -m unittest scripts.test_catalog_guide scripts.test_automation
```

`--check` fails on a bad category, a duplicate repo, an empty field, or a mismatched commercial count. You do not need to regenerate the README or the site. If you want to preview them anyway, run `python3 scripts/update.py --render-only` and do not commit the generated files.

## Corrections and removals

Wrong category, outdated description, a project that moved, was archived or went closed-source, or a tool that does not meet the rules above: open a pull request or an issue with the repo link and what is wrong. Removals do not need to be justified at length.

## Licensing

By contributing you agree that your contribution is licensed under the repository's licenses: [MIT](LICENSE) for code and [CC BY 4.0](LICENSE-DATA) for data.
