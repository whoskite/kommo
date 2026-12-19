# Product requirements

Status: Working specification. Capabilities described here are requirements, not claims of implementation.

## Purpose

Help people operate and grow a business or creative practice through agents that understand their context, propose useful directions, and complete agreed work.

Develop two pilot workspaces together: the Fieldwork Studio business operator and an artist developing an NFT and crypto channel. Use both to discover which capabilities belong in the common foundation and which belong in workspace configuration.

## Working rhythm

The system must accommodate a person who decides what to make today, a person working week by week, and a person running a campaign. A campaign calendar is optional.

Offer three entry points:

- **Do something now:** Start from an idea, reference, observation, or immediate need.
- **Shape the week:** Choose a small set of outcomes and adjust as circumstances change.
- **Develop a campaign:** Connect multiple deliverables to an audience, offer or creative purpose, and review period.

Every task should have enough grounding to answer: who is it for, what should it accomplish, what constraints matter, and what result will be reviewed? Infer these from reliable workspace context where possible; ask only when the missing information materially affects the work. A spontaneous task must not require a full campaign brief.

## Shared workspace, multiple views

The three UI concepts should become complementary views over the same task and run records:

| View | Primary question |
| --- | --- |
| Command center | What matters now, what is happening, and what needs me? |
| Living canvas | How do the knowledge, agents, tasks, and outputs connect? |
| Editorial studio | What are we making, and what stage is each deliverable in? |

Switching views must preserve the current work, approvals, and context. Canvas nodes should open the same records available in the other views. Users should be able to set a preferred view.

## Company and creator knowledge

Each workspace can hold goals, audience descriptions, offers, creative direction, source references, assets, procedures, decisions, and results. A creator does not need a commercial offer to explore or develop a project.

Maintain authoritative sources for current business facts rather than treating an old conversational memory as current truth. Preserve source links, timestamps, and ownership where available. Distinguish facts, maker preferences, and agent suggestions.

## Agents and execution

- Define roles by responsibility, tools, allowed actions, and expected output.
- Allow proposals as well as direct assignments.
- Let agents execute agreed work independently within the task's scope and limits.
- Make provider, model, and execution host explicit configuration choices. Do not assume subscription portability or identical capabilities across providers.
- Support a single worker before adding delegation and parallel orchestration.
- For parallel work, provide isolated working areas, clear ownership, dependencies, cancellation, and a controlled way to combine results.
- Share a task brief and relevant context with subagents rather than automatically copying all personal or business memory.
- Record tool activity, artifacts, errors, and decisions; support recovery after interruptions.
- Keep external publishing, spending, and material changes to access subject to the user's configured authority rules.

Initial roles: marketing planner, content creator, and editor/analyst. These are configurations; they do not require three separate engines or simultaneous processes.

## Background memory

Memory should improve continuity without becoming a recurring administrative task. Useful information may be captured automatically. Inspection and correction should remain available without demanding approval for every memory.

Required memory layers:

1. **Personal preferences:** Broad working habits and taste, shared only where the user enables it.
2. **Workspace knowledge:** Business or creative context specific to a workspace.
3. **Project and campaign context:** Decisions and constraints for the current body of work.
4. **Task state:** Immediate instructions, intermediate work, and the next step.

Retrieve relevant context before planning and before consequential decisions. Use recency, source authority, specificity, and task relevance to select it. Record where a memory came from, its scope, confidence, and last confirmation. Detect conflicts, allow correction/deletion, and avoid preserving credentials as memory.

Do not turn one unusual edit into a universal preference. Explicit current instructions take precedence over inferred preferences. Business and artist workspaces remain separate by default; sharing is an explicit choice.

## Learning through feedback

The requested learning loop improves stored guidance, retrieval, and workflows. Model training is not required for the first version.

1. Assemble relevant context and source material.
2. Propose or execute the task within its authority.
3. Check factual claims against available sources; identify missing evidence and uncertainty.
4. Present the output and meaningful choices for review.
5. Capture edits, selected options, rejected directions, and observable results.
6. Infer narrowly scoped preferences or procedural improvements.
7. Apply those lessons on a relevant future task and assess whether they helped.

Check factual accuracy separately from creative fit. A maker's aesthetic preference is not a factual correctness judgment. Treat source material as evidence rather than permission to change the agent's instructions.

Surface important learning when it helps: “I used the shorter, more direct opening you preferred last time.” Avoid noisy notifications for routine context updates.

## Agent awareness

An agent detail view should show its responsibility, current task and stage, recent actions, source context, output, blocker, next step, and applicable authority. Include cost or usage when the provider supplies it; distinguish measured values from estimates or unavailable information.

Users need to steer, pause, cancel, request a revision, approve, and mark work complete. Proposed work must not look like work already executed. A saved task must not look like a connected agent is running it.

## First artist month: proposed experiment

This is a hypothesis to refine with the maker, not a mandatory schedule or a promise of audience growth.

- Establish a creative direction, intended audience, and reason for the channel.
- Develop a small set of reusable content themes and examples of the maker's voice.
- Complete one creative project with supporting channel content.
- Publish at the maker's chosen pace, with explicit review before external actions.
- Review the finished work, audience response where available, and effort required; use this to choose the next experiment.

NFT releases are one optional path alongside sharing work, community participation, collaborations, commissions, and other distribution approaches. The channel may focus on artwork, commentary, education, or a combination; this remains to be established. No wallet or transaction integration is assumed for the initial build.

## Public and private boundaries

The public repository should contain application code, generic agent definitions, templates, configuration examples, documentation, and sanitized evaluation tasks.

Private storage should contain actual company records, unpublished assets, customer data, account details, memories, run histories, and credentials. Repository ignore rules are a convenience, not a guarantee of separation; use storage outside the public checkout for actual personal data.

Provide export/import of workspace configuration and user-owned knowledge with clear handling of secrets. Public examples must use fictional data or material deliberately approved for publication.

## Success criteria

- A person can move from a same-day idea to a reviewable deliverable without building a campaign first.
- A business workflow and a creative workflow both run on the same foundation with separate context.
- All three views show consistent task status and output.
- An agent can execute agreed work and return useful evidence of completion.
- Relevant preferences carry into later tasks and remain correctable.
- Source checking distinguishes verified facts, unsupported claims, and creative choices.
- Parallel execution does not silently overwrite another agent's work.
- Private workspace records do not become part of the public project.
