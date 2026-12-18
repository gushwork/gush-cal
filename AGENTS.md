# Agent Instructions

These instructions are mandatory for all agents and harnesses working in this repository.

## Required Reading

- Read `CONTEXT.md` for domain language before changing product behavior, data model, booking logic, availability logic, or user-facing terminology.
- Read `docs/CODEMAP.md` before searching for database code, route handlers, core booking logic, availability behavior, Google Calendar integration, or shared UI structure.
- When you need to find anything database-related, start with the Database sections in `docs/CODEMAP.md`.

## Code Navigation With graphify

This repo is indexed with [graphify](https://github.com/safishamsi/graphify), a knowledge graph of the codebase. Use it to find code and trace relationships before falling back to broad grep/glob searches.

- Setup (once per machine): `uv tool install graphifyy` (or `pipx install graphifyy`; Python 3.10+). The project integrations are committed, so nothing else is needed for Claude Code (`.claude/skills/graphify/`, `.claude/settings.json` hooks that call `graphify`), Cursor (`.cursor/rules/graphify.mdc`) or Antigravity (`.agents/rules/`, `.agents/workflows/`, `.agents/skills/graphify/`). Re-run `graphify claude install --project`, `graphify cursor install` or `graphify antigravity install` (plus `graphify install --project --platform antigravity`) only to refresh them. Antigravity's MCP server is per machine: see the snippet `graphify antigravity install` prints for `~/.gemini/antigravity/mcp_config.json`. Optionally `graphify hook install` to rebuild the graph on commit and branch checkout.
- `graphify-out/` is gitignored and local to each checkout. If `graphify-out/graph.json` is missing, build it with `/graphify .`; after pulling or switching branches, refresh with `graphify update .`. Code-only builds run offline and need no API key.
- Query before searching:
  - `graphify query "<question>"`: scoped subgraph for a plain-language question (e.g. "where is slot eligibility decided?").
  - `graphify path "<A>" "<B>"`: how two symbols or modules connect.
  - `graphify explain "<concept>"`: explain one node and its neighbours.
  - `graphify-out/GRAPH_REPORT.md`: highlights and community overview.
- The graph complements, not replaces, `CONTEXT.md` (domain language) and `docs/CODEMAP.md` (curated map). Verify graph answers against the source before editing, and if the graph looks stale, refresh it.

## UI Design

- Follow `.agents/skills/gushwork-ui-design/SKILL.md` (Gushwork tokens, cards, tables, badges) for any UI work, with `frontend-design` for composition. Both are tracked in `skills-lock.json`; restore or update them with `npx skills install` / `npx skills update`. Add skills with `npx skills add <owner/repo> --skill <name> -a claude-code -a cursor -a antigravity` so all three agents get them.
- Pages use the screen width: no narrow centered containers for app pages. Use `PageContainer` (120rem cap), grids that add columns as space grows, and side columns for secondary content rather than empty gutters. Keep form fields readable with field grids or `.settings-row`, not full-width inputs.
- Check phones too (360px and 390px): no page-level sideways scroll, stat strips stay three-up, and tables hide secondary columns below `sm`/`md` (folding key facts under the first cell) so actions stay on screen.

## Documentation Maintenance Rule

Whenever an agent changes app structure, database schema, routes, domain language, architecture, cross-cutting behavior, or important file locations, update the relevant documentation in the same change:

- `CONTEXT.md` for domain language and invariants.
- `docs/CODEMAP.md` for code navigation, database locations, route maps, and core flows.
- `AGENTS.md` for agent-wide process rules.

Keep documentation concise, factual, and aligned with the code as it exists after the change.

## Project Conventions

- Use domain terms consistently: Scheduler, Calendar, Member, Meeting.
- A Calendar is this app's scheduling configuration, not a Google Calendar.
- Scheduler OAuth is identity only; Google Calendar API access uses domain-wide delegation.
- Public booking uses guest policy; Scheduler/admin booking uses admin policy.
- Slot display and assignment must respect the slot engine invariants documented in `CONTEXT.md`.
- Pages must stay fast and hydration-safe: route `loading.tsx`/`error.tsx`, server-preloaded panel data (no mount fetches), nothing clock/locale/timezone-dependent rendered on the server. Follow `.agents/skills/page-loading-performance/SKILL.md` when adding or changing pages, panels, data fetching, or date/time UI.

## Verification

- Documentation-only changes do not require app tests unless they include executable examples or code changes.
- Code changes should run the closest relevant tests first, then broader suites when risk warrants it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
