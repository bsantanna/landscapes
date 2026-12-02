# Landscapes

Visually stunning 3D landscapes.

Built on [Agent-Lab](https://github.com/btech-software/agent-lab) (`btech-agent-lab`).

## Quickstart

```bash
uv lock            # required once before docker builds (uv sync --frozen needs it)
uv sync --group dev --group test
cp .env.example .env

make lint
make test_unit     # no-container smoke tests: app boots, examples registered
make test_integration  # needs Docker: real Postgres, Redis, and Vault via testcontainers
```

Run locally (needs Postgres, Redis, and Vault reachable per `config-dev.yml`):

```bash
DEVELOPING=1 uv run uvicorn landscapes.main:app --reload
```

Or run the full stack in containers:

```bash
docker compose up --build -d
curl http://localhost:18000/status/liveness
```


## Static site

The app serves the static build of `frontend/` at `/`, mounted after the API
so API routes take precedence. Missing pages get a real 404, and API clients
get a JSON 404.

```bash
cd frontend && npm ci && npm run build:site   # -> frontend/dist/frontend/browser
```

Override the build location with `SITE_DIRECTORY`. The Docker image builds the
site in a Node stage and sets `SITE_DIRECTORY=/app/site`.

## Project layout

- `landscapes/main.py` — the composition root: `create_app()` scans only this
  project's packages, so none of Agent-Lab's built-in agents/tools are exposed.
  Add `"agent_lab.services.agent_types"` / `"agent_lab.interface.mcp"` to
  `scan_packages` to opt back in.
- `landscapes/core/container.py` — add your own dependency-injection providers
  here; reference them from agents via `extra_deps`.
- `landscapes/agents/` — one example echo agent (`@discoverable_agent`) and a
  single-node ReAct workflow agent whose checkpointed state stores a
  chain-of-thought per turn.
- `landscapes/mcp/` — one example MCP tool and prompt, exposed at `/mcp`.
- `landscapes/site.py` — serves the static site build next to the API.


## Prompt templates

Agent prompts stored in agent settings are Jinja2 templates rendered at
runtime, e.g. `Today is {{ CURRENT_TIME }}.` — see
`agents/react_agent/default_execution_system_prompt.txt`.




## Releases

`.github/workflows/release.yml` runs [python-semantic-release](https://python-semantic-release.readthedocs.io/)
after each successful CI run on `main`: commit messages following
[Conventional Commits](https://www.conventionalcommits.org/) drive the version
bump, and every version-bearing file listed in `[tool.semantic_release]`
`version_variables` (in `pyproject.toml`) is updated in the release commit.

Setup: add a `GH_TOKEN` repository secret — a personal access token with push
access to `main` — so the release commit and tag can be pushed back and
trigger downstream workflows.
After each release, `docker-image.yml` builds a multi-arch image, pushes it to
`ghcr.io/bsantanna/landscapes`, and signs it with cosign.


## AKS + GitOps deployment

`terraform/aks/` provisions an AKS cluster (with Azure Key Vault-backed Vault
auto-unseal), installs Flux, and syncs the `gitops/` manifests: traefik,
cert-manager, CloudNativePG, Redis, Vault, an OpenTelemetry collector, and this
app — deployed from `ghcr.io/bsantanna/landscapes`, served over HTTPS at the
configured `app_hostname` (with a headless-Chrome CDP sidecar for browser
agents), and configured entirely from Vault via its ServiceAccount. Plain HTTP
redirects to HTTPS. Vault
initialization is automated; the root token lands in the Azure Key Vault. See
[docs/one-time-setup.md](docs/one-time-setup.md) for the bootstrap steps.
