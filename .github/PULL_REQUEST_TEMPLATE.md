## Add a tool

**Name:**
**Link:** (GitHub repo, or the website for commercial tools)
**Type:** Open source / Source-available / Commercial
**Category:** (open source and source-available: one id from the list below. Commercial: the section of COMMERCIAL.md)
**One-line description:** (plain English, say what it does and which agents it supports, no marketing)

Categories: `terminal` (parallel coding agents in a terminal), `desktop` (desktop or web UI for coding agents), `swarms` (teams of agents), `loops` (loop runners), `tasks` (autonomous task runners), `infra` (infrastructure and primitives), `assistants` (personal assistants), `adjacent` (general-purpose agent SDKs), `resting` (maintainers only).

## Where I edited

- Open source or source-available: new entry in `data/projects.json` (not `README.md`, `data/projects.csv` or `catalog.html`, which are generated).
- Commercial: new line in `COMMERCIAL.md`, and the count in the "N candidates reviewed" line goes up by one.

## Checklist

- [ ] Open source or source-available: the repo has at least 10 GitHub stars
- [ ] Commercial: there is a public pricing or plans page, linked as the second link
- [ ] It runs, coordinates, or loops AI agents (not a general LLM wrapper)
- [ ] It is not already listed (I searched the [directory](https://erson.github.io/orchestration-atlas/#directory) and `data/projects.csv`)
- [ ] `python3 scripts/update.py --check` passes
- [ ] I am the maintainer of, or affiliated with, this tool: yes / no
