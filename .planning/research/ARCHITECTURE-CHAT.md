# Architecture Patterns: Agent-First Chat UI

**Domain:** Conversational chat interface for multi-agent systems
**Researched:** 2026-02-11
**Confidence:** HIGH (patterns validated from Claude Code, existing codebase, Vercel AI SDK patterns)

## Recommended Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                       Chat UI Layer                          │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────────────┐│
│  │ Message    │  │ Rich Message │  │ Conversation         ││
│  │ Input      │→│ Renderer     │→│ History Sidebar      ││
│  └────────────┘  └──────────────┘  └──────────────────────┘│
└─────────────────────────────────────────────────────────────┘
                            ↕ SSE streaming
┌─────────────────────────────────────────────────────────────┐
│               Chat Route Handler (/api/chat)                 │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ Vercel AI SDK streamText()                             │ │
│  │   - Message management                                 │ │
│  │   - Streaming coordination                             │ │
│  │   - Tool execution router                              │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────┐
│         Coordinator Agent (existing, enhanced)               │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────────────┐  │
│  │ Extended │  │ Tool     │  │ Conversational Response  │  │
│  │ Thinking │→│ Choice   │→│ OR Specialist Dispatch   │  │
│  └──────────┘  └──────────┘  └──────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────┐
│         Specialist Agents (existing, unchanged)              │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────────┐    │
│  │ Extractor  │  │ Generator    │  │ Evaluator        │    │
│  │ (forced    │  │ (forced      │  │ (forced          │    │
│  │  tool use) │  │  tool use)   │  │  tool use)       │    │
│  └────────────┘  └──────────────┘  └──────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────┐
│                   Persistence Layer                          │
│  ┌────────────────┐  ┌─────────────┐  ┌──────────────────┐ │
│  │ conversations  │  │ pipelines   │  │ activity_log     │ │
│  │ (JSONB)        │←→│ (existing)  │←→│ (existing)       │ │
│  └────────────────┘  └─────────────┘  └──────────────────┘ │
│                    Supabase PostgreSQL                       │
└─────────────────────────────────────────────────────────────┘
```

## Component Boundaries

### Chat UI Layer (Client Components)

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| **ChatContainer** | Layout, conversation state, SSE subscription | MessageList, MessageInput, ConversationSidebar |
| **MessageList** | Render message history, auto-scroll | MessageRenderer |
| **MessageRenderer** | Discriminate message type, render appropriate component | UseCaseCard, InsightSummary, ActivityIndicator |
| **MessageInput** | User input, file upload, send message | `/api/chat` route |
| **ConversationSidebar** | List past conversations, load/create | `/api/conversations` route |

### Chat Route Handler (Server)

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| **POST /api/chat** | Stream coordinator responses, manage tools | Coordinator agent, Supabase (conversations) |
| **Tool executor** | Route tool calls to specialists or pipeline | Specialist agents, `/api/pipeline` |
| **Message persister** | Save messages to Supabase on each turn | Supabase conversations table |

### Agent Layer (Existing, Enhanced)

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| **Coordinator** | Conversational + orchestration mode | Specialists, Chat route |
| **Specialists** | Focused analysis (extraction, generation, etc.) | Coordinator only |
| **Activity logger** | Track agent actions for transparency | Supabase activity_log |

## Data Flow

### Conversational Flow (Simple Question)

```
User: "What's in this transcript?"
  ↓
ChatContainer sends message via useChat hook
  ↓
POST /api/chat receives message
  ↓
streamText() calls Coordinator with message history
  ↓
Coordinator analyzes (extended thinking)
  ↓
Coordinator responds conversationally (no tool call)
  ↓
Response streams via SSE to ChatContainer
  ↓
MessageRenderer displays text message
  ↓
Message persisted to Supabase conversations table
```

### Specialist Invocation Flow (Analysis Request)

```
User: "Analyze this transcript for AI use cases"
  ↓
POST /api/chat → streamText() → Coordinator
  ↓
Coordinator decides: "Need extract_insights first"
  ↓
Coordinator calls extract_insights tool
  ↓
Tool executor routes to existing executeSpecialist()
  ↓
Specialist runs with forced tool_choice (existing logic)
  ↓
Structured output (ExtractionResult) returned to coordinator
  ↓
Coordinator enriches message metadata: { type: 'extraction_result', data: {...} }
  ↓
Message streams to chat UI
  ↓
MessageRenderer switches on metadata.type
  ↓
Renders <InsightSummary> component
  ↓
Coordinator suggests next step: "Generate use cases?"
```

### Pipeline Hybrid Flow (Full Analysis)

```
User: "Run full analysis pipeline"
  ↓
Coordinator calls start_pipeline tool
  ↓
