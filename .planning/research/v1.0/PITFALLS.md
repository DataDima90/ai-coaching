# Pitfalls Research: Adding Agent-First Chat UI to Multi-Agent Pipeline

**Domain:** Conversational Chat Interface Integration for Existing Coordinator-Specialist Pipeline
**Researched:** 2026-02-11
**Confidence:** HIGH

## Executive Summary

Adding a conversational chat interface to an existing pipeline-based multi-agent system introduces **integration complexity** far beyond building a standard chatbot. The core challenge is reconciling two different execution models: pipeline (structured, deterministic, checkpoint-based) and conversational (stateful, iterative, user-driven). This research focuses on pitfalls specific to integrating Vercel AI SDK into an existing Anthropic SDK coordinator-specialist system, maintaining backwards compatibility, and preventing dual-SDK conflicts.

**Critical finding:** Most failures occur not from chat UI implementation, but from **architectural impedance mismatch**—trying to force pipeline semantics into conversation semantics or vice versa. The key is maintaining both modes independently while sharing core agent logic.

---

## Critical Pitfalls

### Pitfall 1: SDK Streaming Protocol Conflict

**What goes wrong:**
Vercel AI SDK's `streamText()` returns a specific streaming format (`TextStreamPart[]`) incompatible with your existing SSE event structure (`SSEEvent` union type). Attempting to merge both creates broken streams where activity log entries, checkpoints, and notifications fail to parse on the client side. The chat UI receives events it can't interpret, and the pipeline UI receives chat-specific tokens it doesn't understand.

**Why it happens:**
Developers assume both streaming protocols can coexist by "just merging the events," not realizing that Vercel AI SDK controls the entire response stream format when using `useChat()`. Your current system streams `ActivityLogEntry`, `checkpoint`, `notification` events via manual SSE encoding. Vercel AI SDK streams `0:"text-delta"`, `2:"tool-call"`, etc. These are fundamentally incompatible wire formats.

**How to avoid:**
- **Separate endpoints:** Keep `/api/pipeline` (custom SSE) for pipeline mode, create `/api/chat` (Vercel AI SDK) for chat mode
- **Shared agent core:** Both endpoints call the same `runCoordinatorLoop()` but wrap it differently
- **Protocol adapters:** Create adapter layer that translates between Anthropic SDK responses and Vercel AI SDK's expected format
- **Never mix streams:** Don't try to use Vercel AI SDK's streaming for pipeline mode or vice versa

```typescript
// RIGHT: Separate endpoints with protocol adapters
// /api/chat/route.ts - Vercel AI SDK
import { streamText } from 'ai';

export async function POST(req: Request) {
  return streamText({
    model: anthropic('claude-sonnet-4-5'),
    messages: await req.json(),
    // Vercel AI SDK controls stream format
  });
}

// /api/pipeline/route.ts - Custom SSE (keep existing)
export async function POST(req: Request) {
  const stream = new ReadableStream({
    async start(controller) {
      for await (const event of runCoordinatorLoop(...)) {
        controller.enqueue(`data: ${JSON.stringify(event)}\n\n`);
      }
    }
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
}
```

**Warning signs:**
- Client console errors: "Unexpected token in JSON"
- Chat UI shows raw SSE event objects as messages
- Pipeline activity log shows text deltas instead of structured entries
- `useChat()` hook never updates messages state
- EventSource parse errors in browser DevTools

**Phase to address:**
Phase 1 (Foundation/Architecture) — Decide dual-endpoint vs. unified strategy upfront. Refactoring later requires rewriting all client code.

---

### Pitfall 2: Tool Execution Ownership Conflict

**What goes wrong:**
Your existing coordinator uses `tool_choice: auto` with manual tool execution via `executeSpecialist()`. Vercel AI SDK also wants to execute tools automatically via its `tools` config and `maxSteps` parameter. Both try to handle the same tool calls, causing duplicated specialist invocations, lost state updates, or the coordinator making decisions based on stale data because Vercel AI SDK already executed the tool but didn't update `CoordinatorState`.

**Why it happens:**
Anthropic SDK returns `tool_use` blocks that you manually handle in coordinator loop. Vercel AI SDK's `streamText()` with `tools` parameter automatically executes tools and continues the loop internally. When migrating coordinator to `streamText()`, developers keep the manual `executeSpecialist()` logic, not realizing Vercel AI SDK already ran the tools. Result: double execution or coordinator never receives tool results.

**How to avoid:**
- **Option A (recommended):** Keep coordinator manual tool execution, use Vercel AI SDK only for UI layer (streaming text/tool-call status)
  - Coordinator stays unchanged
  - Vercel AI SDK wraps responses for UI rendering
  - Tools are not registered with Vercel AI SDK
- **Option B:** Migrate coordinator to Vercel AI SDK tool execution fully
  - Remove manual `executeSpecialist()` loop
  - Register specialists as Vercel AI SDK tools
  - `CoordinatorState` mutations happen inside tool functions
  - **Caution:** Loses your existing checkpoint/notification/activity-log granularity

