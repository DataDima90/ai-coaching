# Chat UI Feature Research

**Domain:** Agent-First Chat Interfaces for Multi-Agent Systems
**Context:** Consulting Use Case Generator - v2.0 Chat UI Milestone
**Researched:** 2026-02-11
**Confidence:** MEDIUM (Training data from January 2025, no WebSearch available)

## Executive Summary

Agent-first chat interfaces (Claude Code, ChatGPT, Cursor) have established clear user expectations. Users expect conversation-based interaction, rich message types beyond text, agent identity visibility, file handling, conversation persistence, and real-time streaming. For the AI Use Case Generator v2.0, the key challenge is transitioning from a form-submit pipeline to a chat where the coordinator agent is the primary interaction partner.

**Critical insight:** Chat UI is not just form redesign. It requires conversational flow, multi-turn refinement, and making agents feel like coworkers rather than processing steps.

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist in any AI chat interface. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Dependencies on v1.0 | Notes |
|---------|--------------|------------|----------------------|-------|
| **Text message input** | Core interaction pattern | LOW | None | Replace form textarea with chat input box |
| **Message history display** | See conversation context | LOW | None | Scrollable message list with timestamps |
| **Real-time streaming** | See agent thinking/responding | LOW | SSE already exists | Reuse existing SSE infrastructure from v1.0 |
| **Conversation persistence** | Return to previous chats | MEDIUM | Supabase already exists | New tables: conversations, messages |
| **Agent identity badges** | Know who's responding | LOW | ActivityLog already has this | Reuse AgentId badges from activity log |
| **Message timestamps** | Temporal context | LOW | ActivityLog has timestamps | Format as "2m ago", "Yesterday", etc. |
| **Typing indicators** | Agent is processing | LOW | SSE events | Show "Coordinator is thinking..." during LLM calls |
| **Error recovery** | Handle failures gracefully | MEDIUM | Checkpoint system exists | Retry button, resume from checkpoint |
| **Send button / Enter to send** | Standard UX | LOW | None | Shift+Enter for new line |
| **Auto-scroll to latest** | Follow conversation | LOW | ActivityLog has this | Scroll to bottom on new messages |
| **Basic formatting** | Markdown rendering | LOW | None | Bold, italic, lists, code blocks |
| **Message grouping** | Cluster by sender | LOW | None | Consecutive messages from same agent grouped |

### Differentiators (Competitive Advantage)

Features that set agent-first chat apart from generic chatbots.

