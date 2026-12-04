<div align="center">

# landscapes

**local ai models · making worlds**

A benchmark you can walk through: open models run locally, each given the same prompt, harness and skill,
build a three.js world. What they deliver is the result.

[**Visit the site →**](https://landscapes.btech.software) ·
[About](https://landscapes.btech.software/about/) ·
[Report an issue](https://github.com/bsantanna/landscapes/issues)

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-7cf0b0.svg)](LICENSE)
[![Built on Agent-Lab](https://img.shields.io/badge/built%20on-Agent--Lab-181818.svg)](https://github.com/btech-software/agent-lab)

<img src="frontend/public/worlds/01a23d20-0006-754d-9e83-4b5bbaaec046/poster.webp" alt="Still Water cabin: a log cabin on a mirror-still lake in a pine valley at sunset, built by GLM-5.3-Flash" width="820">

<sub><i>Still Water cabin</i>, built by GLM-5.3-Flash on two DGX Sparks.</sub>

</div>

## Why

Most benchmarks end in a number. landscapes gives each model a real job, building a three.js world, and publishes
what it made.

- **An outcome, not a number.** Every run ends in something you can open and explore, with the session behind it:
  time, tokens, a call-by-call timeline and every adjustment it needed.
- **A model with a skill.** Agents rarely work from a bare prompt. Each model follows the
  [world-taste](https://github.com/StarKnightt/world-taste) skill, so the test is how well it turns guidance into craft.
- **Same input, every model.** One prompt per scene, the same harness ([omp](https://omp.sh)) and the same skill.
  The model is the only thing that changes.
- **Where local models stand.** Everything runs on hardware you can own, with open weights and no cloud API: a
  snapshot of what open source can build today.

## What's on the site

| Page | What you get |
| --- | --- |
| **Scenes** | Every shared prompt, with the models that took it on. |
| **Scene** | The prompt, and a gallery of each model's world with its video and key figures. |
| **World** | The video and stills, the model's own final report, tokens and speed, a session timeline, the human adjustments, and **Enter world** to open the live three.js scene in a new tab (needs WebGPU). |
| **About** | The lab, the recipes, acknowledgements and who runs it. |

## Models

| Model | Maker | Hardware | Serving recipe |
| --- | --- | --- | --- |
| [DeepSeek-V4.1-Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1017) | DeepSeek | 2× NVIDIA DGX Spark | [DeepSeek-v4.1-Flash-1017-2x-DGX-Sparks](https://github.com/MiaAI-Lab/DeepSeek-v4.1-Flash-1017-2x-DGX-Sparks) |
| [GLM-5.3-Flash](https://huggingface.co/zai-org/GLM-5.3-Flash) | Z.ai | 2× NVIDIA DGX Spark | [GLM-5.3-Flash-DGX-Sparks-1104](https://github.com/MiaAI-Lab/GLM-5.3-Flash-DGX-Sparks-1104) |
| [Inkling-2-Small](https://huggingface.co/thinkingmachines/Inkling-2-Small) | Thinking Machines | 2× NVIDIA DGX Spark | [Inkling-2-Small-DGX-Sparks](https://github.com/MiaAI-Lab/Inkling-2-Small-DGX-Sparks) |
| [Qwen3.8-Flash-Next](https://huggingface.co/Qwen/Qwen3.8-Flash-Next) | Alibaba Qwen | 1× NVIDIA DGX Spark | [Qwen3.8-Flash-Next-Single-DGX-Spark-TensorFold](https://github.com/MiaAI-Lab/Qwen3.8-Flash-Next-Single-DGX-Spark-TensorFold) |

Only the latest run per model per scene is published.

## How it works

```
omp + world-taste ──► LiteLLM gateway ──► local model (TensorFold on DGX Sparks)
                            │
                            └──► Langfuse: every call, with time, tokens and tools
                                      │
          npm run content:sync ◄──────┘  extracted once, cleaned, checked for leaks, stored as JSON
          npm run add-world    ◄── the run's world, with captured stills and a recorded video
          npm run build:site   ──► prerendered static pages, served by this app
```

- **Lab:** inference is local on NVIDIA DGX Sparks. Self-hosted around it:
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

- [**Mia AI LAB**](https://github.com/MiaAI-Lab) — the serving recipes that run these models on DGX Spark machines.
- [**TensorFold**](https://github.com/ashhart/TensorFold) — the inference engine behind every recipe.
- [**omp**](https://omp.sh) — the coding-agent harness every run uses.
- [**world-taste**](https://github.com/StarKnightt/world-taste) — the skill every model follows to build its world.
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