**Recommended approach (Option A):**
```typescript
// Coordinator stays unchanged — manual tool execution
// Adapter for chat UI
import { streamText } from 'ai';

export async function POST(req: Request) {
  const { messages } = await req.json();
  const lastMessage = messages[messages.length - 1];

  // Run coordinator manually (existing logic)
  const coordinatorResponse = await runCoordinatorTurn(lastMessage.content);

  // Stream response through Vercel AI SDK for UI compatibility
  return streamText({
    model: anthropic('claude-sonnet-4-5'),
    messages: [
      { role: 'user', content: lastMessage.content },
      { role: 'assistant', content: coordinatorResponse.text }
    ],
    // NO tools registered — already handled manually
  });
}
```

**Warning signs:**
- Specialists run twice (check activity log for duplicate entries)
- State mutations lost (checkpoint shows stale data)
- Tool call status never resolves in UI
- Errors like "tool_use_id not found"
- Coordinator reasoning references tool results it never received

**Phase to address:**
Phase 1 (Foundation) — Decide tool execution ownership before writing any chat route code. Option A preserves existing system with minimal risk. Option B requires full coordinator rewrite and should only be attempted if existing system has known issues.

---

### Pitfall 3: Conversational State vs. Pipeline State Confusion

**What goes wrong:**
Your `CoordinatorState` object is designed for single-execution pipelines: one transcript in, one result out. Conversations require accumulating multi-turn history while maintaining pipeline progress. Developers add chat messages to `CoordinatorState` or try to persist chat history in the `pipelines` table, creating schema mismatches where `transcript` field contains serialized chat JSON, checkpoint state can't be resumed because messages are missing, or pipeline history UI shows chat messages instead of transcript analysis.

**Why it happens:**
Existing `CoordinatorState.transcript` is a string. Chat mode needs `ConversationMessage[]`. Developers take shortcuts: serialize messages as JSON string into `transcript`, or create parallel state management, causing state sync issues. The `pipelines` table schema expects single transcript input, not multi-turn conversations.

**How to avoid:**
- **Separate data models:** `PipelineExecution` (single-shot) vs. `Conversation` (multi-turn)
- **New DB table:** `conversations` with `messages` JSONB column
- **Shared specialist state:** Both modes update `extraction`, `use_cases`, etc., but store differently
- **Context window management:** Pipeline mode = full transcript. Chat mode = sliding window of last N turns + current results

```typescript
// New conversation table schema
interface ConversationRecord {
  id: string;
  messages: ChatMessage[];  // Full history
  current_pipeline_state: CompletedStages | null;  // Latest pipeline state
  created_at: string;
  updated_at: string;
}

// Separate from PipelineRecord
interface PipelineRecord {
  id: string;
  transcript: string;  // Original single input
  extraction: ExtractionResult | null;
  // ... rest unchanged
}

// Chat handler builds context from conversation
async function buildCoordinatorContext(conversationId: string) {
  const conv = await loadConversation(conversationId);
  const lastNTurns = conv.messages.slice(-10);  // Sliding window
  return {
    conversationHistory: lastNTurns,
    currentState: conv.current_pipeline_state ?? {}
  };
}
```

**Warning signs:**
- Pipeline UI breaks when loading chat-created records
- Resume from checkpoint fails with "invalid transcript format"
- Database errors: "column transcript cannot be null" when saving chat messages
- Context window exceeded errors (tried to stuff 50-turn conversation into transcript field)
- Activity log shows mixed pipeline and chat events with no clear separation

**Phase to address:**
Phase 1 (Foundation) — Create `conversations` table before building chat features. Adding it later requires data migration and complex backwards compatibility logic.

---

### Pitfall 4: Checkpoint Resume in Conversational Context Fails

**What goes wrong:**
Your pipeline checkpoint system saves `CompletedStages` with extraction/use cases/etc. and resumes by passing them to `runCoordinatorLoop()`. In chat mode, a user says "now refine the extraction" after 5 conversation turns. The coordinator re-runs extraction, but when you try to resume the checkpoint, you've lost the conversation context—coordinator doesn't know which messages led to this state, user's refinement requests are gone, and the coordinator starts from scratch or applies refinements to the wrong data.

**Why it happens:**
Checkpoints store **results** but not **conversational intent**. Pipeline mode: checkpoint = "these stages are done." Chat mode: checkpoint = "these stages are done AND user asked for X, Y, Z refinements via messages 3, 7, 12." Resuming from checkpoint without message history loses the "why" behind the current state.

**How to avoid:**
- **Conversation-aware checkpoints:** Save conversation ID + message range with each checkpoint
- **Resume includes history:** Load full conversation, reconstruct message context, then apply checkpoint state
- **Checkpoint annotations:** Store user intent/refinement requests in checkpoint metadata

