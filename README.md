# Kommo*

![Kommo promotional cover](docs/images/kommo-cover.jpg)

A workspace for directing agents around your business and creative practice.

Plan a campaign, act on an idea today, or build a repeatable workflow. Keep the knowledge, tools, and results together, and choose how you see the work: a command center, a living canvas, or an editorial studio.

## First workspaces

- **Business operator:** Content production and marketing for a small studio, supporting both spontaneous work and planned campaigns.
- **Artist workspace:** Creative development, publishing, and audience building, with an initial focus on an NFT and crypto channel.

Both use the same foundation, with separate context, memory, tools, and projects.

## Design principles

- **Adapt to the person.** Support today's idea, this week's priorities, and longer campaigns without forcing a planning ritual.
- **Keep a clear purpose.** Connect the work to an audience, an intended outcome, and a useful result.
- **Give agents room to work.** Let them propose options and independently execute agreed work within defined limits.
- **Learn through use.** Use edits, decisions, and results to improve relevant context and guidance in the background.
- **Make work visible.** Show progress, sources, uncertainty, and decisions that need a person.
- **Keep it flexible.** Design for different agent engines, tools, execution hosts, and parallel workflows.

## Run locally

Open [the workbench](agent-workbench-concepts/index.html) in a desktop browser. Pick a workspace in the sidebar and a view at the top. Create a task, open it under All work, and mark it done. Workspace data stays in browser storage when it is available.

**Current status:** The local v1 supports two workspaces, three views, task tracking, sample approvals, and saved feedback. **Campaign flow** lets you compare directions, link and preview assets, and plan model assignments by capability. Agent activity is illustrative. Create workspaces from templates, import dashboard presets, and link notes in the memory view. Start with a blank canvas or build a campaign from a goal and audience. The campaign canvas creates Awareness, Interest, and Action stages, each with an image brief.

### Enable image generation

With your image API key already set as `OPENAI_API_KEY` in your shell, run:

```sh
python3 kommo_server.py
```

Open `http://127.0.0.1:8765/`. Choose an image model from a campaign stage or an existing image. Generated images are added to the canvas and saved in the browser. The API key stays on the local server, and generations use the billing of the API account associated with the key.

## Interface

### Command center

See priorities, agent activity, and decisions that need your attention.

![Command center showing the business workspace and review queue](docs/images/command-center.jpg)

### Living canvas

Inspect the connections between workspace knowledge, agents, and review.

![Living canvas connecting company knowledge to planning, creation, and review](docs/images/living-canvas.jpg)

### Editorial studio

Follow creative work from the brief through review.

![Editorial studio showing the artist workspace and its content board](docs/images/editorial-studio.jpg)

## Follow the build

- [Product requirements](docs/PRODUCT.md)
- [Build checklist](docs/ROADMAP.md)
- [Business workspace example](examples/workspaces/business-operator.md)
- [Artist workspace example](examples/workspaces/artist.md)
- [Prototype walkthrough](agent-workbench-concepts/README.md)

## Public project, personal workspaces

The intended public project contains the reusable harness, documentation, and sanitized examples. Actual company records, private creative work, credentials, and accumulated memory belong in separate private workspace storage.

Kommo uses the [MIT License](LICENSE).
