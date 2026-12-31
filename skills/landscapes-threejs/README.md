# landscapes-threejs

A new Agent Skill for high-fidelity photorealistic-natural Three.js landscapes, with hybrid camera presets and a full reference, scaffolding, local-browser check, capture, and shipping workflow.

## Install

Copy this directory to an Agent Skills location. For OMP, the conventional destination is:

```text
~/.omp/agent/skills/landscapes-threejs/
```

Keep `SKILL.md`, `references/`, `scripts/`, and `templates/` together. Invoke resources as `skill://landscapes-threejs/...` where supported.

## Quick start

```bash
node <skill-dir>/scripts/new-landscape.mjs my-landscape
cd my-landscape
# Install the generated project's declared dependencies yourself.
pnpm install
pnpm dev
```

Collect references explicitly when needed:

```bash
node <skill-dir>/scripts/refs.mjs --plan refs-plan.json --out refs
```

Run a local browser check with an explicit trusted Playwright module:

```bash
node <skill-dir>/scripts/landscape-check.mjs \
  --url http://localhost:5173 \
  --refs refs \
  --out .landscapes-check \
  --playwright /absolute/trusted/path/to/playwright
```

Capture a built local page:

```bash
node <skill-dir>/scripts/capture.mjs \
  --html dist/index.html \
  --refs refs \
  --out stills \
  --playwright /absolute/trusted/path/to/playwright
```

`LANDSCAPES_PLAYWRIGHT` can replace `--playwright`. Browser targets are restricted to loopback HTTP(S) or project-contained files. No script installs dependencies automatically.

## Test

```bash
node --test tests/*.test.mjs
```

The browser smoke test is opt-in. Set `LANDSCAPES_PLAYWRIGHT` to a trusted Playwright module path and provide a compatible Chromium installation to run it.

## Safety

The package validates camera IDs, contains filesystem paths, rejects symlink escapes, validates reference downloads, restricts browser requests, and escapes dynamic report content. See `SKILL.md` and `UPSTREAM.md` for workflow and provenance.

## Attribution

The workflow was informed by `StarKnightt/world-taste` at commit `d135c01a4473f4c97d7e41be03204b9cba41eed0` (MIT). This package uses a new visual identity and hardened implementation. See `UPSTREAM.md`.
The package is licensed under the main repository's [Apache License 2.0](../../LICENSE).
