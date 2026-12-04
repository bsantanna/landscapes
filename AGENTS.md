# AGENTS.md

This file is the vendor-neutral coordination contract for AI tooling in this repository.

## Source of Truth

This file is the canonical, vendor-neutral source of truth for shared behavior, domain knowledge, and coordination policy in this repository.

Vendor- and scope-specific files are adapters derived from it, never the source of truth. Adapters: `.claude/CLAUDE.md` (Claude Code). Planned: `frontend/AGENTS.md` (scoped to `frontend/`). List each new adapter here when it is added, and state that it MUST defer to this file.

Adapters MUST NOT redefine shared rules. Tool-local files such as `.claude/settings.local.json` are not part of the shared contract.

## Cross-Tool Rules

- Keep shared behavior and domain knowledge in this file. Adapters reference it; they do not restate it.
- Treat vendor-specific directories such as `.claude/` as generated or adapter layers.
- Use progressive context loading. Do not preload every skill or specialty document by default.
- If the user uses slash-like syntax such as `/frontend` or `/platform`, interpret that as an intent to activate the corresponding scope, even if the current CLI does not support custom slash commands natively.
- Prefer the active tool's native mechanisms for scoped instructions, custom agents, prompts, or subagents instead of forcing another vendor's UX model.

## Subagent Orchestration

Cap concurrent subagents at **4 per fan-out wave**. This is a hard limit, counted across nested subagents; excess work MUST queue into a later wave instead of raising the cap.

Rationale: beyond four parallel workers, slices stop being independently verifiable — merge conflicts, duplicated context, and review load grow faster than throughput.

Rules:

- Spawn only for genuinely independent slices: disjoint files, no shared mutable state, no sequential dependency. A shared prerequisite MUST be resolved inline or split into sequenced waves.
- Prefer 2-3 subagents. Do the work in-session when it is single-file, trivial, or needs conversation context the subagent cannot see.
- NEVER fan out for exploration that one or two reads can answer.
- Assign one integration owner per shared file. Sibling subagents MUST NOT edit the same file.
- Give every subagent its complete slice: target files, interfaces, constraints, and acceptance check. Subagents do not inherit this conversation.
- Dispatch all independent tasks in one batch; NEVER spawn-wait-spawn.
- Collect results once. NEVER poll.
- A subagent MAY spawn its own workers only when its slice requires it; nested fan-out counts against the same cap of 4.
- Run build, lint, and tests once after the wave, not per subagent.
- If a tool exposes a max-concurrency setting, set it to 4. If it does not, enforce the cap by dispatching in waves.

## Reference Implementations

Adapters MUST read this file first and defer to it, using the adapter that matches the current tool or scope for tool-specific mechanics only. Claude Code: read `AGENTS.md`, then `.claude/CLAUDE.md` for Claude Code mechanics. When another adapter is added, list it here with its read order.

## Adapter Policy

- Root `AGENTS.md` is canonical. Adapters are derived from it and MUST reference it rather than restating shared rules.
- Tool-specific behavior belongs in the matching adapter file or directory, limited to mechanics, defaults, and native surface mapping.
- If a tool cannot support a feature directly, approximate it with the closest native mechanism instead of copying another vendor's surface API.
- After updating shared intent in this file, propagate the change to every adapter that depends on it.
- Precedence on conflict: direct user instructions override this file; this file overrides adapter files. An adapter MAY add tool-specific mechanics but MUST NOT relax the cap of 4 or contradict the cross-tool rules.

## Commits

Coding agents MUST NOT commit to this repository. Maintainers run `git commit` manually, as a form of peer code review: they review every change before it enters history. Leave your changes in the working tree, and when you finish, say which files you changed.

## Project Overview

Landscapes is a gallery of three.js scenes: visually stunning 3D landscapes. The scenes are produced outside this repository and are added here as content; this repository builds, serves, and deploys the gallery. It is a Python 3.12 FastAPI application built on the `btech-agent-lab` package, with GitOps-driven infrastructure.

In place today:

- `landscapes/main.py` builds the app through `agent_lab.create_app` with a project-specific `Container` (`landscapes/core/container.py`) and an explicit `scan_packages` list limited to `landscapes.agents` and `landscapes.mcp`; adding framework built-ins back is an explicit opt-in.
- `landscapes/agents/` and `landscapes/mcp/` hold the scaffold's example agents, MCP tool, and prompt.
- `landscapes/site.py`: serves the static build of `frontend/` from the app, mounted after the API so the API takes precedence. The build directory comes from `SITE_DIRECTORY` (default `frontend/dist/frontend/browser`).
- `docker/app/Dockerfile` has a Node site stage that builds `frontend/` (`npm run build:site`) into the image.
- `terraform/aks/` and `gitops/` provision the AKS cluster and reconcile cluster state from git, including an OpenTelemetry collector that exports to Azure Monitor and Elastic APM; the manual apply order and prerequisites are in `docs/one-time-setup.md`.
- CI runs lint, unit tests, and testcontainers-based integration tests; python-semantic-release cuts releases from Conventional Commits, and a signed multi-arch image is published to `ghcr.io/bsantanna/landscapes`.
- Runtime configuration is read from `config-*.yml`; secrets are Vault-loaded, never committed.

- `frontend/`: the gallery, an Angular SPA prerendered with `@angular/ssr` (`outputMode: "static"`), English only, strings marked with `@angular/localize`. Three page types: `/` (scenes), `/scenes/<scene>/` (banner and model gallery), `/scenes/<scene>/<model>/` (one world: video, figures, final report, adjustments). The live world opens in a new tab from `/worlds/<sessionId>/world/index.html`.
- Content, as committed files (Langfuse is the source of truth; its data is extracted once and stored as static JSON):
  - `frontend/content/scenes.json` and `models.json`: curated; a scene is identified by the fingerprint of its skill and prompt.
  - `frontend/content/worlds/<sessionId>.json`: written by `npm run content:sync -- <sessionId…>` from Langfuse (project llm-gw-eu, key from `~/.omp/agent/.env`). Every published text passes through `scripts/lib/clean.ts` (home paths, local servers, internal hosts, PIDs, secrets, e-mails), and the sync fails if `findLeaks` still finds anything. The committed records are the archive: Langfuse is cleaned from time to time, so the sync never deletes or shrinks a stored world (a session gone from Langfuse keeps its record; fewer calls than stored is kept unless `--force`).
  - `frontend/public/worlds/<sessionId>/`: the world, stills, poster and video, copied from a run directory by `npm run add-world`.
  - `npm run content:build` joins them into `frontend/generated/catalog.json` plus per-world `generated/timelines/*.json` (git-ignored); `build:site` runs it first.
  The intake steps are in `frontend/README.md`.

Planned, not yet in the repository: cookie consent and further locales. The static site copies the setup of the sibling Agent-Lab Platform project as a pattern, but Landscapes is its own product: do not carry over that project's content, docs sync, search, terms copy, or branding.

Update this overview as each planned part lands.

## Behavioral Guidelines

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

### 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
