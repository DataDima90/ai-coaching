# Phase 3: Self-Orchestration & Coordination - Research

**Researched:** 2026-02-11
**Domain:** Agent orchestration, streaming architecture, decision tracing
**Confidence:** HIGH

## Summary

Phase 3 transforms the rigid sequential pipeline (Extract -> Generate -> Evaluate -> Rank) into a self-orchestrating system where a coordinator agent dynamically decides which specialist to invoke next, with all reasoning visible to the user. The core architectural shift is from a hardcoded function chain in `pipeline.ts` to a **coordinator-driven agentic loop** that uses Claude's tool_use mechanism to dispatch work to specialist agents.

The critical technical finding is that the current codebase uses `tool_choice: { type: 'tool', name: '...' }` (forced tool use), which is **incompatible with extended thinking**. Phase 3 must migrate to `tool_choice: { type: 'auto' }` to enable the coordinator's reasoning to be visible. This migration also naturally enables the coordinator pattern: instead of forcing a specific tool, the coordinator agent reasons about which specialist to call next and selects the appropriate tool.

For real-time visibility of agent reasoning, the pipeline must move from server actions (which return only after completion) to **Route Handlers with Server-Sent Events (SSE)**. The Anthropic SDK's `client.messages.stream()` pipes naturally through Next.js Route Handler `ReadableStream` responses, enabling token-by-token delivery of coordinator thinking and specialist progress to the client.

**Primary recommendation:** Implement an orchestrator-workers pattern using a coordinator Claude call with tools representing each specialist (extract, generate, evaluate, rank), streamed via SSE Route Handlers, with an activity log data structure capturing every agent decision for UI display.

## Standard Stack

### Core (No New Dependencies)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@anthropic-ai/sdk` | ^0.74.0 | Claude API client, streaming, tool use | Already installed; `client.messages.stream()` for SSE piping |
| `next` | 16.1.6 | Route Handlers for SSE endpoints | Already installed; Web API Response + ReadableStream |
| `zod` | ^4.3.6 | Runtime validation of agent outputs | Already installed; validates specialist responses |
| `react` | 19.2.3 | Client-side state for streaming events | Already installed; useState for activity log |

### Supporting (No New Dependencies)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `shadcn/ui` | ^3.8.4 | Activity log UI components | Display agent decisions, reasoning panels |
| `lucide-react` | ^0.563.0 | Icons for agent identity | Visual distinction between agents |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Raw SSE Route Handler | Vercel AI SDK `streamText()` | AI SDK adds abstraction but dependency; raw SSE is simpler and sufficient |
| Custom coordinator | LangChain/LangGraph | Explicitly prohibited by constraints; adds complexity |
| Polling from server action | SSE streaming | Polling has latency gaps; SSE is real-time and simpler |
| `betaZodTool` + `toolRunner` | Manual agentic loop | `toolRunner` automates the loop but hides control; manual loop gives us full control over activity logging |

**Installation:**
```bash
# No new packages needed -- all dependencies already installed
```

## Architecture Patterns

### Recommended Project Structure
```
src/
  app/
    api/
      pipeline/
        route.ts              # NEW: SSE Route Handler (replaces server action for streaming)
    actions/
      pipeline.ts             # KEEP: Non-streaming fallback / form validation only
  lib/
    agents/
      coordinator.ts          # NEW: Coordinator agent with tool definitions
      specialists.ts          # NEW: Specialist agent wrappers (extract, generate, evaluate, rank)
      types.ts                # NEW: AgentEvent, ActivityLogEntry, CoordinatorState
    stages/
      generate.ts             # MODIFY: Add reasoning capture, return thinking content
      evaluate.ts             # MODIFY: Add reasoning capture
      rank.ts                 # MODIFY: Add reasoning capture
    claude.ts                 # MODIFY: Add streaming helper, coordinator system prompt
    prompts.ts                # MODIFY: Add coordinator system prompt
  types/
    pipeline.ts               # MODIFY: Add AgentEvent, ActivityLogEntry types
    agent.ts                  # NEW: Agent identity, decision trace types
  components/
    pipeline-form.tsx          # MODIFY: Switch to SSE-based submission
    pipeline-progress.tsx      # REPLACE: Real-time activity log instead of fake cycling
    activity-log.tsx           # NEW: Scrolling agent decision trace
    agent-reasoning.tsx        # NEW: Expandable reasoning panel per agent step
```

