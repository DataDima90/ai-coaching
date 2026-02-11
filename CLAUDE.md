# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI Use Case Generator — a self-orchestrating multi-agent system that analyzes consulting interview transcripts and produces prioritized AI use cases. Built for 2b AHEAD ThinkTank GmbH.

A user pastes a transcript, a coordinator agent autonomously dispatches specialist agents (extract → generate → evaluate → rank), and results stream to the UI in real time via SSE.

## Commands

```bash
npm run dev      # Start dev server (Turbopack)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint (eslint --config eslint.config.mjs)
```

No test framework is configured. No database migrations to run.

## Environment

Requires `ANTHROPIC_API_KEY` in `.env.local`. See `.env.example`.

## Architecture

### Tech Stack

Next.js 16 (App Router) · React 19 · TypeScript 5 · Tailwind CSS 4 · shadcn/ui · Zod 4 · Anthropic SDK (`@anthropic-ai/sdk`)

Path alias: `@/*` → `./src/*`

### Agent System (Orchestrator-Workers Pattern)

The system follows Anthropic's "Building Effective Agents" orchestrator-workers pattern. No LangChain/LangGraph — direct Anthropic SDK only.

**Coordinator** (`src/lib/agents/coordinator.ts`):
- Uses Claude Sonnet 4.5 with extended thinking (10k token budget)
- `tool_choice: auto` — decides autonomously which specialist to call next
- Loops up to 10 iterations until all stages complete
- System prompt is in German; responds in transcript language

**Specialists** (`src/lib/agents/specialists.ts` → `src/lib/stages/*.ts`):
- Each specialist is a single focused LLM call with **forced tool use** (`tool_choice: { type: 'tool', name }`) to guarantee structured JSON output
- All use Claude Sonnet 4.5 with 16,384 max tokens
- Pipeline stages with dependencies:
  1. `extract_insights` — pain points, processes, opportunities from transcript
  2. `generate_use_cases` — 8-15 AI use cases (requires extraction)
  3. `evaluate_use_cases` — feasibility/impact/complexity scores (requires use cases)
  4. `rank_use_cases` — composite scoring and Top 5 (requires evaluations)

**Shared state**: `CoordinatorState` object passed by reference. Specialists read inputs from and write outputs to this state. No direct specialist-to-specialist communication.

### Streaming & SSE

`POST /api/pipeline` (`src/app/api/pipeline/route.ts`) is the main endpoint. It returns an SSE stream (`text/event-stream`) with:
- `ActivityLogEntry` events (agent thinking, decisions, tool calls, results)
- `checkpoint` events after each stage completes (enables retry-from-checkpoint)
- `done` event with final `PipelineResult`
- `error` events on failure

Client consumption: `usePipelineStream` hook (`src/lib/hooks/use-pipeline-stream.ts`).

Route config: `dynamic = 'force-dynamic'`, `maxDuration = 900` (15 min timeout for Vercel Pro).

### Checkpoint Resume

If the pipeline fails mid-execution, the client preserves `completedStages` in React state. On retry, it sends these back to `/api/pipeline` and the coordinator skips completed stages. No server-side persistence — all checkpoint state lives on the client.

### Schema Validation

Dual approach: Zod schemas in `src/lib/schemas.ts` for runtime validation, TypeScript interfaces in `src/types/*.ts` for compile-time safety. These are maintained separately (types are not inferred from Zod).

### Key Type Files

- `src/types/pipeline.ts` — core pipeline data structures (stages, results, completed stages)
- `src/types/agent.ts` — agent identity, activity log entries, coordinator state, SSE events
- `src/types/insights.ts` — extraction result types (pain points, processes, opportunities)

### UI Components

- `src/components/pipeline-form.tsx` — main entry point, handles input and orchestrates results display
- `src/components/activity-log.tsx` — real-time agent reasoning trace
- `src/components/pipeline-progress.tsx` — stage progress tracker
- `src/components/pipeline-results.tsx` — tabbed results dashboard
- `src/components/ui/` — shadcn/ui primitives (do not edit manually; use `npx shadcn add`)

### Legacy Files

`src/app/actions/extract.ts` and `src/app/actions/pipeline.ts` are Phase 1/2 server actions, replaced by the SSE pipeline in Phase 3. They remain but are unused.

## Configuration Constants

All model/token config is centralized in `src/lib/claude.ts`:
- `CLAUDE_MODEL` — model ID for all agents
- `STAGE_MAX_TOKENS` — per-stage token limits
- `COORDINATOR_THINKING_BUDGET` — extended thinking budget
- `MAX_COORDINATOR_ITERATIONS` — coordinator loop limit

System prompts for specialists live in `src/lib/prompts.ts`. The coordinator system prompt is in `src/lib/agents/coordinator.ts`.

## Key Design Principles

- **Problem-first use case generation**: Use cases must trace back to specific pain points from the transcript. Never start from "what AI can do."
- **Forced tool use for specialists**: Guarantees structured output; prevents freeform text responses.
- **SSE over WebSockets**: Simpler protocol, sufficient for one-way streaming, better Next.js compatibility.
- **No persistent storage**: All state is ephemeral — held in memory during execution, streamed to client, stored in React state. Deliberate deferral to focus on agent quality.
- **Bilingual**: System prompts and agent output adapt to transcript language (German/English).

## Planning Documents

`.planning/` contains project planning, research, and phase implementation docs. Key references:
- `.planning/PROJECT.md` — core value proposition and requirements
- `.planning/research/ARCHITECTURE.md` — multi-agent patterns research
- `.planning/research/STACK.md` — technology stack decisions