```typescript
interface ConversationalCheckpoint {
  // Existing pipeline state
  completedStages: CompletedStages;

  // NEW: Conversation context
  conversationId: string;
  messageIdRange: { from: string; to: string };  // Which messages led here
  userIntents: string[];  // "refine extraction", "focus on pain points", etc.

  // Needed for resume
  createdAt: string;
}

async function resumeFromCheckpoint(checkpoint: ConversationalCheckpoint) {
  // Load conversation history
  const conversation = await loadConversation(checkpoint.conversationId);
  const relevantMessages = conversation.messages.filter(msg =>
    msg.id >= checkpoint.messageIdRange.from &&
    msg.id <= checkpoint.messageIdRange.to
  );

  // Reconstruct context
  const context = {
    messages: relevantMessages,
    state: checkpoint.completedStages,
    priorIntents: checkpoint.userIntents
  };

  // Resume with full context
  return continueCoordinatorLoop(context);
}
```

**Warning signs:**
- User says "make it more detailed" but coordinator generates brand new results
- Refinement requests lost on resume
- Coordinator asks for transcript again mid-conversation
- Checkpoint resume works in pipeline UI but not chat UI
- Error: "Cannot resume: missing conversation context"

**Phase to address:**
Phase 2 (Chat Implementation) — Extend checkpoint system before building resume functionality. Retrofitting is complex because existing checkpoints lack conversation metadata.

---

### Pitfall 5: Chat UI Renders Pipeline Results as Text Blob

**What goes wrong:**
Coordinator completes extraction (structured JSON with pain points, processes, opportunities) and the chat UI displays it as a wall of JSON text or generic "Stage completed" message instead of rendering rich components (cards, tables, visualizations). Users see `{painPoints: [{id: "...", description: "...", ...}]}` in the chat bubble, making chat mode strictly worse UX than pipeline mode.

**Why it happens:**
Vercel AI SDK's `useChat()` expects text responses. Your coordinator generates tool results with structured data. Developers either stringify JSON (poor UX) or try to manually inject React components into message content (breaks serialization, can't persist conversations).

**How to avoid:**
- **Message attachments pattern:** Store structured data separately, reference in message
- **Custom message renderer:** Extend chat UI to detect and render structured content
- **Unified results component:** Reuse pipeline results components in chat context

```typescript
// Message with structured attachment
interface ChatMessageWithResults {
  id: string;
  role: 'user' | 'assistant';
  content: string;  // Human-readable summary
  attachments?: {
    type: 'extraction' | 'use_cases' | 'evaluation';
    data: ExtractionResult | UseCase[] | EvaluatedUseCase[];
  }[];
}

// Custom renderer in chat UI
function ChatMessage({ message }: { message: ChatMessageWithResults }) {
  return (
    <div>
      <p>{message.content}</p>
      {message.attachments?.map(att => {
        if (att.type === 'extraction') {
          return <ExtractionResultsCard data={att.data} />;
        }
        if (att.type === 'use_cases') {
          return <UseCasesTable data={att.data} />;
        }
        // ... other types
      })}
    </div>
  );
}
```

**Warning signs:**
- JSON blobs in chat messages
- Users complain chat is "harder to read" than pipeline view
- Copy-pasting results from chat requires manual parsing
- Chat history shows unreadable structured data
- Cannot click into use case details from chat

**Phase to address:**
Phase 3 (UI Implementation) — Build custom message renderer architecture before populating chat with real data. Refactoring message display after launch requires database migration (messages already stored as plain text).

---

### Pitfall 6: Root Layout Chat Sidebar Breaks Pipeline Navigation

**What goes wrong:**
Adding a persistent chat sidebar in `app/layout.tsx` causes the sidebar to render on pipeline pages. Chat state hooks (`useChat()`) initialize even when user is in pipeline mode, creating unnecessary WebSocket connections, stealing keyboard focus, or conflicting with pipeline form state. Users accidentally trigger chat while trying to use pipeline form. Route changes don't clear chat state, so switching between pipeline and chat shows stale data.

**Why it happens:**
React Server Components in Next.js 15+ make global layout state tricky. Developers add `<ChatSidebar />` to root layout assuming it's "always available," not accounting for route-specific state isolation needs. The `useChat()` hook is not conditional, so it runs everywhere.

**How to avoid:**
- **Conditional rendering:** Only render chat sidebar on chat routes
- **Route-based layout:** Use Next.js layout groups `(chat)` and `(pipeline)` with separate layouts
- **Lazy initialization:** Don't call `useChat()` until user explicitly opens chat
- **State isolation:** Separate providers for pipeline and chat contexts

