# Multi-Agent Architecture v3.0: Routing + Dynamic Orchestration

**Domain:** Multi-agent system for AI consulting — focused on Use Case generation
**Status:** APPROVED (Brainstorm 2026-02-13, revised 2026-02-13)
**Target:** v3.0 Milestone
**Prerequisite:** v2.0 complete (Phases 4-7)
**Scope:** Up to and including Use Cases (WS1). No solutions, roadmaps, or synthesis.

## Foundation: Official Anthropic Patterns

This architecture combines two official patterns from
[Anthropic: Building Effective Agents](https://www.anthropic.com/research/building-effective-agents):

1. **Routing** — Classify input, direct it to the right handler
2. **Orchestrator-Workers** — Central LLM dynamically dispatches workers

We already use Orchestrator-Workers (ORION + specialists). The key addition is
**Routing** before orchestration, plus **Dynamic Tool Selection** so ORION adapts
to different situations instead of always having the same fixed tool set.

No custom frameworks. Just composing official patterns.

### Key Anthropic Principles Applied

- *"Start simple. Add complexity only when it demonstrably improves outcomes."*
- *"Simple fact-finding requires just 1 agent. Direct comparisons might need 2-4."*
- Anthropic's own research system: 1 lead + 3-5 subagents dynamically, not statically

## Agent Team: 4 Agents

```
┌─────────┐
│  ORION  │  Orchestration — dynamic tool selection, quality gates
├─────────┤
│  SCOUT  │  Analysis & Extraction (from any source type)
│  SPARK  │  Use Case Generation + Brainstorming
│  PRISM  │  Evaluation + Ranking (combined, was PRISM + COMPASS)
└─────────┘
```

### Why 4 and not more

| Removed | Reason |
|---------|--------|
| **COMPASS** (Ranker) | Ranking is aggregation of PRISM's scores — same LLM call, not a separate cognitive task. Merged into PRISM. |
| **ATLAS** (Synthesizer) | Scope is Use Cases only. Synthesis across solutions/roadmaps not needed yet. Add later if proven necessary. |
| **FORGE** (Solutions) | Out of scope. Use Cases only. |
| **NAVIGATOR** (Roadmaps) | Out of scope. Use Cases only. |

### Agent Responsibilities

**ORION (Coordinator):**
- Conversation partner for the consultant
- Decides dynamically which tools/sequences to use
- Quality gates after each specialist
- Extended thinking for reasoning about next steps

**SCOUT (Extractor):**
- Reads any source (transcript, questionnaire, notes, documents)
- Extracts pain points, processes, opportunities
- Pipeline mode: forced tool use, structured JSON output
- Chat mode: discuss analysis with consultant directly

**SPARK (Generator):**
- Generates 8-15 AI use cases from extracted insights
- Also handles brainstorming from free-form input (pain points, notes)
- Pipeline mode: forced tool use, structured JSON output
- Chat mode: creative brainstorming dialogue with consultant

**PRISM (Evaluator + Ranker):**
- Evaluates use cases: feasibility, business impact, complexity (scores 1-10)
- Ranks evaluated use cases: weighted composite score, Top 5 selection
- Pipeline mode: forced tool use, structured JSON output (scores + ranking)
- Chat mode: discuss evaluation criteria and trade-offs with consultant

## Problem Statement

The current system has ORION with 4 hardcoded specialist tools. This works for
one flow (Interview → Extract → Generate → Evaluate → Rank) but cannot handle:

1. **Different input types** — Questionnaires, notes, documents (not just transcripts)
2. **Different agent combinations** — Sometimes only SPARK, sometimes SCOUT + SPARK
3. **Direct agent conversations** — Consultant wants to brainstorm with SPARK directly
4. **PRISM + COMPASS redundancy** — Two agents for one cognitive task (evaluate + rank)

### Current State vs. Target

| Aspect | Now | Target |
|--------|-----|--------|
| Agents | 6 (including redundant COMPASS + unused ATLAS) | 4 focused agents |
| ORION's tools | Always the same 4 | Change based on context |
| Input | Only transcripts | Any text source |
| Agent combinations | Fixed pipeline only | Multiple predefined sequences |
| Direct agent chat | Not possible | Opt-in system prompt switch |
| PRISM | Only evaluates, COMPASS ranks separately | PRISM evaluates AND ranks |

## Architecture

### Routing + Dynamic Orchestrator-Workers

```
┌──────────────────────────────────────────────────────────────────┐
│  ORION (Coordinator) — always the conversation partner           │
│                                                                  │
│  Receives DYNAMIC TOOLS based on:                                │
│  • What data exists for this client                              │
│  • What the consultant just asked for                            │
│                                                                  │
│  Available tools change per LLM call:                            │
│  ┌──────────────────┐  ┌──────────────────────────────────────┐  │
│  │ No data yet?     │  │ Extraction exists?                   │  │
│  │ → analyse_source │  │ → brainstorm_use_cases               │  │
│  │   (any type)     │  │ → evaluate_use_cases                 │  │
│  └──────────────────┘  └──────────────────────────────────────┘  │
│                                                                  │
│  Each tool internally runs a predefined agent sequence:          │
│  "analyse_source"        → SCOUT → SPARK → PRISM                │
│  "brainstorm_use_cases"  → SPARK → PRISM                        │
│  "evaluate_use_cases"    → PRISM alone                           │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│  AGENT POOL (4 agents)                                           │
│                                                                  │
│  ┌───────┐  ┌───────┐  ┌───────┐                                │
│  │ SCOUT │  │ SPARK │  │ PRISM │                                 │
│  └───────┘  └───────┘  └───────┘                                 │
│                                                                  │
│  Each agent has two modes:                                       │
│  • Pipeline: structured output (forced tool use)                 │
│  • Chat: free conversation (when consultant talks directly)      │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│  DIRECT AGENT CHAT (opt-in)                                      │
│                                                                  │
│  Consultant explicitly switches: "Ich will mit SPARK reden"      │
│  → Same chat endpoint, different system prompt                   │
│  → Agent has own persona, access to client data                  │
│  → No coordinator overhead                                       │
└──────────────────────────────────────────────────────────────────┘
```

### Anthropic Pattern Mapping

| What we do | Official pattern | How |
|------------|-----------------|-----|
| ORION picks the right sequence | **Routing** | Dynamic tool set based on client state |
| ORION dispatches specialists | **Orchestrator-Workers** | tool_choice: auto, ORION decides |
| Specialists produce structured output | **Prompt Chaining** | Forced tool use, sequential stages |
| ORION checks quality after each stage | **Evaluator-Optimizer** | Quality gates, request_rerun tool |

## Requirements

### R1: Agent Registry

**What:** One file that defines all 4 agents — their prompts, tools, and capabilities.

```typescript
interface AgentDefinition {
  id: AgentId;                  // 'coordinator' | 'extractor' | 'generator' | 'evaluator'
  profile: AgentProfile;        // Name, persona, avatar (exists already)
  prompts: {
    pipeline: string;           // For structured work (forced tool use)
    conversational: string;     // For direct chat with consultant
  };
  tools: {
    pipeline: Tool[];           // Structured output tools
    conversational: Tool[];     // Freer tools for chat mode
  };
  inputTypes: InputType[];      // What this agent can process
  execute: (input: AgentInput, context: ExecutionContext) => Promise<AgentResult>;
}
```

**Why:** Currently agents are scattered across `specialists.ts`, `stages/*.ts`,
`agent-profiles.ts`, and inline in chat routes. With a registry: one file, one object.

**Acceptance Criteria:**
- All 4 agents in one registry file
- New agent = new object, no other file changes
- Both pipeline and conversational system prompts per agent

### R2: Agent Sequences

**What:** Simple config objects that define which agents run in which order.

```typescript
interface AgentSequence {
  id: string;
  name: string;
  description: string;
  agents: AgentId[];                    // Ordered list
  inputTypes: InputType[];
  availableWhen: (data: ClientData) => boolean;
}

const SEQUENCES: AgentSequence[] = [
  {
    id: 'analyse-source',
    name: 'Quellen-Analyse',
    description: 'Analysiert eine Quelle und generiert bewertete Use Cases',
    agents: ['extractor', 'generator', 'evaluator'],
    inputTypes: ['transcript', 'questionnaire', 'notes', 'document'],
    availableWhen: () => true,
  },
  {
    id: 'brainstorm-use-cases',
    name: 'Use-Case-Brainstorming',
    description: 'Generiert Use Cases aus Pain Points oder freiem Input',
    agents: ['generator', 'evaluator'],
    inputTypes: ['pain-points', 'notes', 'free-text'],
    availableWhen: () => true,
  },
  {
    id: 'evaluate-use-cases',
    name: 'Bewertung',
    description: 'Bewertet und ranked bestehende Use Cases',
    agents: ['evaluator'],
    inputTypes: ['use-cases'],
    availableWhen: (data) => data.useCases.length > 0,
  },
];
```

**Acceptance Criteria:**
- 3 sequences covering all Use Case workflows
- New sequence = new object, no code changes elsewhere
- Sequence availability computed from client data

### R3: Dynamic Tool Selection for ORION

**What:** Before each LLM call, compute which tools ORION gets.

```typescript
function getToolsForOrion(clientData: ClientData): Tool[] {
  const queryTools = [...ALWAYS_AVAILABLE_QUERY_TOOLS];

  const sequenceTools = SEQUENCES
    .filter(seq => seq.availableWhen(clientData))
    .map(seq => ({
      name: `run_${seq.id}`,
      description: seq.description,
      input_schema: { /* based on seq.inputTypes */ }
    }));

  return [...queryTools, ...sequenceTools];
}
```

**Acceptance Criteria:**
- ORION only sees tools that make sense right now
- Computed from sequences + client data (no manual filtering)
- Query tools always available
- ORION decides autonomously (tool_choice: auto)

### R4: Dual-Mode Agents

**What:** Every agent has pipeline mode (structured) and chat mode (conversational).

**Pipeline Mode** (same as today):
- Forced tool use, structured JSON output
- Called by a sequence

**Conversational Mode** (new):
- Consultant explicitly switches to this agent
- Agent's persona active (SPARK is creative, PRISM is analytical)
- Free dialogue, access to client data
- Same chat endpoint, different system prompt

```typescript
const activeAgent = request.selectedAgentId ?? 'coordinator';
const systemPrompt = AGENT_REGISTRY.get(activeAgent).prompts.conversational;
```

**Acceptance Criteria:**
- Each agent has a conversational system prompt
- Consultant can switch active agent in UI
- Switching back to ORION always possible

### R5: Input Type Flexibility

**What:** SCOUT accepts different input types, not only transcripts.

```typescript
type InputType =
  | 'transcript'       // Interview transcript
  | 'questionnaire'    // Structured survey responses
  | 'notes'            // Free-form notes, meeting minutes
  | 'document'         // Strategy docs, reports
  | 'pain-points'      // Structured pain point list
  | 'use-cases'        // Existing use cases (for re-evaluation)
  | 'free-text';       // Anything else
```

SCOUT gets input-type-specific prompt variants: "analyze this transcript" vs.
"analyze this questionnaire" vs. "extract insights from these notes."

**Acceptance Criteria:**
- SCOUT extracts from any input type (prompt variants in registry)
- SPARK generates use cases from insights regardless of source
- Input type stored with results for traceability

### R6: PRISM Merger (COMPASS → PRISM)

**What:** PRISM now handles both evaluation AND ranking in a single LLM call.

Current state: PRISM evaluates (scores) → COMPASS ranks (aggregates + Top 5)
New state: PRISM evaluates AND ranks in one call.

The tool output schema combines both:
```typescript
{
  evaluatedUseCases: EvaluatedUseCase[],  // With scores
  ranking: {
    methodology: string,
    topFive: RankedUseCase[],              // Top 5 with reasoning
    fullRanking: RankedUseCase[],          // All ranked
  }
}
```

**Acceptance Criteria:**
- PRISM produces evaluation + ranking in one call
- COMPASS agent removed from codebase
- Same or better quality as separate PRISM + COMPASS calls
- Agent Transparency Page updated (5 → 4 agents displayed)

### R7: Sequence Execution (simple loop)

**What:** A function that runs agents in a sequence, one after another.

```typescript
async function runSequence(
  sequenceId: string,
  input: AgentInput,
  callbacks: { onStageComplete: (agentId, result) => void }
): Promise<SequenceResult> {
  const sequence = SEQUENCES.find(s => s.id === sequenceId);
  let previousResult = input;

  for (const agentId of sequence.agents) {
    const agent = AGENT_REGISTRY.get(agentId);
    const result = await agent.execute(previousResult, context);
    previousResult = result;
    callbacks.onStageComplete(agentId, result);
  }

  return previousResult;
}
```

**Acceptance Criteria:**
- Runs any sequence without sequence-specific code
- Streams progress events (SSE)
- Activity logging per stage
- Checkpoint resume (skip completed agents)

### R8: Cross-Sequence Data Sharing

**What:** Results from one sequence available as input to another.

Example: `analyse-source` produces extraction + use cases.
Later, `evaluate-use-cases` can re-evaluate those use cases with different criteria.

**Acceptance Criteria:**
- All sequence outputs persisted in DB (JSONB)
- ORION can reference prior results
- Query tools access results from any sequence

## Non-Functional Requirements

### NF1: Backward Compatibility
- v1.0 SSE pipeline (`/api/pipeline`) continues to work
- v2.0 chat interface continues to work
- Existing pipeline_results data remains accessible

### NF2: Incremental Adoption
- Sequences coexist with current hardcoded pipeline
- Agents migrated one-by-one to registry

### NF3: Performance
- Same or better latency (one fewer agent = one fewer LLM call)
- Dynamic tool selection: negligible overhead

### NF4: Observability
- Activity log captures sequence ID + agent ID
- Agent Transparency Page shows 4 agents

## Migration Strategy

### Phase 1: COMPASS Merger (can start in v2.0)
- [ ] Extend PRISM's tool schema to include ranking output
- [ ] Update PRISM's system prompt to include ranking methodology
- [ ] Remove COMPASS from agent-profiles, pipeline, and UI
- [ ] Verify quality: PRISM+Ranking vs. separate PRISM+COMPASS

### Phase 2: Agent Registry (v3.0 start)
- [ ] Create AgentDefinition type
- [ ] Consolidate agent-profiles + stages + prompts into one registry file
- [ ] Add conversational prompts for SCOUT, SPARK, PRISM
- [ ] Implement Direct Agent Chat (system prompt switching)

### Phase 3: Sequences + Dynamic Tools (v3.0 core)
- [ ] Implement AgentSequence type and SEQUENCES array
- [ ] Build runSequence() function
- [ ] Migrate interview-analysis to sequence format
- [ ] Add brainstorming and evaluation sequences
- [ ] Dynamic tool selection for ORION (getToolsForOrion)
- [ ] Input type flexibility for SCOUT

## Future Expansion (only when proven necessary)

If the system needs to go beyond Use Cases:

| Capability | Agent needed | When to add |
|------------|-------------|-------------|
| Strategic synthesis | ATLAS | When cross-source insights needed at executive level |
| Solution design | FORGE or SPARK variant | When "Design AI solutions" becomes a requirement |
| Roadmap planning | NAVIGATOR | When timeline/dependency planning is needed |

Each addition = one new AgentDefinition + one new AgentSequence. No architecture changes.

## Open Questions

1. **PRISM quality:** Does combined evaluate+rank perform as well as separate calls? Must validate.
2. **Agent memory:** Should PRISM remember evaluation patterns across projects?
3. **Custom sequences:** Should consultants compose custom agent sequences?

## References

- [Anthropic: Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — official patterns
- [Anthropic: Multi-Agent Research System](https://www.anthropic.com/engineering/multi-agent-research-system) — dynamic agent count in practice
- [Anthropic: Effective Harnesses for Long-Running Agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) — single agent vs. multi-agent
- Current architecture: `.planning/research/ARCHITECTURE.md`