### Pattern 1: Coordinator-Workers via Tool Use
**What:** A single Claude API call acts as "coordinator" with tools representing specialist agents. The coordinator reasons about what to do next, then calls the appropriate specialist tool. When the specialist returns results, the coordinator decides the next step.
**When to use:** When agents need to self-orchestrate rather than follow a fixed sequence.
**Why it works:** Claude's native tool_use mechanism IS the orchestration layer. No external framework needed.

```typescript
// Source: Anthropic "Building Effective Agents" guide + official SDK docs
// Coordinator system prompt defines the agent's role and available specialists

const COORDINATOR_SYSTEM_PROMPT = `You are a coordinator agent managing an AI consulting pipeline.
You have access to specialist agents via tools. Your job is to:
1. Analyze the transcript and decide which specialist to invoke
2. Review each specialist's output before proceeding
3. Decide if additional processing is needed or if results are sufficient

Available specialists:
- extract_insights: Analyzes transcript for pain points, processes, opportunities
- generate_use_cases: Creates AI use cases from extraction results
- evaluate_use_cases: Scores use cases on feasibility, impact, complexity
- rank_use_cases: Ranks and selects Top 5 use cases

Think step-by-step about what to do. Explain your reasoning before each action.
After each specialist returns, evaluate the quality before proceeding.`;

// The coordinator's tools are wrappers around specialist functions
const coordinatorTools = [
  {
    name: 'extract_insights',
    description: 'Invoke the extraction specialist to analyze the transcript...',
    input_schema: {
      type: 'object',
      properties: {
        transcript: { type: 'string', description: 'The interview transcript to analyze' }
      },
      required: ['transcript']
    }
  },
  {
    name: 'generate_use_cases',
    description: 'Invoke the generation specialist to create AI use cases...',
    input_schema: {
      type: 'object',
      properties: {
        extraction_json: { type: 'string', description: 'JSON string of extraction results' }
      },
      required: ['extraction_json']
    }
  },
  // ... evaluate_use_cases, rank_use_cases similarly
];
```

### Pattern 2: Agentic Loop with Activity Logging
**What:** The coordinator runs in a loop: send message -> receive response -> if tool_use, execute tool, log decision, send result back -> repeat until end_turn.
**When to use:** For the core orchestration loop that replaces the sequential pipeline.