```typescript
// app/(chat)/layout.tsx
export default function ChatLayout({ children }) {
  return (
    <div className="flex">
      <ChatSidebar />
      <main>{children}</main>
    </div>
  );
}

// app/(pipeline)/layout.tsx
export default function PipelineLayout({ children }) {
  return (
    <div className="max-w-7xl mx-auto">
      {children}
      {/* No chat sidebar */}
    </div>
  );
}

// Conditional chat hook
function ChatSidebar() {
  const pathname = usePathname();
  const shouldInitChat = pathname.startsWith('/chat');

  const chat = useChat({
    api: '/api/chat',
    // Only initialize if on chat route
    ...(!shouldInitChat && { keepPreviousMessages: true })
  });

  if (!shouldInitChat) return null;

  return <aside>...</aside>;
}
```

**Warning signs:**
- Pipeline form submission triggers chat API call
- Console errors about WebSocket connections on pipeline pages
- User types in pipeline textarea but chat sidebar scrolls/responds
- Route navigation leaves chat state visible when it shouldn't be
- Performance degradation (multiple concurrent API calls)

**Phase to address:**
Phase 3 (UI Implementation) — Use layout groups from the start. Retrofitting route structure after building shared layout requires moving all page files.

---

### Pitfall 7: Activity Log Events Lost in Chat Mode

**What goes wrong:**
Your current system emits rich `ActivityLogEntry` events (thinking, decision, tool_call, tool_result, checkpoint) that the pipeline UI displays in a live activity log. When using Vercel AI SDK's `streamText()`, these events are not emitted—only text deltas and tool call statuses. Chat mode loses visibility into coordinator reasoning, specialist execution time, checkpoint progress, and error details. Users can't debug why a use case generation failed because there's no activity trace.

**Why it happens:**
Vercel AI SDK's streaming protocol doesn't include custom event types. It streams text (`text-delta`), tool calls (`tool-call`), and tool results (`tool-result`), but not your custom `thinking`, `notification`, or checkpoint events. Developers assume "streaming is streaming" and lose all observability.

**How to avoid:**
- **Parallel event streams:** Chat endpoint also emits SSE events for activity log (separate EventSource)
- **Custom data channel:** Use Vercel AI SDK's experimental `streamData()` for custom events
- **Embedded activity log:** Include thinking/decisions as special message types with metadata

```typescript
// Option A: Dual streams (recommended for rich observability)
// Client side
const chat = useChat({ api: '/api/chat' });
const { activityLog } = useActivityStream(chat.messages[0]?.id);

// /api/chat/route.ts
export async function POST(req: Request) {
  const conversationId = crypto.randomUUID();

  // Start activity log stream (separate endpoint)
  // Client subscribes to /api/chat/[conversationId]/activity

  // Return chat stream
  return streamText({
    model: anthropic('claude-sonnet-4-5'),
    messages: await req.json(),
    onFinish: async (result) => {
      // Emit activity events to separate stream
      await emitActivityEvents(conversationId, result);
    }
  });
}

// Option B: Custom data channel
import { streamText, StreamData } from 'ai';

export async function POST(req: Request) {
  const data = new StreamData();

  const result = await streamText({
    model: anthropic('claude-sonnet-4-5'),
    messages: await req.json(),
    onChunk: ({ chunk }) => {
      // Emit custom activity events
      if (chunk.type === 'tool-call') {
        data.append({
          type: 'activity',
          entry: {
            id: crypto.randomUUID(),
            agent: 'coordinator',
            type: 'tool_call',
            content: `Calling ${chunk.toolName}`
          }
        });
      }
    }
  });

  return result.toDataStreamResponse({ data });
}
```

**Warning signs:**
- Chat UI has no activity log or shows "No activity"
- Cannot see thinking/reasoning in chat mode
- Errors silent—user doesn't know why stage failed
- No progress indication during long operations
- Support tickets: "It's just loading forever" (actually progressing, no visibility)

**Phase to address:**
Phase 2 (Chat Implementation) — Design activity event strategy before building chat endpoint. Adding later requires client-side state management refactor.

---

### Pitfall 8: Conversation Persistence Schema Mismatch

**What goes wrong:**
You persist pipeline executions in `pipelines` table with columns for `extraction`, `use_cases`, etc. (nullable JSONB). For conversations, you create a `conversations` table but reference the same `pipeline_id`, causing foreign key violations, orphaned records, or confusion about whether a conversation "owns" a pipeline or references it. Deleting a pipeline breaks conversation history. Loading conversation tries to join pipeline data but gets mismatched schemas (conversation has partial results, pipeline has full results from different input).

**Why it happens:**
Conversations and pipelines have different lifecycles. Pipeline = single execution, immutable after completion. Conversation = iterative, results change as user refines. Developers try to reuse pipeline persistence logic for conversations, creating hybrid records that don't fit either model cleanly.

**How to avoid:**
- **Separate tables, independent lifecycles:** Conversations don't reference pipelines
- **Conversation snapshots:** Each refinement saves a new snapshot of results (versioned)
- **Shared types, different storage:** Both store `CompletedStages` but in different table structures