| Feature | Value Proposition | Complexity | Dependencies on v1.0 | Notes |
|---------|-------------------|------------|----------------------|-------|
| **Rich result cards** | Use cases displayed as interactive cards, not text | MEDIUM | UseCaseCard component exists | Embed existing cards into chat messages |
| **Inline refinement** | Click "Refine" button on any use case | MEDIUM | RefinementChat exists | Already built for Phase 4/5, reuse in chat |
| **Activity log in sidebar** | See coordinator reasoning while chatting | LOW | ActivityLog component exists | Split-screen: chat + activity log |
| **Multi-turn context** | Agent remembers previous exchanges | MEDIUM | CoordinatorState exists | Pass conversation history to coordinator |
| **Structured outputs** | Insights/use cases render as structured data | MEDIUM | InsightDisplay exists | Embed existing result components |
| **Coordinator transparency** | Show which specialist is being called | LOW | ActivityLog events | "Coordinator is calling Extractor..." |
| **Proactive notifications** | Agent suggests next steps | LOW | notify_user tool exists | Coordinator already has this (Phase 5) |
| **Checkpoint visibility** | Show which stages completed | LOW | CompletedStages exists | Progress indicator in chat header |
| **Agent avatars** | Visual identity for each agent | LOW | AgentId exists | Color-coded avatars (reuse agentColors) |
| **Collapsible thinking blocks** | Hide extended thinking, expand on demand | LOW | ActivityLog has collapsible reasoning | Reuse collapsible pattern for thinking |
| **Smart input suggestions** | "Analyze this transcript", "Generate more use cases" | MEDIUM | None | Quick action buttons below input |
| **File drop zone** | Drag transcript file into chat | MEDIUM | None | New feature - file upload in chat |
| **Use case actions** | Export, edit, delete from chat | LOW | UseCaseCard has actions | Already implemented in cards |
| **Conversation branching** | Fork conversation at any point | HIGH | None | Defer to v2.1+ (complex state management) |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| **Infinite scroll history** | "Load all past conversations" | Performance degrades with 100+ conversations, pagination issues | Conversation list with search, load on demand |
| **Real-time collaborative editing** | "Multiple consultants in same chat" | Conflict resolution complexity, race conditions, requires WebSocket infrastructure | Separate conversations per consultant, share results via export |
| **Voice input** | "Speak transcripts instead of typing" | Transcription accuracy issues, scope creep, requires audio infrastructure | Accept transcript files from Otter.ai/etc. via file upload |
| **Custom agent personalities** | "Make coordinator more formal/casual" | Maintenance burden, dilutes focus, inconsistent UX | Single well-designed coordinator personality, tune via system prompt |
| **Message editing** | "Fix typos in sent messages" | Breaks conversation linearity, complicates coordinator context | Delete + resend message, clear enough in chat |
| **Reactions/emojis** | "Like/dislike messages" | Adds noise, unclear what to do with feedback, not actionable | Use refinement chat for substantive feedback |
| **GIF/meme support** | "Make chat fun" | Unprofessional for consulting context, storage burden | Keep professional, focus on structured data |
| **End-to-end encryption** | "Secure client data" | Complex key management, breaks search/export, overkill for single-user MVP | HTTPS + database encryption at rest (Supabase RLS when auth added) |
| **Chat themes/customization** | "Let users style the chat" | Maintenance burden, low value-add | Single well-designed theme matching consulting brand |
| **Message search within chat** | "Find specific message" | Complex indexing, defer until many messages exist | Browser Ctrl+F sufficient for MVP, add later if needed |

## Feature Dependencies

```
Text message input
    └──requires──> Message history display
                       └──requires──> Conversation persistence (for multi-session)

Real-time streaming
    └──requires──> Typing indicators
    └──enhances──> Rich result cards (stream cards as they build)

Agent identity badges
    └──requires──> Agent avatars (visual extension)
    └──enhances──> Coordinator transparency

Rich result cards
    └──requires──> Structured outputs (existing UseCaseCard, InsightDisplay)
    └──requires──> Use case actions (existing)

Inline refinement
    └──requires──> Multi-turn context (remember what was refined)
    └──requires──> RefinementChat component (already built)

File drop zone
    └──conflicts──> Text message input (needs different input handling)
    └──requires──> File parsing logic

Activity log in sidebar
    └──requires──> ActivityLog component (exists)
    └──enhances──> Coordinator transparency

Checkpoint visibility
    └──requires──> CompletedStages (exists)
    └──requires──> Pipeline progress component (exists)

Conversation branching
    └──conflicts──> Simple conversation persistence (complex state tree)
    └──requires──> Advanced state management (defer to v2.1+)
```

### Dependency Notes

- **Chat input replaces form:** Current PipelineForm becomes ConversationView with ChatInput
- **Message history builds on SSE:** Existing SSE events map to chat messages
- **Rich cards reuse v1.0 components:** UseCaseCard, InsightDisplay, ActivityLog all embed into chat
- **Persistence is new infrastructure:** Needs conversations and messages tables in Supabase
- **File upload is new feature:** Current text-only input expands to accept files
- **Multi-turn context extends coordinator:** CoordinatorState becomes ConversationState with full message history

## MVP Definition

### Launch With (v2.0)

Minimum viable chat UI — what's needed to replace form-submit workflow.

- [ ] **Text message input** — Core interaction (replaces form textarea)
- [ ] **Message history display** — See conversation (replaces activity log as primary view)
- [ ] **Real-time streaming** — Reuse existing SSE (map events to messages)
- [ ] **Conversation persistence** — Save/load conversations (new tables)
- [ ] **Agent identity badges** — Reuse existing AgentId badges
- [ ] **Typing indicators** — Show processing state (reuse SSE events)
- [ ] **Rich result cards** — Embed UseCaseCard/InsightDisplay into messages
- [ ] **Send button / Enter to send** — Standard UX
- [ ] **Auto-scroll to latest** — Follow conversation (reuse from ActivityLog)
- [ ] **Basic formatting** — Markdown rendering in messages
- [ ] **Agent avatars** — Visual identity (color-coded circles with initials)
- [ ] **Checkpoint visibility** — Show progress in chat header
- [ ] **Error recovery** — Retry button on failure