```typescript
// Source: Anthropic SDK docs + "Building Effective Agents" guide
interface ActivityLogEntry {
  id: string;
  timestamp: number;
  agent: 'coordinator' | 'extractor' | 'generator' | 'evaluator' | 'ranker';
  type: 'thinking' | 'decision' | 'tool_call' | 'tool_result' | 'error';
  content: string;        // Human-readable description
  reasoning?: string;     // Extended thinking or text reasoning
  data?: unknown;         // Structured data (tool input/output)
  durationMs?: number;    // How long the action took
}

async function* runCoordinatorLoop(
  transcript: string,
  checkpointState?: CompletedStages
): AsyncGenerator<ActivityLogEntry> {
  const messages: MessageParam[] = [
    { role: 'user', content: `Analyze this transcript:\n\n${transcript}` }
  ];

  // Inject checkpoint context if resuming
  if (checkpointState) {
    messages[0].content += `\n\nPrevious progress (already completed):\n${JSON.stringify(checkpointState)}`;
  }

  let continueLoop = true;
  const MAX_ITERATIONS = 10;
  let iteration = 0;

  while (continueLoop && iteration < MAX_ITERATIONS) {
    iteration++;

    // Stream coordinator response
    const stream = claude.messages.stream({
      model: CLAUDE_MODEL,
      max_tokens: 16384,
      system: COORDINATOR_SYSTEM_PROMPT,
      messages,
      tools: coordinatorTools,
      // CRITICAL: Must use 'auto' for extended thinking compatibility
      // tool_choice defaults to auto, so we omit it
    });

    const response = await stream.finalMessage();

    // Process content blocks -- capture text (reasoning) and tool_use (decisions)
    for (const block of response.content) {
      if (block.type === 'thinking') {
        yield {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          agent: 'coordinator',
          type: 'thinking',
          content: 'Coordinator is reasoning...',
          reasoning: block.thinking,
        };
      }

      if (block.type === 'text') {
        yield {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          agent: 'coordinator',
          type: 'decision',
          content: block.text,
        };
      }

      if (block.type === 'tool_use') {
        yield {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          agent: 'coordinator',
          type: 'tool_call',
          content: `Calling specialist: ${block.name}`,
          data: { tool: block.name, input: block.input },
        };

        // Execute the specialist
        const startTime = Date.now();
        const result = await executeSpecialist(block.name, block.input);
        const durationMs = Date.now() - startTime;

        yield {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          agent: mapToolToAgent(block.name),
          type: 'tool_result',
          content: `${block.name} completed in ${(durationMs / 1000).toFixed(1)}s`,
          data: result,
          durationMs,
        };

        // Feed result back to coordinator
        messages.push({ role: 'assistant', content: response.content });
        messages.push({
          role: 'user',
          content: [{
            type: 'tool_result',
            tool_use_id: block.id,
            content: JSON.stringify(result),
          }],
        });
      }
    }

    // If response ended naturally (no more tool calls), we're done
    if (response.stop_reason === 'end_turn') {
      continueLoop = false;
    }
  }
}
```

### Pattern 3: SSE Route Handler for Real-Time Streaming
**What:** A Next.js Route Handler that creates a ReadableStream, runs the coordinator loop, and pushes ActivityLogEntry events as SSE data.
**When to use:** To deliver real-time agent activity to the client.

```typescript
// src/app/api/pipeline/route.ts
// Source: Next.js App Router docs + Upstash SSE guide

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const { transcript, checkpointState } = await request.json();

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of runCoordinatorLoop(transcript, checkpointState)) {
          const sseData = `data: ${JSON.stringify(event)}\n\n`;
          controller.enqueue(encoder.encode(sseData));
        }
        // Signal completion
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
      } catch (error) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'error', message: String(error) })}\n\n`)
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Content-Encoding': 'none',
      'X-Accel-Buffering': 'no', // Prevents NGINX buffering
    },
  });
}
```

### Pattern 4: Client-Side SSE Consumption
**What:** The client uses `fetch()` with a ReadableStream reader to consume SSE events and update React state.
**When to use:** In the pipeline form component to show real-time agent activity.

```typescript
// Source: Web Streams API + React 19 patterns
// Client-side: fetch + ReadableStream reader (NOT EventSource, since we use POST)