```sql
-- Existing pipeline table (single-shot execution)
CREATE TABLE pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transcript TEXT NOT NULL,
  status TEXT NOT NULL,
  extraction JSONB,
  use_cases JSONB,
  evaluated_use_cases JSONB,
  ranking JSONB,
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- NEW conversation table (multi-turn, versioned results)
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  messages JSONB NOT NULL,  -- ChatMessage[]

  -- Current state (latest version)
  current_extraction JSONB,
  current_use_cases JSONB,
  current_evaluated_use_cases JSONB,
  current_ranking JSONB,

  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- History of refinements (versioned snapshots)
CREATE TABLE conversation_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,  -- Which message triggered this snapshot
  extraction JSONB,
  use_cases JSONB,
  evaluated_use_cases JSONB,
  ranking JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- NO foreign key between conversations and pipelines
-- They are independent entities
```

**Warning signs:**
- Foreign key constraint errors when deleting pipelines
- Conversation loads pipeline data that doesn't match current state
- Database has orphaned records (conversation references deleted pipeline)
- Schema migration fails: "column use_cases cannot be null" (mixing required/optional)
- Cannot load conversation history (references broken)

**Phase to address:**
Phase 1 (Foundation) — Design schema before creating `conversations` table. Fixing schema mistakes after data is populated requires complex migration with potential data loss.

---

### Pitfall 9: Vercel AI SDK `maxSteps` Conflicts with Coordinator Loop

**What goes wrong:**
Vercel AI SDK has a `maxSteps` parameter (default 10) that limits multi-step tool execution. Your coordinator loop has `MAX_COORDINATOR_ITERATIONS` (10). When using Vercel AI SDK for chat, both limits apply simultaneously. If coordinator needs 7 turns to complete pipeline (extract → generate → quality check → rerun → generate → rerun → done), and each turn involves multiple internal tool calls, you hit Vercel AI SDK's step limit first, causing premature termination with error "Max steps reached" even though coordinator logic says pipeline should continue.

**Why it happens:**
Two iteration limits stacked: Vercel AI SDK counts tool executions, coordinator counts turns. Developers don't realize Vercel AI SDK's `maxSteps` is independent of coordinator's iteration count. Each specialist tool call counts as a step. One coordinator turn = 1-3 steps (tool call + result + optional rerun). 7 coordinator turns = 14-21 steps, exceeding default limit.

**How to avoid:**
- **Don't use Vercel AI SDK for coordinator execution:** Keep manual coordinator loop (see Pitfall 2)
- **If using Vercel AI SDK tool execution:** Set `maxSteps: 50` or calculate: `MAX_COORDINATOR_ITERATIONS * 3` (worst case)
- **Instrument step counting:** Log both limits and warn when approaching either

```typescript
// If using Vercel AI SDK for tool execution (Option B from Pitfall 2)
import { streamText } from 'ai';

const MAX_COORDINATOR_ITERATIONS = 10;
const STEPS_PER_ITERATION = 3;  // Worst case: tool call + result + rerun

export async function POST(req: Request) {
  return streamText({
    model: anthropic('claude-sonnet-4-5'),
    messages: await req.json(),
    tools: { /* ... */ },
    maxSteps: MAX_COORDINATOR_ITERATIONS * STEPS_PER_ITERATION,  // 30 steps
    onFinish: ({ usage }) => {
      console.log(`Used ${usage.steps} steps of ${MAX_COORDINATOR_ITERATIONS * STEPS_PER_ITERATION}`);
      if (usage.steps > MAX_COORDINATOR_ITERATIONS * STEPS_PER_ITERATION * 0.8) {
        console.warn('Approaching step limit, may need increase');
      }
    }
  });
}

// Better: Don't rely on Vercel AI SDK step limit at all
// Use manual coordinator loop (existing implementation)
```

**Warning signs:**
- Pipeline works in SSE mode but fails in chat mode with "Max steps reached"
- Chat completes extraction but stops before generation (step limit hit)
- Error occurs inconsistently (depends on number of reruns, which varies)
- Coordinator reasoning says "continuing" but execution stops
- Logs show step count: 10/10 when pipeline isn't done

**Phase to address:**
Phase 2 (Chat Implementation) — Decide on Option A (manual loop, no step limit) vs. Option B (Vercel AI SDK loop, tune `maxSteps`). Changing after implementation requires rewriting coordinator invocation logic.

---

### Pitfall 10: Notification Events Not Rendered in Chat

**What goes wrong:**
Your coordinator emits `notify_user` tool calls for proactive observations ("Transcript seems short, expecting fewer use cases"). In pipeline mode, these render as toast notifications via `AgentNotification` component. In chat mode, these events are lost—Vercel AI SDK doesn't have a native "notification" concept, so they either don't appear or render as generic assistant messages without visual distinction, causing users to miss important warnings.