**MVP Rationale:** These features deliver conversational UX while maximizing reuse of v1.0 components (SSE, ActivityLog patterns, result cards, checkpoint system). No new LLM integration work required — coordinator adapts to conversational context.

### Add After Validation (v2.0.x)

Features to add once core chat is working.

- [ ] **Activity log in sidebar** — Add once chat primary view is stable (transparency builder)
- [ ] **Inline refinement** — Reuse RefinementChat, trigger from message buttons
- [ ] **Multi-turn context** — Pass full conversation history to coordinator (improves coherence)
- [ ] **Smart input suggestions** — Quick actions below input (UX enhancement)
- [ ] **File drop zone** — Drag transcript into chat (replaces copy-paste)
- [ ] **Proactive notifications** — Use existing notify_user tool (already built)
- [ ] **Collapsible thinking blocks** — Hide extended thinking (reduce noise)
- [ ] **Message grouping** — Cluster consecutive messages (cleaner UI)
- [ ] **Message timestamps** — "2m ago" format (context builder)
- [ ] **Structured outputs** — Insights as structured cards (reuse InsightDisplay)

### Future Consideration (v2.1+)

Features to defer until chat UI is proven.

- [ ] **Conversation branching** — Fork at any point (complex state management)
- [ ] **Message search** — Full-text search within conversation (needs indexing)
- [ ] **Conversation sharing** — Share link to conversation (needs auth + permissions)
- [ ] **Conversation export** — Download as PDF/JSON (needs formatting)
- [ ] **Conversation templates** — Pre-fill with common scenarios (needs template system)
- [ ] **Advanced file handling** — Multiple files, PDFs, images (complex parsing)
- [ ] **Voice input** — Speak instead of type (scope creep)
- [ ] **Real-time collaboration** — Multiple users in chat (complex sync)

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Text message input | HIGH | LOW | P1 |
| Message history display | HIGH | LOW | P1 |
| Real-time streaming | HIGH | LOW (reuse SSE) | P1 |
| Conversation persistence | HIGH | MEDIUM (new tables) | P1 |
| Agent identity badges | MEDIUM | LOW (reuse) | P1 |
| Rich result cards | HIGH | LOW (reuse) | P1 |
| Typing indicators | MEDIUM | LOW | P1 |
| Send button / Enter to send | HIGH | LOW | P1 |
| Auto-scroll to latest | MEDIUM | LOW (reuse) | P1 |
| Basic formatting | HIGH | LOW | P1 |
| Agent avatars | MEDIUM | LOW | P1 |
| Checkpoint visibility | MEDIUM | LOW (reuse) | P1 |
| Error recovery | HIGH | MEDIUM (extend retry) | P1 |
| Activity log in sidebar | MEDIUM | LOW (reuse) | P2 |
| Inline refinement | HIGH | LOW (reuse) | P2 |
| Multi-turn context | HIGH | MEDIUM (extend state) | P2 |
| Smart input suggestions | MEDIUM | MEDIUM | P2 |
| File drop zone | HIGH | MEDIUM (new parser) | P2 |
| Proactive notifications | MEDIUM | LOW (reuse tool) | P2 |
| Collapsible thinking blocks | LOW | LOW (reuse) | P2 |
| Message grouping | LOW | LOW | P2 |
| Message timestamps | MEDIUM | LOW | P2 |
| Structured outputs | HIGH | LOW (reuse) | P2 |
| Conversation branching | LOW | HIGH (complex) | P3 |
| Message search | MEDIUM | MEDIUM (indexing) | P3 |
| Conversation sharing | MEDIUM | MEDIUM (auth) | P3 |
| Conversation export | HIGH | MEDIUM (formatting) | P3 |
| Voice input | LOW | HIGH (scope creep) | P3 |
| Real-time collaboration | LOW | HIGH (WebSocket) | P3 |