async function startPipeline(transcript: string) {
  setActivityLog([]);
  setIsRunning(true);

  const response = await fetch('/api/pipeline', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript }),
  });

  const reader = response.body!
    .pipeThrough(new TextDecoderStream())
    .getReader();

  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += value;
    const lines = buffer.split('\n\n');
    buffer = lines.pop() || ''; // Keep incomplete chunk

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const event = JSON.parse(line.slice(6));
        if (event.type === 'done') {
          setIsRunning(false);
        } else if (event.type === 'error') {
          setError(event.message);
          setIsRunning(false);
        } else {
          setActivityLog(prev => [...prev, event]);
        }
      }
    }
  }
}
```

### Anti-Patterns to Avoid
- **Forcing tool_choice with extended thinking:** `tool_choice: { type: 'tool', name: '...' }` will error when thinking is enabled. Always use `auto`.
- **Awaiting the full coordinator loop before returning Response:** Next.js buffers the entire response. The ReadableStream `start()` callback must run the loop asynchronously.
- **Nesting Claude calls inside Claude tool definitions:** Don't define tools that internally call the Claude API with their own tool schemas. Instead, coordinator tools should call your existing specialist *functions* directly.
- **Building a custom event bus:** SSE + ReadableStream IS the event bus. Don't add Redis, WebSocket, or pub/sub complexity.
- **Over-engineering agent identity:** Each specialist is just a function. "Agent identity" is a label in the activity log, not a class hierarchy.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SSE protocol | Custom event framing | `data: ${JSON.stringify(event)}\n\n` format | SSE spec is trivial, use it directly |
| Tool execution loop | Custom message threading | Anthropic SDK `stream.finalMessage()` + manual loop | SDK handles streaming, delta accumulation, error recovery |
| JSON streaming parser | Character-by-character parser | `TextDecoderStream` + line splitting | Browser APIs handle encoding/chunking |
| Agent reasoning display | Custom Markdown renderer | `<pre>` with CSS whitespace or simple text | Thinking content is plain text, no need for Markdown parsing |
| Unique IDs for log entries | Custom ID generator | `crypto.randomUUID()` | Built into Node.js 19+ and all modern browsers |

**Key insight:** The entire self-orchestration system is built from three primitives: Claude's tool_use (for agent dispatch), SSE (for streaming), and a typed array (for the activity log). No frameworks, no libraries, no external state management.

## Common Pitfalls

### Pitfall 1: tool_choice Forced Mode + Extended Thinking
**What goes wrong:** Current codebase uses `tool_choice: { type: 'tool', name: 'extract_insights' }`. This errors when `thinking` is enabled on the API call.
**Why it happens:** Extended thinking requires `tool_choice: auto` because Claude must be free to reason before deciding which tool to call.
**How to avoid:** Migrate all specialist calls to use `tool_choice: { type: 'auto' }` (the default) and add explicit instructions in the system/user prompt to ensure the correct tool is used. For the coordinator, this is natural since the coordinator decides which tool to call.
**Warning signs:** API error: "tool_choice type 'tool' is not compatible with extended thinking."
**Migration path:** For individual specialist calls that NEED forced tool use (like extraction), keep them as non-thinking calls with `tool_choice: { type: 'tool' }`. Only the coordinator uses thinking mode with `tool_choice: auto`. This hybrid approach works.

### Pitfall 2: Next.js Buffering SSE Responses
**What goes wrong:** SSE events don't arrive until the entire response is complete, defeating the purpose of streaming.
**Why it happens:** If the Route Handler awaits async work before returning the Response, Next.js buffers everything.
**How to avoid:** Return the `new Response(stream)` immediately. The ReadableStream `start()` callback runs the async loop. Never `await` the loop before constructing the Response.
**Warning signs:** Client receives all events at once in a burst after long delay.

### Pitfall 3: SSE Compression Buffering
**What goes wrong:** Events arrive in batches rather than individually.
**Why it happens:** NGINX or CDN layer compresses the response, buffering until enough data accumulates.
**How to avoid:** Include headers: `'Content-Encoding': 'none'` and `'X-Accel-Buffering': 'no'`.
**Warning signs:** Events arrive but in clumps of 3-5 at a time.

### Pitfall 4: Coordinator Context Window Explosion
**What goes wrong:** As the coordinator loop iterates, the messages array grows with full specialist outputs (extraction results, all use cases, all evaluations). This can exceed the 200k context window.
**Why it happens:** Each tool_result feeds the full specialist output back into the coordinator's context.
**How to avoid:** Summarize tool results before feeding back. Send the coordinator a summary ("Extraction complete: found 7 pain points, 4 processes, 6 opportunities") with a reference to the full data stored in application state. Only include the minimum context the coordinator needs to make its next decision.
**Warning signs:** API error about context window, or rapidly increasing input token costs per iteration.

### Pitfall 5: Lost Checkpoint on Stream Interruption
**What goes wrong:** User refreshes or connection drops mid-pipeline. All progress is lost.
**Why it happens:** SSE is stateless -- the server doesn't persist intermediate results unless you explicitly save them.
**How to avoid:** After each specialist completes, save its result to the checkpoint state (same pattern as current `CompletedStages`). On the client side, when starting a new pipeline run, send any existing `completedStages` so the coordinator can skip already-completed work. Store checkpoint in React state (survives within session) or sessionStorage (survives page refresh).
**Warning signs:** Users report having to re-run the entire pipeline after a brief disconnection.

### Pitfall 6: Coordinator Calling Specialists Out of Order
**What goes wrong:** The coordinator skips extraction and tries to generate use cases, or calls ranking before evaluation.
**Why it happens:** The coordinator prompt doesn't enforce data dependencies, or the tool descriptions don't explain prerequisites.
**How to avoid:** Include data dependency rules in the coordinator system prompt: "generate_use_cases REQUIRES extraction results. evaluate_use_cases REQUIRES generated use cases. rank_use_cases REQUIRES evaluated use cases." Also validate in the tool execution layer: if `generate_use_cases` is called without extraction data, return an error message telling the coordinator to extract first.
**Warning signs:** Specialist errors about missing input data.

### Pitfall 7: Thinking Content Too Verbose for UI
**What goes wrong:** Extended thinking generates thousands of tokens of internal reasoning that overwhelm the activity log.
**Why it happens:** Thinking budget is set too high, or all thinking content is displayed without filtering.
**How to avoid:** Set conservative thinking budgets (4096-8192 tokens for coordinator decisions). In the UI, show thinking as collapsible/expandable sections, not inline. Show a one-line summary by default ("Coordinator is deciding which specialist to invoke next...") with expand-to-see-full-reasoning.
**Warning signs:** Activity log becomes a wall of text, users ignore it.

## Code Examples

### Example 1: Coordinator Tool Definitions (Verified Pattern)
```typescript
// Source: Anthropic API docs - tool_use with auto choice
// These tools wrap the existing specialist functions from src/lib/stages/

