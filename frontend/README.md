# landscapes — frontend

The gallery: local LLMs build three.js worlds from one shared prompt (same harness, same skill), and each result gets a page with its video, figures and final report.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Dev server (`ng serve`). Needs `generated/catalog.json`: run `npm run content:build` once first. |
| `npm run build:site` | `content:build`, then the prerendered build in `dist/frontend/browser` (served by `landscapes/site.py`). |
| `npm test -- --watch=false` | Angular unit tests. |
| `npm run test:scripts` | Content-script tests (and build-output checks, after a build). |
| `npm run content:sync -- [--force] <sessionId…>` | Reads sessions from Langfuse into `content/worlds/`. No IDs: re-syncs every world. Never deletes or shrinks a stored world, so Langfuse can be cleaned: a session that is gone keeps its record, and one with fewer calls than stored is kept unless `--force`. `--omp <file>` (one session): adds the turns Langfuse missed (at the start, middle or end) from the run's omp session log. |
| `npm run add-world -- --dir <run> --session <id>` | Copies a run's world, stills, poster and video into `public/worlds/<id>/`. |
| `npm run content:build` | Builds `generated/catalog.json` and one `generated/timelines/<sessionId>.json` per world (served at `/timelines/`, loaded when the Timeline panel opens); fails on missing media or unknown models/scenes. |

## Adding a run

The maintainer shares each finished run as a raw project directory (one with `dist/index.html`, `stills/`, `README.md`).

1. **Find its session.** Use the `omp-session-…_<sessionId>.html` export when present; otherwise match the run's commit or build time against Langfuse session times. Only the latest run per model per scene is listed; an earlier run of the same model and scene is dropped with a warning.
2. **Sync it from Langfuse:**
   ```sh
   set -a; . ~/.omp/agent/.env; set +a
   npm run content:sync -- <sessionId>
   ```
   An unknown scene fails with the prompt's first lines: add the scene to `content/scenes.json` (its `fingerprint` is in the error). An unknown model fails too: add it to `content/models.json`.
   A session that started without a `WORLD:` block (e.g. `/skill:world-taste "<one-line brief>"`, the model declaring the block itself) fails with "no world skill prompt": give the scene `skill` and `prompt` (the declared block, which is also the prompt to hand the next models) and list the session in its `sessions`; `fingerprint` is `sceneFingerprint(skill, prompt)`.
   Langfuse recorded no model name for a session: list the session in its model's `sessions` in `content/models.json`.
   Langfuse missed part of a run (the record starts after, or stops before, the run did; compare with the omp log's turns): add `--omp <omp session .jsonl>` (one session only; the log is under `~/.omp/agent/sessions/<run dir>/`), which adds every turn of the log that matches no Langfuse call.
   Read the new `content/worlds/<sessionId>.json`: `reportMarkdown` must be the model's final report.
3. **Copy its files:**
   ```sh
   npm run add-world -- --dir ~/Downloads/test-N/<project> --session <sessionId>
   ```
   Options: `--title "<title>"` (default: the README's first heading), `--stills <dir>` (stills elsewhere; `s-*.png` are used when present), `--capture` (take the stills from the live world, one per camera, instead of `stills/`; use it when the run's images are references rather than captures), `--record` (record a fresh 32 s director-mode video even when the run has one), `--headed` (record in a visible browser if headless gets no WebGPU).
   Without a video in the run, one is recorded in Chromium with WebGPU; recording fails if the first frame is black.
4. **Build and check:** `npm run build:site && npm run test:scripts && npm test -- --watch=false`, then look at the pages (`uv run uvicorn landscapes.main:app` from the repo root, with `SITE_DIRECTORY=frontend/dist/frontend/browser DEVELOPING=1`).
5. **Review and commit** `content/` and `public/worlds/<sessionId>/` (agents do not commit).

Search pages need no extra step: every page's title, description and
structured data (`src/app/seo/seo-text.ts`, `src/app/seo/structured-data.ts`), and `sitemap.xml` / `robots.txt`
(`scripts/postbuild.ts`) all follow from the catalog. To change the wording for every scene and world at once, edit
`seo-text.ts`.