Tool executor:
  1. POST to existing /api/pipeline
  2. Returns pipeline_id to coordinator
  ↓
Coordinator responds: "Started pipeline {id}, monitoring..."
  ↓
ChatContainer subscribes to pipeline SSE (/api/pipeline/{id})
  ↓
Pipeline events (activity_log, checkpoints) stream into chat
  ↓
Each event rendered as appropriate component:
  - thinking → <ThinkingIndicator>
  - tool_call → <SpecialistActivity>
  - checkpoint → <StageComplete>
  - done → <PipelineResults> expandable card
  ↓
User can interact with results conversationally
```

## Patterns to Follow

### Pattern 1: Hybrid Coordinator Mode

**What:** Coordinator operates in two modes within same conversation.

**When:** User switches between questions and analysis requests.

**Implementation:**
```typescript
// In streamText() system prompt
const CONVERSATIONAL_COORDINATOR_PROMPT = `
You are a coordinator agent in a consulting chat. You can:

1. RESPOND CONVERSATIONALLY for questions, clarifications, follow-ups
2. INVOKE SPECIALISTS when analysis is needed
3. START PIPELINES for full multi-stage analysis

Decide based on user intent:
- Simple question? Respond directly.
- Needs extraction? Call extract_insights.
- Needs full analysis? Call start_pipeline.
`;
```

**Why:** Preserves existing specialist logic while adding conversational layer.

### Pattern 2: Metadata-Driven Rich Rendering

**What:** Messages carry type discriminator in metadata for custom rendering.

**When:** Specialists return structured data that needs specialized UI.

**Implementation:**
```typescript
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  metadata?: {
    type?: 'text' | 'extraction_result' | 'use_cases' | 'activity' | 'pipeline_started';
    data?: unknown;
  };
}

function MessageRenderer({ message }: { message: ChatMessage }) {
  if (!message.metadata?.type) return <TextMessage content={message.content} />;

  switch (message.metadata.type) {
    case 'extraction_result':
      return <InsightSummary extraction={message.metadata.data as ExtractionResult} />;
    case 'use_cases':
      return <UseCaseCards useCases={message.metadata.data as UseCase[]} />;
    case 'activity':
      return <SpecialistActivity activity={message.metadata.data as ActivityLogEntry} />;
    default:
      return <TextMessage content={message.content} />;
  }
}
```

**Why:** Keeps message structure simple while enabling rich UI. No complex message type hierarchy.

### Pattern 3: Progressive Disclosure for Pipeline Results

**What:** Full pipeline results render as collapsed card, expand on demand.

**When:** Pipeline completes with all stages (extraction, use cases, evaluation, ranking).

**Implementation:**
```typescript
function PipelineResultsCard({ pipelineId, completedStages }: Props) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card>
      <CardHeader onClick={() => setExpanded(!expanded)}>
        <h3>Pipeline Complete</h3>
        <Badge>{completedStages.useCases.length} use cases generated</Badge>
      </CardHeader>
      {expanded && (
        <CardContent>
          <Tabs>
            <Tab label="Insights">
              <InsightsSummary extraction={completedStages.extraction} />
            </Tab>
            <Tab label="Use Cases">
              <UseCaseCards useCases={completedStages.useCases} />
            </Tab>
            <Tab label="Rankings">
              <RankingTable ranking={completedStages.ranking} />
            </Tab>
          </Tabs>
        </CardContent>
      )}
    </Card>
  );
}
```

**Why:** Keeps chat readable, lets user explore results without overwhelming the timeline.

### Pattern 4: Conversation-Scoped State

**What:** Each conversation has independent state, no global shared state.

**When:** User switches between conversations or creates new ones.

**Implementation:**
```typescript
// Supabase schema
interface ConversationRecord {
  id: string;
  messages: ChatMessage[];
  // NO global state, NO cross-conversation memory
}