import { Tool } from '@anthropic-ai/sdk/resources/messages';

export const coordinatorTools: Tool[] = [
  {
    name: 'extract_insights',
    description: `Invoke the extraction specialist to analyze an interview transcript.
    Extracts: pain points, business processes, and AI opportunities.
    PREREQUISITE: Requires raw transcript text.
    RETURNS: Structured extraction with painPoints[], processes[], opportunities[], and summary.`,
    input_schema: {
      type: 'object' as const,
      properties: {
        transcript: {
          type: 'string',
          description: 'The full interview transcript text to analyze',
        },
      },
      required: ['transcript'],
      additionalProperties: false,
    },
  },
  {
    name: 'generate_use_cases',
    description: `Invoke the generation specialist to create AI use cases from extraction results.
    PREREQUISITE: Requires completed extraction results (call extract_insights first).
    RETURNS: Array of 8-15 AI use cases with problem statements, AI approaches, and source tracing.`,
    input_schema: {
      type: 'object' as const,
      properties: {
        extraction_summary: {
          type: 'string',
          description: 'Brief summary of extraction results for context',
        },
      },
      required: ['extraction_summary'],
      additionalProperties: false,
    },
  },
  {
    name: 'evaluate_use_cases',
    description: `Invoke the evaluation specialist to score use cases on feasibility, business impact, and technical complexity.
    PREREQUISITE: Requires generated use cases (call generate_use_cases first).
    RETURNS: Evaluations with dimensional scores, confidence levels, open questions, and risks.`,
    input_schema: {
      type: 'object' as const,
      properties: {
        use_case_count: {
          type: 'number',
          description: 'Number of use cases to evaluate',
        },
      },
      required: ['use_case_count'],
      additionalProperties: false,
    },
  },
  {
    name: 'rank_use_cases',
    description: `Invoke the ranking specialist to rank all use cases and select Top 5.
    PREREQUISITE: Requires evaluated use cases (call evaluate_use_cases first).
    RETURNS: Complete ranking with methodology, composite scores, and Top 5 selection.`,
    input_schema: {
      type: 'object' as const,
      properties: {
        evaluated_count: {
          type: 'number',
          description: 'Number of evaluated use cases to rank',
        },
      },
      required: ['evaluated_count'],
      additionalProperties: false,
    },
  },
];
```

### Example 2: Specialist Execution with Activity Logging
```typescript
// Source: Existing stage functions + new activity log wrapper