**Priority key:**
- P1: Must have for v2.0 launch (chat replaces form)
- P2: Should have, add when possible (v2.0.x)
- P3: Nice to have, future consideration (v2.1+)

## Chat Patterns from Reference Tools

Based on training knowledge of Claude Code, ChatGPT, Cursor (as of January 2025).

### Pattern 1: Message Types (All Tools)

**What:** Messages are not just text. Different message types render differently.

**Common types:**
- **Text message:** Plain conversation
- **System message:** Status updates, errors ("Pipeline started", "Checkpoint saved")
- **Tool call message:** Agent invoked a tool ("Calling Extractor...")
- **Tool result message:** Tool completed ("Extraction successful: 5 pain points, 3 processes")
- **Structured data message:** Rich cards (use cases, insights)
- **Thinking message:** Extended thinking (collapsible, metadata-rich)

**Implementation:**
```typescript
type MessageType =
  | { type: 'text'; content: string; agent: AgentId }
  | { type: 'system'; content: string; severity: 'info' | 'warning' | 'error' }
  | { type: 'tool_call'; toolName: string; agent: AgentId }
  | { type: 'tool_result'; toolName: string; summary: string; agent: AgentId }
  | { type: 'use_cases'; useCases: UseCase[] }
  | { type: 'insights'; insights: ExtractionResult }
  | { type: 'thinking'; content: string; agent: AgentId };
```

**For v2.0:** Map existing SSE events to message types. `ActivityLogEntry.type` becomes `Message.type`.

### Pattern 2: Streaming Message Construction (Claude Code, ChatGPT)

**What:** Messages stream token-by-token for text, or build incrementally for structured data.

**Pattern:**
1. Message appears with empty content
2. Text streams character-by-character (SSE: text-stream events)
3. Or structured data populates field-by-field (SSE: partial-object events)
4. Message marked complete when done

**Implementation:**
- Use existing SSE infrastructure
- Add message state: `{ status: 'streaming' | 'complete' | 'error' }`
- For text: append to `content` on each SSE event
- For cards: update fields as specialists report progress

**For v2.0:** Coordinator text streams during thinking. Use cases appear as empty cards, then populate fields as generator fills them.

### Pattern 3: Agent Identity Visibility (Claude Code)

**What:** Always clear which agent is responding.

**Pattern:**
- Every message has sender badge (Coordinator, Extractor, Generator, etc.)
- Coordinator messages explain decisions ("I'm calling the Extractor to analyze your transcript")
- Specialist messages show results ("Extraction complete: 5 pain points identified")
- Color coding (purple=coordinator, blue=extractor, green=generator, amber=evaluator, red=ranker)

**For v2.0:** Reuse existing `AgentId` and `agentColors` from ActivityLog. Add avatar circles with initials (C, E, G, E, R).

### Pattern 4: Conversation Context (ChatGPT, Claude)

**What:** Agent has full conversation history, can reference previous exchanges.

**Pattern:**
- All messages stored in order
- Coordinator receives full message history as context
- Can say "As you mentioned earlier..." or "Based on the transcript we analyzed..."
- User can say "Add 3 more use cases" without re-explaining

**Implementation:**
```typescript
interface Conversation {
  id: string;
  messages: Message[];
  state: CoordinatorState; // Shared state across messages
}

// On new user message, pass full history to coordinator
const coordinatorInput = {
  messages: conversation.messages,
  currentState: conversation.state,
  newUserMessage: userInput
};
```

**For v2.0:** Extend `CoordinatorState` to include `messageHistory: Message[]`. Coordinator prompt includes "Previous conversation: [history]".

### Pattern 5: Inline Actions on Messages (All Tools)

**What:** Messages have action buttons (Copy, Retry, Refine, Export).

**Common actions:**
- **Copy:** Copy message text to clipboard
- **Retry:** Re-run agent with same input
- **Refine:** Open refinement chat for this result
- **Export:** Download result (PDF, JSON)
- **Edit:** Inline edit (for user messages only)
- **Delete:** Remove message and downstream effects

**For v2.0:** Add action bar on hover. Reuse RefinementChat for Refine button. Retry uses existing checkpoint-retry logic.