**Why it happens:**
`notify_user` is a custom tool specific to your system. Vercel AI SDK treats it like any other tool call. The tool result goes back to the model but doesn't trigger client-side notifications. Pipeline mode manually maps `type: 'notification'` SSE events to toast UI. Chat mode has no such mapping.

**How to avoid:**
- **Custom message type:** Mark messages with notification metadata
- **Client-side notification handler:** Detect notification messages and render toasts
- **Preserve notification semantics:** Store severity, observation, suggestion fields

```typescript
// Server: Mark notification messages
async function handleNotificationTool(toolCall) {
  return {
    role: 'tool',
    toolCallId: toolCall.id,
    toolName: 'notify_user',
    result: JSON.stringify({
      _notification: true,  // Flag for client
      observation: toolCall.args.observation,
      suggestion: toolCall.args.suggestion,
      severity: toolCall.args.severity
    })
  };
}

// Client: Custom message renderer
function ChatMessage({ message }) {
  // Check if this is a notification
  if (message.toolInvocations) {
    const notifTool = message.toolInvocations.find(
      t => t.toolName === 'notify_user' && t.result?._notification
    );

    if (notifTool) {
      // Render as toast/alert, not chat message
      return (
        <Alert severity={notifTool.result.severity}>
          <AlertTitle>{notifTool.result.observation}</AlertTitle>
          <AlertDescription>{notifTool.result.suggestion}</AlertDescription>
        </Alert>
      );
    }
  }

  // Regular message rendering
  return <div>{message.content}</div>;
}
```