import { runExtraction } from '@/lib/stages/extract';
import { generateUseCases } from '@/lib/stages/generate';
import { evaluateUseCases } from '@/lib/stages/evaluate';
import { rankUseCases } from '@/lib/stages/rank';

// Application state persisted across the coordinator loop
interface CoordinatorState {
  transcript: string;
  extraction?: ExtractionResult;
  useCases?: UseCase[];
  evaluatedUseCases?: EvaluatedUseCase[];
  ranking?: RankingResult;
}

async function executeSpecialist(
  toolName: string,
  toolInput: Record<string, unknown>,
  state: CoordinatorState
): Promise<{ success: boolean; summary: string; error?: string }> {
  switch (toolName) {
    case 'extract_insights': {
      const extraction = await runExtraction(state.transcript);
      state.extraction = extraction;
      return {
        success: true,
        summary: `Extracted ${extraction.painPoints.length} pain points, ${extraction.processes.length} processes, ${extraction.opportunities.length} opportunities.`,
      };
    }
    case 'generate_use_cases': {
      if (!state.extraction) {
        return { success: false, summary: '', error: 'Extraction must be completed first.' };
      }
      const result = await generateUseCases(state.extraction);
      if (!result.success || !result.data) {
        return { success: false, summary: '', error: 'Generation failed.' };
      }
      state.useCases = result.data;
      return {
        success: true,
        summary: `Generated ${result.data.length} AI use cases.`,
      };
    }
    // ... evaluate_use_cases, rank_use_cases similarly
    default:
      return { success: false, summary: '', error: `Unknown tool: ${toolName}` };
  }
}
```

### Example 3: SSE Route Handler (Complete)
```typescript
// src/app/api/pipeline/route.ts
// Source: Next.js Route Handler docs + Web Streams API

export const dynamic = 'force-dynamic';
export const maxDuration = 120; // Allow up to 2 minutes for full pipeline