### Pattern 6: File Handling (Claude Code, ChatGPT)

**What:** Upload files directly in chat, agent processes them.

**Pattern:**
- Drag-and-drop zone overlays chat when dragging file
- File appears as message attachment (filename, size, type)
- Agent confirms receipt ("I've received transcript.txt (12KB). Analyzing...")
- File content extracted and processed

**Implementation:**
```typescript
interface FileMessage {
  type: 'file';
  file: { name: string; size: number; type: string; content: string };
  agent: AgentId; // Always 'user' for uploads
}
```

**For v2.0:** Support `.txt` files. Parse content, send to coordinator as transcript. Defer PDF/DOCX to v2.1.

### Pattern 7: Conversation List (All Tools)

**What:** Sidebar with past conversations, click to load.

**Pattern:**
- List sorted by most recent
- Conversation title = first user message (truncated)
- Hover shows preview of last message
- Active conversation highlighted
- New conversation button at top

**Implementation:**
```typescript
interface ConversationSummary {
  id: string;
  title: string; // First user message
  lastMessageAt: Date;
  messageCount: number;
  preview: string; // Last message content (truncated)
}
```

**For v2.0:** Query Supabase `conversations` table, order by `updated_at DESC`, limit 50. Infinite scroll defer to v2.0.x.

### Pattern 8: Checkpoint/Resume UI (Cursor)

**What:** Show which steps completed, allow resume from checkpoint.

**Pattern:**
- Progress indicator in header (Extraction ✓ → Generation ✓ → Evaluation ... → Ranking ...)
- On error, show "Resume from checkpoint" button
- Click stage name to jump to results for that stage

**For v2.0:** Reuse existing `PipelineProgress` component, embed in chat header. Already has checkpoint data from `CompletedStages`.

### Pattern 9: System Messages for Transparency (Claude Code)

**What:** System messages explain what's happening.

**Common messages:**
- "Starting analysis..." (when coordinator begins)
- "Calling Extractor to analyze transcript" (before specialist)
- "Extraction complete: 5 pain points, 3 processes" (after specialist)
- "Checkpoint saved" (after each stage)
- "Pipeline complete" (when done)

**For v2.0:** Map SSE events to system messages:
- `type: 'tool_call'` → system message "Calling {toolName}..."
- `type: 'tool_result'` → system message "{summary}"
- `type: 'checkpoint'` → system message "Checkpoint saved"
- `type: 'done'` → system message "Pipeline complete"

### Pattern 10: Error Recovery (All Tools)

**What:** Graceful failure handling in chat.

**Pattern:**
- Error message appears as red message ("Error: API rate limit")
- Retry button on error message
- Errors don't break conversation (can continue after)
- Option to "Resume from last checkpoint" if checkpoint exists

**For v2.0:** Existing checkpoint-retry logic. Add UI: Error message with Retry button. Button calls `/api/pipeline` with checkpoint state.

## Competitor Feature Analysis

| Feature | Claude Code | ChatGPT | Cursor | Our Approach |
|---------|------------|---------|--------|--------------|
| **Message types** | Text, code, thinking, tool results | Text, code, images, tool results | Text, code, diffs | Text, tool calls/results, rich cards (use cases, insights), thinking |
| **Streaming** | Token-by-token, thinking appears all at once | Token-by-token, search results incremental | Token-by-token, file edits show diffs | Token-by-token for coordinator, cards populate incrementally |
| **Agent identity** | "Claude" (single agent), tool names visible | "ChatGPT", tool names (browser, DALL-E) | "Cursor", background agents invisible | Coordinator + 4 specialists, all visible with badges |
| **File handling** | Drag-and-drop, multiple files, images | Drag-and-drop, images, docs | Codebase auto-indexed, no manual upload | Drag-and-drop transcript (txt), single file per message |
| **Conversation list** | Left sidebar, search, folders | Left sidebar, search, no folders | Per-project, no global list | Left sidebar, search (v2.0.x), no folders (defer) |
| **Inline actions** | Copy, retry, edit (user only) | Copy, regenerate, edit (user), share | Copy, apply diff, reject | Copy, retry, refine (specialist re-run), export |
| **Checkpoint/Resume** | No explicit checkpoints | No checkpoints (stateless) | Undo/redo for code | Explicit checkpoints, resume button on error |
| **Multi-turn context** | Full history, references previous | Full history, can continue | Full codebase context | Full conversation + shared state (extraction, use cases) |
| **Transparency** | Thinking visible, tool calls logged | Some tool use visible, search shown | Background agents hidden | Full agent reasoning in sidebar, tool calls as messages |

