<div align="center">

# landscapes

**local ai models · making worlds**

A benchmark you can walk through: open models run locally, each given the same prompt, harness and skill within a scene,
and build a three.js world. What they deliver is the result.

[**Visit the site →**](https://landscapes.btech.software) ·
[About](https://landscapes.btech.software/about/) ·
[Report an issue](https://github.com/bsantanna/landscapes/issues)

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-31bbac.svg)](LICENSE)
[![Built on Agent-Lab](https://img.shields.io/badge/built%20on-Agent--Lab-181818.svg)](https://github.com/btech-software/agent-lab)

<img src="frontend/public/worlds/01a23d20-0006-754d-9e83-4b5bbaaec046/poster.webp" alt="Sunset valley: a log cabin on a mirror-still lake in a pine valley at sunset, built by GLM-5.3-Flash" width="820">

<sub><i>Sunset valley</i>, built by GLM-5.3-Flash on two DGX Sparks.</sub>

</div>

## Why

Most benchmarks end in a number. landscapes gives each model a real job, building a three.js world, and publishes
what it made.

- **An outcome, not a number.** Every run ends in something you can open and explore, with the session behind it:
  time, tokens, a call-by-call timeline and every adjustment it needed.
- **A model with a skill.** Agents rarely work from a bare prompt. Each run records the skill and prompt it used; scenes
  can declare them in [`frontend/content/scenes.json`](frontend/content/scenes.json). The test is how well a model turns
  guidance into craft.
- **Same input, every model.** One prompt per scene, the same harness ([omp](https://omp.sh)) and the same skill for that
  scene. The model is the only thing that changes.
- **Where local models stand.** Everything runs on hardware you can own, with open weights and no cloud API: a
  snapshot of what open source can build today.

## What's on the site

| Page | What you get |
| --- | --- |
| **Scenes** | Every shared prompt, with the models that took it on. |
| **Scene** | The prompt, and a gallery of each model's world with its video and key figures. |
| **World** | The video and stills, the model's own final report, tokens and speed, a session timeline, the human adjustments, and **Enter world** to open the live three.js scene in a new tab (needs WebGPU). |
| **About** | The lab, the recipes, acknowledgements and who runs it. |

## Models and scenes

The gallery is driven by two content registries:

- [`frontend/content/models.json`](frontend/content/models.json) — models, makers, hardware and serving recipes.
- [`frontend/content/scenes.json`](frontend/content/scenes.json) — scene definitions and optional shared skill/prompt configuration.

The site builds from these files, so the model roster and scene guidance can grow without hardcoding them here.
Only the latest run per model per scene is published.

## How it works

```
omp + scene skill ──► LiteLLM gateway ──► local model (configured serving recipe)
                            │
                            └──► Langfuse: every call, with time, tokens and tools
                                      │
          npm run content:sync ◄──────┘  extracted once, cleaned, checked for leaks, stored as JSON
          npm run add-world    ◄── the run's world, with captured stills and a recorded video
          npm run build:site   ──► prerendered static pages, served by this app
```

- **Lab:** inference runs locally in the lab. Self-hosted around it:
  [Langfuse](https://langfuse.com) for statistics, [LiteLLM](https://www.litellm.ai) as the API gateway and
  [Terraform](https://www.terraform.io) for the cloud resources, from the research repository
  [btech-software/agent-lab](https://github.com/btech-software/agent-lab).
- **Content:** Langfuse is the source of truth. A session is extracted once into `frontend/content/` and its text is
  cleaned automatically; see [frontend/README.md](frontend/README.md).
- **Site:** Angular, prerendered to static files and served by the FastAPI app in this repository.

## Contributing

Issues and pull requests are welcome.

- **Found a problem, or have a model or scene to suggest?** [Open an issue](https://github.com/bsantanna/landscapes/issues).
- **Pull requests:** keep them focused, use [Conventional Commits](https://www.conventionalcommits.org/) (they drive
  releases), and run `make lint` and `make test_unit`, plus `npm test` and `npm run test:scripts` in `frontend/` for
  site changes.
- **Coding agents** must read [AGENTS.md](AGENTS.md) first. Among other rules, agents never commit: the maintainer
  reviews and commits every change.

## Acknowledgements

- [**Mia AI LAB**](https://github.com/MiaAI-Lab) — serving recipes used by the lab.
- [**TensorFold**](https://github.com/ashhart/TensorFold) — an inference engine used by the lab's serving recipes.
- [**omp**](https://omp.sh) — the coding-agent harness used for the runs.
- [**landscapes-threejs**](skills/landscapes-threejs/) — the included Three.js landscape skill, with reference collection, browser checks, capture and shipping guidance.
- [**world-taste**](https://github.com/StarKnightt/world-taste) — the upstream skill that informed `landscapes-threejs` and the earlier runs.
- [**Agent-Lab**](https://github.com/btech-software/agent-lab) — the framework this app is built on.
- [**three.js**](https://threejs.org) — what every world is made with.

## Trademarks

Product names, logos and trademarks mentioned here and on the site (such as DeepSeek, Qwen, Z.ai, GLM, Thinking
Machines, Inkling, NVIDIA, Microsoft, Hugging Face, GitHub and X) belong to their respective owners. landscapes is an
independent project and is not affiliated with, sponsored or endorsed by any company mentioned.

## Privacy and terms

The site sets no cookies unless you accept analytics (Microsoft Clarity). See the
[Privacy Policy](https://landscapes.btech.software/privacy/) and the
[Terms of Use](https://landscapes.btech.software/terms/).

## Author

**Bruno Sant'Anna** · [github.com/bsantanna](https://github.com/bsantanna) · [@brnsantanna](https://x.com/brnsantanna)
· with [btech.software](https://github.com/btech-software)

## License

Licensed under the [Apache License 2.0](LICENSE). The worlds and reports are model output, published as they came out
of each run; see the [Terms of Use](https://landscapes.btech.software/terms/).