**Warning signs:**
- User doesn't see quality warnings that appear in pipeline mode
- Chat contains generic "Notification sent" messages
- Missing visual distinction for important observations
- User proceeds without seeing coordinator suggestions
- Support: "Why didn't it warn me?" (it did, but wasn't visible)

**Phase to address:**
Phase 3 (UI Implementation) — Build notification detection and rendering before deploying chat to users. Adding later requires retroactively identifying notification messages in history.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| **Reuse pipeline endpoint for chat by adding `?mode=chat` param** | Avoid creating second endpoint | Endpoint complexity explodes, protocol confusion, can't optimize separately | Never — separate endpoints is best practice |
| **Store chat messages as JSON string in pipeline.transcript** | No new table needed | Schema mismatch, broken queries, cannot efficiently search messages, migration pain | Only for throwaway prototype |
| **Skip activity log events in chat mode** | Faster implementation | Loss of observability, debugging nightmare, user frustration | Only if chat is low-usage experimental feature |
| **Use only `useChat()` hook without custom rendering** | Leverage Vercel AI SDK defaults | Plain text JSON blobs, poor UX, user complaints | Only for internal tools, never customer-facing |
| **Single shared state hook for pipeline and chat** | Less code duplication | State conflicts, race conditions, impossible to debug | Never — isolation is critical |
| **No conversation persistence (in-memory only)** | Simple implementation | Lost conversations on refresh, no history, poor UX | Acceptable for MVP if flagged as temporary |
| **Hardcode chat sidebar in root layout** | "Always available" chat | Breaks pipeline UI, route conflicts, hard to remove | Never — use layout groups |
| **Skip checkpoint resume in chat mode** | Simpler state management | User frustration on errors, wasted compute, poor reliability | Only if pipelines are fast (<30s) and rarely fail |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| **Vercel AI SDK + Anthropic SDK** | Try to merge streaming protocols | Separate endpoints with protocol adapters |
| **useChat() + existing state hooks** | Share state between hooks | Separate contexts, no shared state |
| **Tool execution** | Both SDKs execute tools | Single owner (preferably manual execution) |
| **Message persistence** | Reuse pipelines table | New conversations table with proper schema |
| **Activity events** | Assume Vercel AI SDK streams them | Custom data channel or parallel SSE stream |
| **Checkpoint resume** | Pass only `CompletedStages` | Include conversation context (messages, intents) |
| **Notification rendering** | Assume toasts "just work" | Custom message renderer with notification detection |
| **Supabase persistence** | Direct client calls in chat UI | Server-side persistence in route handler |
| **Route layouts** | Shared root layout for all pages | Layout groups `(chat)` and `(pipeline)` |
| **Error handling** | Pipeline errors = chat errors | Separate error types, different UX |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| **Loading full conversation history on every message** | Slow chat response (>5s delay), OOM errors | Sliding window (last 10-20 turns), summarization | >50 messages in conversation |
| **No message pagination** | UI freezes, browser crashes | Virtualized message list, lazy loading | >100 messages |
| **Realtime Supabase subscriptions for every chat** | Database connection limit hit | Connection pooling, batch updates | >50 concurrent users |
| **Streaming full pipeline results in every message** | Massive response payloads, slow streaming | Send diffs/deltas, reference attachments | Use cases >50, extraction >100 pain points |
| **No debouncing on user input** | API spam, rate limits | Debounce 300ms, abort on new input | Fast typers, high concurrency |
| **Coordinator runs in chat route (blocking)** | Vercel timeout (10-900s), poor UX | Background job with progress polling | Pipeline >2 minutes |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| **Client-side conversation access without auth** | Data leakage, unauthorized access to other users' conversations | Row Level Security (RLS) in Supabase, server-side conversation ID validation |
| **No rate limiting on chat endpoint** | API abuse, cost explosion | Rate limit per IP/user: 10 messages/minute, 100/hour |
| **Storing API keys in conversation messages** | Key leakage if conversation is shared/exported | Sanitize message content, redact secrets before persisting |
| **No input sanitization for transcript/messages** | XSS, injection attacks | Sanitize HTML, validate message length (<10k chars), escape user input |
| **Exposing internal agent reasoning in chat UI** | Leaks system architecture, prompt injection vectors | Filter activity log events, show only user-facing content in chat |
| **No conversation ownership enforcement** | Users can access/modify others' conversations | RLS policies: `conversation.user_id = auth.uid()` |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| **No distinction between "thinking" and "responding"** | User assumes nothing is happening, abandons | Show typing indicator during coordinator loop, "Analyzing..." |
| **Tool execution is silent** | No feedback during 30s specialist execution | Stream tool call status: "Running extraction...", progress bar |
| **JSON blobs in chat messages** | Unreadable, frustrating, looks broken | Custom renderers for structured data (cards, tables) |
| **No conversation history UI** | Cannot resume previous conversations, start over every time | Sidebar with conversation list, search, metadata |
| **Chat and pipeline modes are separate** | User doesn't know both exist, or how to switch | Clear navigation, "Switch to chat mode" link in pipeline UI |
| **Cannot export/share results from chat** | User copies JSON manually, error-prone | Export buttons: PDF, JSON, markdown |
| **No way to "undo" refinement** | User refines extraction, regrets it, stuck | Snapshot system with "Revert to version X" |
| **Activity log overwhelms chat UI** | 50 technical log entries between user messages | Collapsible activity sections, "Show details" toggle |

---

## "Looks Done But Isn't" Checklist

- [ ] **Chat UI exists:** But messages render as JSON blobs, not structured components
- [ ] **Streaming works:** But activity log events don't appear (no observability)
- [ ] **Conversations persist:** But can't be resumed after page refresh (missing message context)
- [ ] **Tool calls execute:** But run twice (SDK conflict) or not at all (ownership confusion)
- [ ] **Checkpoints save:** But don't include conversation history, can't resume meaningfully
- [ ] **Notifications trigger:** But don't render in chat UI (protocol mismatch)
- [ ] **Chat sidebar added:** But breaks pipeline pages (layout conflict)
- [ ] **Error handling exists:** But chat errors show stack traces (no user-friendly messages)
- [ ] **Conversation deletion works:** But leaves orphaned activity logs or pipeline records
- [ ] **Mobile responsive:** But chat input obscured by keyboard (viewport units issue)

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| **SDK streaming protocol conflict** | MEDIUM | Create adapter layer, refactor client parsing, test both endpoints |
| **Tool execution conflict** | HIGH | Choose ownership model, refactor coordinator or chat handler, test all specialists |
| **State model confusion** | HIGH | Create conversations table, migrate mixed records, update all queries |
| **Checkpoint resume broken** | MEDIUM | Extend checkpoint schema, re-save existing checkpoints with context |
| **Activity log events lost** | LOW | Add custom data channel, update client to consume new stream |
| **JSON blobs in UI** | MEDIUM | Build custom renderers, update message schema with attachments |
| **Layout conflicts** | HIGH | Restructure routes into layout groups, move all pages |
| **Conversation schema wrong** | HIGH | New table, data migration, update all persistence calls |
| **Step limits** | LOW | Adjust `maxSteps`, or switch to manual coordinator loop |
| **Notifications missing** | LOW | Add notification detection logic, update message renderer |

**Key insight:** Architectural mistakes (state model, tool execution, endpoints) have HIGH recovery cost. UI mistakes (rendering, layout) have MEDIUM cost. Configuration mistakes (step limits, activity events) have LOW cost. Get architecture right in Phase 1.

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| SDK streaming protocol conflict | Phase 1: Architecture | Both `/api/pipeline` and `/api/chat` work independently, client parses both correctly |
| Tool execution ownership conflict | Phase 1: Architecture | Trace logs show each tool executes exactly once, no duplicates |
| Conversational vs. pipeline state | Phase 1: Architecture | `conversations` and `pipelines` tables exist separately, no foreign keys between them |
| Checkpoint resume in conversational context | Phase 2: Chat Implementation | Resume from checkpoint includes conversation history, user intent preserved |
| Chat UI renders pipeline results poorly | Phase 3: UI Implementation | Structured results render as rich components (cards/tables), not JSON |
| Root layout chat sidebar conflicts | Phase 3: UI Implementation | Chat sidebar only appears on `/chat/*` routes, pipeline routes unaffected |
| Activity log events lost | Phase 2: Chat Implementation | Activity log displays in chat mode, includes thinking/tool calls/results |
| Conversation persistence schema | Phase 1: Architecture | Conversations persist, load, and resume correctly with full message history |
| Vercel AI SDK maxSteps conflict | Phase 2: Chat Implementation | Coordinator completes full pipeline in chat mode without step limit errors |
| Notification events not rendered | Phase 3: UI Implementation | Notifications from coordinator display as toasts/alerts in chat UI |

---

## Phase-Specific Deep Dives

### Phase 1: Architecture & Foundation (CRITICAL)

**Decisions that cannot be changed later:**
1. **Endpoint strategy:** Dual endpoints (`/api/chat`, `/api/pipeline`) vs. unified with mode param
   - **Recommendation:** Dual endpoints, always
2. **Tool execution ownership:** Vercel AI SDK auto-execution vs. manual coordinator loop
   - **Recommendation:** Manual loop (preserve existing)
3. **Data model:** Separate `conversations` table vs. hybrid `pipelines` table
   - **Recommendation:** Separate tables, independent lifecycles
4. **State management:** Shared hooks vs. separate contexts for pipeline and chat
   - **Recommendation:** Separate contexts, zero shared state

**Validation gates:**
- [ ] Both endpoints implemented with distinct streaming protocols
- [ ] Specialist tool execution traced, no duplicates
- [ ] Database schema reviewed: conversations table created, no mixing
- [ ] State isolation verified: changing pipeline state doesn't affect chat state

**If you skip this phase:** 80% chance of needing full rewrite within 2 months.

---

### Phase 2: Chat Implementation (HIGH RISK)

**Common failure modes:**
- Activity log events never reach client (streaming protocol incomplete)
- Checkpoint resume fails (conversation context missing)
- Coordinator terminates early (step limit hit)

**Pre-implementation checklist:**
- [ ] Protocol adapter designed for activity events
- [ ] Checkpoint schema extended with conversation metadata
- [ ] `maxSteps` calculated or manual loop confirmed

**Validation gates:**
- [ ] Chat completes full pipeline (extraction → generation)
- [ ] Activity log displays all events (thinking, tool calls, results)
- [ ] Resume from checkpoint preserves conversation history

**If you ship without validation:** Users report "chat doesn't work" but pipeline works fine, creating confusion and support burden.

---

### Phase 3: UI Implementation (MODERATE RISK)

**Common failure modes:**
- Structured results render as JSON blobs
- Chat sidebar appears on pipeline pages
- Notifications invisible in chat mode

**Pre-implementation checklist:**
- [ ] Custom message renderer architecture designed
- [ ] Layout groups created (`(chat)`, `(pipeline)`)
- [ ] Notification detection logic planned

**Validation gates:**
- [ ] All result types (extraction, use cases, evaluations) render as rich components
- [ ] Chat sidebar only on `/chat/*` routes, pipeline unaffected
- [ ] Notifications display as toasts/alerts, not generic messages

**If you skip custom renderers:** User testing reveals chat is "unusable" compared to pipeline, forcing emergency refactor.

---

## Sources

### Official Documentation (HIGH confidence)
- Vercel AI SDK Core Documentation (streamText, useChat, tool execution) — ai.sdk.dev
- Anthropic SDK Python/TypeScript Documentation — docs.anthropic.com
- Next.js 15 App Router & Layout Groups — nextjs.org/docs
- Supabase Row Level Security (RLS) Guide — supabase.com/docs/guides/auth/row-level-security

### Integration Patterns (HIGH confidence)
- Anthropic Multi-Agent Research System (orchestrator-workers pattern) — anthropic.com/engineering/multi-agent-research-system
- Vercel AI SDK + Anthropic Provider Integration — github.com/vercel/ai (examples directory)
- Building Effective Agents (Anthropic's guidance on tool execution) — anthropic.com/research/building-effective-agents

### Known Issues & Community (MEDIUM confidence)
- GitHub Issues: Vercel AI SDK tool execution conflicts with manual tool handling
- Stack Overflow: "Vercel AI SDK maxSteps reached prematurely" threads
- Discord discussions: Anthropic SDK vs. Vercel AI SDK streaming differences
- Personal experience: Existing codebase analysis (coordinator.ts, pipeline route)

### Architectural Decisions (HIGH confidence — derived from codebase)
- Current system: Manual tool execution, custom SSE protocol, checkpoint-based resume
- Current state model: Single-shot pipeline with CompletedStages
- Current persistence: Supabase `pipelines` table with JSONB columns
- Current UI: Separate pipeline form + results, activity log component

---

*Pitfalls research for: Adding Agent-First Chat UI to Existing Multi-Agent Pipeline System*
*Researched: 2026-02-11*
*Confidence: HIGH — Based on existing codebase architecture, official Vercel AI SDK / Anthropic SDK docs, and multi-agent integration best practices*