**Differentiation Strategy:**
- **vs Claude Code:** More transparent agent orchestration (multiple visible agents, not single Claude)
- **vs ChatGPT:** Specialized for consulting use cases, rich structured outputs (cards), checkpoint/resume
- **vs Cursor:** Not code-focused, conversation-based not file-edit-based, agent reasoning visible

## Technical Implementation Patterns

### Pattern A: Chat State Management

**State structure:**
```typescript
interface ChatState {
  conversationId: string;
  messages: Message[];
  coordinatorState: CoordinatorState; // Shared across messages
  isStreaming: boolean;
  currentAgent: AgentId | null;
}

// Messages reference coordinator state
interface Message {
  id: string;
  conversationId: string;
  timestamp: Date;
  agent: AgentId;
  type: MessageType;
  content: unknown; // Text, tool call, structured data
  status: 'streaming' | 'complete' | 'error';
}
```

**Persistence:**
- `conversations` table: `id`, `created_at`, `updated_at`, `title`
- `messages` table: `id`, `conversation_id`, `timestamp`, `agent`, `type`, `content`, `status`
- `coordinator_state` table: `conversation_id`, `transcript`, `extraction`, `use_cases`, etc.

### Pattern B: SSE to Message Mapping

**Existing SSE events → Chat messages:**

```typescript
// SSE event handler
eventSource.addEventListener('message', (event) => {
  const sseEvent: SSEEvent = JSON.parse(event.data);

  switch (sseEvent.type) {
    case 'thinking':
      addMessage({
        type: 'thinking',
        agent: sseEvent.agent,
        content: sseEvent.reasoning
      });
      break;
    case 'tool_call':
      addMessage({
        type: 'tool_call',
        agent: 'coordinator',
        content: `Calling ${sseEvent.data.toolName}`
      });
      break;
    case 'tool_result':
      addMessage({
        type: 'tool_result',
        agent: sseEvent.agent,
        content: sseEvent.content
      });
      break;
    case 'checkpoint':
      updateCoordinatorState(sseEvent.completedStages);
      addMessage({
        type: 'system',
        content: 'Checkpoint saved',
        severity: 'info'
      });
      break;
    case 'done':
      addMessage({
        type: 'use_cases',
        agent: 'generator',
        content: sseEvent.data.useCases
      });
      setIsStreaming(false);
      break;
    case 'error':
      addMessage({
        type: 'system',
        content: sseEvent.message,
        severity: 'error'
      });
      setIsStreaming(false);
      break;
  }
});
```

**Benefits:** Minimal changes to existing SSE infrastructure. Chat is a new view over existing events.

### Pattern C: Coordinator Conversational Prompt

**Existing coordinator prompt (v1.0):** Task-based, single execution.

```
Du bist ein Coordinator-Agent. Rufe Spezialisten auf um die Pipeline abzuschließen.
- extract_insights (extrahiere Pain Points)
- generate_use_cases (generiere Use Cases)
```

**Conversational coordinator prompt (v2.0):** Multi-turn, contextual.

```
Du bist ein Coordinator-Agent für eine AI-Consulting-Pipeline. Du chattest mit einem Berater.

Konversations-Historie:
{previousMessages}

Aktueller Stand:
- Transkript: {hasTranscript ? 'vorhanden' : 'fehlt'}
- Extraction: {extraction ? 'abgeschlossen' : 'ausstehend'}
- Use Cases: {useCases ? `${useCases.length} generiert` : 'ausstehend'}

Neueste Nachricht vom Berater:
{userMessage}

Entscheide:
1. Wenn Transkript fehlt: Bitte um Transkript
2. Wenn Anfrage unklar: Stelle Rückfrage
3. Wenn nächster Spezialist klar: Rufe Tool auf
4. Wenn fertig: Fasse Ergebnisse zusammen

Antworte conversational (nicht roboterhaft). Erkläre was du tust und warum.
```