export async function POST(request: Request) {
  const body = await request.json();
  const { transcript, completedStages } = body;

  // Validate input
  if (!transcript || typeof transcript !== 'string' || transcript.length < 100) {
    return Response.json(
      { error: 'Transcript must be at least 100 characters' },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: ActivityLogEntry | { type: 'done'; data: unknown } | { type: 'error'; message: string }) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      try {
        for await (const event of runCoordinatorLoop(transcript, completedStages)) {
          sendEvent(event);
        }
        // Include final results in done event
        sendEvent({ type: 'done', data: { /* final pipeline result */ } });
      } catch (error) {
        sendEvent({ type: 'error', message: error instanceof Error ? error.message : 'Unknown error' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'Content-Encoding': 'none',
      'X-Accel-Buffering': 'no',
    },
  });
}
```

### Example 4: Activity Log UI Component
```typescript
// Source: shadcn/ui patterns + React 19

interface ActivityLogProps {
  entries: ActivityLogEntry[];
  isRunning: boolean;
}

function ActivityLog({ entries, isRunning }: ActivityLogProps) {
  return (
    <div className="space-y-2 max-h-[500px] overflow-y-auto">
      {entries.map((entry) => (
        <div key={entry.id} className="flex gap-3 p-3 rounded-lg border">
          {/* Agent badge */}
          <Badge variant={agentVariant(entry.agent)}>
            {entry.agent}
          </Badge>

          {/* Content */}
          <div className="flex-1">
            <p className="text-sm">{entry.content}</p>

            {/* Expandable reasoning */}
            {entry.reasoning && (
              <details className="mt-2">
                <summary className="text-xs text-muted-foreground cursor-pointer">
                  View reasoning
                </summary>
                <pre className="mt-1 text-xs bg-muted p-2 rounded whitespace-pre-wrap">
                  {entry.reasoning}
                </pre>
              </details>
            )}

            {/* Duration */}
            {entry.durationMs && (
              <span className="text-xs text-muted-foreground">
                {(entry.durationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        </div>
      ))}

      {isRunning && (
        <div className="flex items-center gap-2 p-3">
          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          <span className="text-sm text-muted-foreground">Processing...</span>
        </div>
      )}
    </div>
  );
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `tool_choice: { type: 'tool' }` forced | `tool_choice: auto` with prompt guidance | Always available, but needed for thinking | Required for visible reasoning |
| Non-streaming server actions | SSE Route Handlers with ReadableStream | Next.js 13+ (App Router) | Real-time progress visibility |
| Sequential hardcoded pipeline | Coordinator-driven agentic loop | Anthropic "Building Effective Agents" (2025) | Dynamic orchestration |
| Hidden agent reasoning | Extended thinking with `thinking` content blocks | Claude Sonnet 4.5+ (Sept 2025) | Transparent decision-making |
| `budget_tokens` manual thinking | Adaptive thinking (`type: "adaptive"`) | Claude Opus 4.6 | Simpler config (but we use Sonnet 4.5) |
| Separate thinking beta header | Interleaved thinking stable | Claude 4 models (2025) | Thinking between tool calls |

**Deprecated/outdated:**
- `betaZodTool` / `betaToolRunner`: Still in beta namespace but functional. The beta prefix suggests these may graduate to stable soon.
- Manual `budget_tokens` on Opus 4.6: Deprecated in favor of adaptive thinking. Does NOT apply to Sonnet 4.5 which this project uses.

## Design Decisions for Planner

### Decision 1: Coordinator Calls Specialists vs. Specialists Call Each Other
**Recommendation: Hub-and-spoke coordinator pattern.** The coordinator calls each specialist and receives results back. Specialists never call other specialists directly. This keeps the activity log centralized (all decisions flow through coordinator) and matches the "orchestrator-workers" pattern from Anthropic's guidance.

### Decision 2: Extended Thinking for Coordinator Only
**Recommendation: Enable thinking only on the coordinator call, not on specialist calls.** Specialists should keep `tool_choice: { type: 'tool' }` (forced) for reliability -- they have a single well-defined job. Only the coordinator needs to reason about what to do next. This means the coordinator uses `tool_choice: auto` + `thinking: { type: 'enabled', budget_tokens: 8192 }`, while specialists keep their existing forced tool_choice without thinking.

### Decision 3: SSE Route Handler + Keep Server Action
**Recommendation: Add Route Handler for streaming, but keep server action for validation and non-streaming fallback.** The form validation logic (Zod transcript validation) stays in the server action. The SSE endpoint handles the actual pipeline execution. This separation keeps the code clean and provides a fallback if SSE isn't supported.

### Decision 4: Activity Log Granularity
**Recommendation: Log 4 levels of events:**
1. **Thinking** -- coordinator reasoning (collapsible in UI)
2. **Decision** -- coordinator's stated plan (shown prominently)
3. **Tool call** -- which specialist was invoked (with input summary)
4. **Tool result** -- what the specialist returned (with output summary + duration)

### Decision 5: Checkpoint Integration
**Recommendation: Extend existing CompletedStages pattern.** After each specialist completes, update a `CoordinatorState` object that mirrors `CompletedStages`. On resume, inject checkpoint state into the coordinator's initial message so it knows what's already done. The coordinator will then skip completed specialists.

## Open Questions

1. **Extended thinking on Sonnet 4.5: how visible is reasoning?**
   - What we know: Sonnet 4.5 supports extended thinking with summarized output (not full thinking). The API returns a summary of internal reasoning.
   - What's unclear: Whether the summarized thinking provides enough detail for meaningful "visible reasoning" to satisfy AGT-03.
   - Recommendation: Test with a small budget (4096 tokens) and evaluate if the summarized thinking is useful. If not, rely on the coordinator's text output (which it naturally produces when `tool_choice: auto`) as the "reasoning" display.

2. **Token cost implications of coordinator loop**
   - What we know: Each coordinator iteration includes all previous messages as input tokens. A full pipeline (4 specialists) means at least 5 API calls (1 coordinator + 4 specialists), plus 4 coordinator iterations.
   - What's unclear: Whether input tokens per coordinator iteration will be manageable or expensive.
   - Recommendation: Summarize specialist results aggressively before feeding back to coordinator. Monitor token usage in testing.

3. **SSE timeout on Vercel deployment**
   - What we know: Vercel has function execution limits (10s on hobby, 60s on Pro, 300s on Enterprise). The full pipeline takes 30-60 seconds.
   - What's unclear: Whether Vercel properly keeps SSE connections alive for long-running Route Handlers.
   - Recommendation: Set `maxDuration` in Route Handler. For local development this is not an issue. If deploying to Vercel, may need Pro plan or alternative hosting. Can be deferred to Phase 4 production readiness.

## Sources

### Primary (HIGH confidence)
- [Anthropic Streaming Messages API](https://platform.claude.com/docs/en/api/messages-streaming) - Complete SSE event types, streaming with tool_use, extended thinking streaming, TypeScript SDK examples
- [Anthropic Extended Thinking Docs](https://platform.claude.com/docs/en/build-with-claude/extended-thinking) - thinking configuration, tool_choice limitations, interleaved thinking, multi-turn patterns
- [Anthropic "Building Effective Agents"](https://www.anthropic.com/research/building-effective-agents) - Orchestrator-workers pattern, agentic loop design, tool design best practices
- [Anthropic SDK TypeScript helpers](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/helpers.md) - betaZodTool, toolRunner, streaming with tools

### Secondary (MEDIUM confidence)
- [Upstash SSE Streaming Guide](https://upstash.com/blog/sse-streaming-llm-responses) - Next.js Route Handler SSE pattern, ReadableStream usage, client-side consumption
- [Anthropic Advanced Tool Use](https://www.anthropic.com/engineering/advanced-tool-use) - Programmatic tool calling, dynamic tool discovery patterns

### Tertiary (LOW confidence)
- [Fixing Slow SSE in Next.js (Medium, Jan 2026)](https://medium.com/@oyetoketoby80/fixing-slow-sse-server-sent-events-streaming-in-next-js-and-vercel-99f42fbdb996) - Next.js SSE buffering fix (couldn't access full article, but the core insight about non-blocking returns is verified by multiple sources)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - No new dependencies, all patterns use existing SDK/framework features
- Architecture (coordinator pattern): HIGH - Directly follows Anthropic's official guidance and uses native tool_use mechanism
- Architecture (SSE streaming): HIGH - Well-documented Next.js pattern, verified by multiple sources
- Pitfalls (tool_choice + thinking): HIGH - Verified in official Anthropic docs, explicit limitation
- Pitfalls (SSE buffering): MEDIUM - Verified pattern but not tested in this specific project
- Extended thinking quality: LOW - Summarized thinking on Sonnet 4.5 untested for this use case

**Research date:** 2026-02-11
**Valid until:** 2026-03-11 (30 days - Anthropic SDK and Next.js are stable, patterns well-established)