// React state
function ChatContainer() {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const { messages, sendMessage } = useChat({
    api: '/api/chat',
    body: { conversationId },
    // Each conversation ID creates independent message history
  });
}
```

**Why:** Simplicity. No cross-conversation contamination, no complex state sync.

### Pattern 5: Checkpoint Resume from Chat

**What:** If pipeline fails mid-execution, user can resume from chat.

**When:** Network failure, API timeout, user abort.

**Implementation:**
```typescript
// User says: "Resume pipeline {id}"
// Coordinator tool:
{
  name: 'resume_pipeline',
  execute: async ({ pipelineId }) => {
    const pipeline = await loadPipeline(pipelineId);
    const completedStages = extractCompletedStages(pipeline);

    // POST to /api/pipeline with checkpoint state
    const response = await fetch('/api/pipeline', {
      method: 'POST',
      body: JSON.stringify({
        transcript: pipeline.transcript,
        completedStages,
      }),
    });

    return { status: 'resumed', pipelineId };
  },
}
```

**Why:** Leverages existing checkpoint system, no new persistence layer.

## Anti-Patterns to Avoid

### Anti-Pattern 1: Tight Coupling Between Chat and Specialists

**What goes wrong:** Chat UI directly imports and calls specialist functions.

**Why bad:** Breaks existing architecture, creates parallel execution paths, loses activity logging.

**Instead:** Always route through coordinator. Chat → Coordinator → Specialists. Coordinator remains single orchestration point.

### Anti-Pattern 2: Reimplementing SSE Streaming

**What goes wrong:** Custom WebSocket or polling implementation instead of using Vercel AI SDK's SSE.

**Why bad:** Existing `/api/pipeline` already uses SSE successfully. Mixing protocols creates confusion. Vercel AI SDK's SSE is production-tested.

**Instead:** Use `useChat` hook (Vercel AI SDK) for chat messages, keep existing SSE for pipeline events. Both are SSE under the hood.

### Anti-Pattern 3: Storing Entire Conversation in Client State

**What goes wrong:** `useState()` holds full message history, grows unbounded.

**Why bad:** Memory leak, slow rendering, lost on refresh.

**Instead:** Persist to Supabase on each message, load conversation on mount, paginate history if needed.

### Anti-Pattern 4: Complex Message Type Hierarchy

**What goes wrong:** Creating classes/interfaces for every message variant (TextMessage, ToolCallMessage, ResultMessage, etc.).

**Why bad:** Over-engineering. Typescript union types and metadata discriminators are simpler.

**Instead:** Single `ChatMessage` interface with optional metadata field for type discrimination.

### Anti-Pattern 5: Premature Conversation Search

**What goes wrong:** Adding vector embeddings + semantic search before validating users need it.

**Why bad:** Adds complexity (vector DB, embedding pipeline, search UI). Claude's 200K context window sufficient for full conversation history (50+ messages).

**Instead:** Defer until users have 100+ conversations. Simple chronological list + filter-by-date sufficient for MVP.

## Scalability Considerations

| Concern | At 10 conversations | At 100 conversations | At 1000+ conversations |
|---------|---------------------|----------------------|------------------------|
| **Conversation loading** | Load all in sidebar | Paginate sidebar (20 per page) | Add filters (date range, search) |
| **Message history** | Load full conversation | Same (200K context sufficient) | Consider conversation summarization for context |
| **JSONB storage** | ~10 KB per conversation | ~1 MB total (trivial) | ~10 MB (still trivial for Postgres JSONB) |
| **Supabase queries** | No indexes needed | Add index on updated_at | Add composite indexes for filters |
| **Real-time updates** | Not needed (single user) | Not needed | Consider Supabase Realtime if multi-user |

## Integration Points with Existing System

### Preserved (No Changes)

| Component | Status | Notes |
|-----------|--------|-------|
| **Specialist logic** | Unchanged | Keep existing `executeSpecialist()` function |
| **Activity logging** | Unchanged | Continue logging to activity_log table |
| **Pipeline checkpoints** | Unchanged | Existing CompletedStages system works as-is |
| **Zod schemas** | Unchanged | Existing validation schemas for specialist outputs |
| **Forced tool_choice** | Unchanged | Specialists still use `tool_choice: { type: 'tool', name }` |

### Enhanced (Additive Changes)

| Component | Enhancement | Why |
|-----------|-------------|-----|
| **Coordinator prompt** | Add conversational mode instructions | Enable direct responses without always calling specialists |
| **Coordinator tools** | Add `start_pipeline` tool | Hybrid approach: chat can spawn full pipelines |
| **Activity log** | Add optional conversation_id column | Link agent activity to chat conversations |
| **Pipelines table** | Add optional conversation_id column | Link pipeline runs to chat sessions |

### New (Fresh Components)

| Component | Purpose | Dependencies |
|-----------|---------|--------------|
| **POST /api/chat** | Chat route handler | Vercel AI SDK, existing coordinator |
| **GET /api/conversations** | List conversations | Supabase conversations table |
| **conversations table** | Chat persistence | New Supabase migration |
| **ChatContainer component** | Chat UI root | useChat hook, MessageRenderer |

## Sources

- Existing codebase architecture (coordinator.ts, specialists.ts, pipeline route)
- Vercel AI SDK patterns (training data from Jan 2025)
- Claude Code UX patterns (direct experience)
- Anthropic "Building Effective Agents" orchestrator-workers pattern

---
*Architecture patterns for: Agent-First Chat UI*
*Researched: 2026-02-11*
*Confidence: HIGH — Patterns validated from existing system + proven chat UI architectures*