**Benefits:** Coordinator adapts to conversation flow, can ask clarifying questions, explains reasoning naturally.

### Pattern D: File Upload Flow

**New feature for v2.0.**

1. User drags `transcript.txt` into chat
2. File upload triggered, content read
3. User message created: `{ type: 'file', file: { name, size, content } }`
4. Coordinator receives file content as transcript
5. Coordinator responds: "Ich habe das Transkript erhalten (12KB). Ich analysiere es jetzt..."
6. Pipeline starts (extract → generate)

**Implementation:**
```typescript
// Chat input component
const handleFileDrop = async (files: FileList) => {
  const file = files[0];
  if (file.type !== 'text/plain') {
    alert('Only .txt files supported');
    return;
  }

  const content = await file.text();
  const message: FileMessage = {
    type: 'file',
    agent: 'user',
    file: { name: file.name, size: file.size, type: file.type, content }
  };

  addMessage(message);
  startPipeline(content);
};
```

### Pattern E: Inline Refinement Integration

**Existing feature (Phase 4/5):** `RefinementChat` component for specialist feedback.

**v2.0 integration:**
1. Use case card appears in chat message
2. Card has "Refine" button (existing)
3. Click opens refinement chat (existing `RefinementChat`)
4. Feedback sent to specialist via `/api/refinement` (existing)
5. Specialist re-runs, updates use case
6. Updated use case appears as new message in main chat

**No new infrastructure needed.** RefinementChat modal overlays chat, triggers cascade, result streams back via SSE.

## Migration Strategy: Form → Chat

### Phase 1: Chat UI Only (No Behavior Change)

**Goal:** Replace form with chat, keep pipeline behavior identical.

**Changes:**
- Replace `PipelineForm` textarea with `ChatInput`
- Replace results section with `MessageList`
- Map SSE events to messages
- No new backend logic

**Testing:** Same transcript input → same results, different UI.

### Phase 2: Conversation Persistence

**Goal:** Save conversations, load history.

**Changes:**
- Add Supabase tables (`conversations`, `messages`, `coordinator_state`)
- Add conversation list sidebar
- Load conversation on click
- New conversation button

**Testing:** Create conversation, reload page, conversation still there.

### Phase 3: Multi-Turn Context

**Goal:** Coordinator remembers previous messages.

**Changes:**
- Extend coordinator prompt with message history
- Pass full conversation to coordinator on each turn
- Coordinator can reference previous exchanges

**Testing:** "Add 3 more use cases" without re-explaining context.

### Phase 4: File Upload

**Goal:** Drag transcript into chat.

**Changes:**
- Add file drop zone to chat
- Parse file content
- Send to coordinator as transcript

**Testing:** Drop `transcript.txt`, pipeline starts.

### Phase 5: Enhanced Features

**Goal:** Activity log sidebar, inline refinement, smart suggestions.

**Changes:**
- Split screen: chat + activity log
- Refine buttons on use case cards
- Quick action buttons below input

**Testing:** Full conversational experience with transparency.

## Sources

**Confidence: MEDIUM** — Based on training data (January 2025), no WebSearch available for verification.

### Training Knowledge Sources (Unverified)
- Claude Code interface patterns (observed during training)
- ChatGPT interface evolution (2022-2024)
- Cursor chat patterns (as of 2024)
- Common chat UI design patterns (Material Design, Ant Design)
- SSE (Server-Sent Events) for streaming (MDN Web Docs)
- Conversation persistence patterns (standard CRUD)

### Gaps to Verify
- Latest Claude Code features (post-January 2025)
- ChatGPT interface updates (2025-2026)
- Cursor latest UI patterns (2025-2026)
- Vercel AI SDK chat patterns (v4.0+)
- Industry best practices (2026 state)

**Recommendation:** Validate findings with up-to-date documentation once WebSearch available. Core patterns (message types, streaming, agent identity) are table stakes and unlikely to change significantly.

---
*Chat UI feature research for: AI Use Case Generator v2.0*
*Researched: 2026-02-11*
*Confidence: MEDIUM (Training data only, WebSearch unavailable for verification)*
