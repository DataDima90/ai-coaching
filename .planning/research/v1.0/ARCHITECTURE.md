# Architecture Research: Agent-First Chat UI Integration

**Domain:** Converting Pipeline-Based Multi-Agent System to Conversational Chat Interface
**Researched:** 2026-02-11
**Confidence:** MEDIUM (based on existing codebase analysis and training data; external API documentation not accessible)

## Executive Summary

This research addresses how to integrate Agent-First Chat UI into the existing self-orchestrating multi-agent system. The core challenge is refactoring the coordinator from a pipeline orchestrator (running to completion) to a conversational agent (responding to user messages) while preserving specialist agent architecture and adding real-time chat UX.

**Key Integration Points:**
1. Coordinator becomes conversational (messages in/out) instead of pipeline-loop (transcript → results)
2. Vercel AI SDK's `useChat` replaces `usePipelineStream` for client state management
3. New chat API route (`/api/chat`) coexists with existing pipeline route
4. Conversation persistence schema extends existing Supabase tables
5. Root layout chat sidebar pattern for persistent chat interface

## System Overview

### Current Architecture (v1.0 Pipeline-Based)

```
┌───────────────────────────────────────────────────────────────┐
│                        UI LAYER                                │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  PipelineForm (src/components/pipeline-form.tsx)     │     │
│  │  - Textarea for transcript                            │     │
│  │  - Submit button triggers pipeline                    │     │
│  │  - PipelineResults shows final output                 │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │ POST /api/pipeline                             │
├───────────────┴───────────────────────────────────────────────┤
│                    API ROUTE LAYER                             │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  /api/pipeline/route.ts                              │     │
│  │  - Validates transcript + checkpoint                  │     │
│  │  - Creates SSE stream                                 │     │
│  │  - Calls runCoordinatorLoop()                         │     │
│  │  - Streams ActivityLogEntry events                    │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │ async generator                                │
├───────────────┴───────────────────────────────────────────────┤
│                COORDINATOR LAYER                               │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  runCoordinatorLoop (src/lib/agents/coordinator.ts)  │     │
│  │  - Loops up to 10 iterations                          │     │
│  │  - Claude Sonnet 4.5 with tool_choice: auto          │     │
│  │  - Extended thinking (10k budget)                     │     │
│  │  - System prompt in German                            │     │
│  │  - Calls specialists via tools                        │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │ executeSpecialist()                            │
├───────────────┴───────────────────────────────────────────────┤
│                SPECIALIST LAYER                                │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐          │
│  │Extractor│  │Generator│  │Evaluator│  │ Ranker  │          │
│  │ (active)│  │ (active)│  │(disabled)│  │(disabled)│          │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘          │
│       │ forced     │ forced     │ forced     │ forced          │
│       │ tool_choice│ tool_choice│ tool_choice│ tool_choice     │
│       ↓            ↓            ↓            ↓                 │
│  Extraction    UseCases     Evaluations   Ranking              │
├─────────────────────────────────────────────────────────────┤
│                    STATE LAYER                                 │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  CoordinatorState (in-memory during execution)        │     │
│  │  - transcript: string                                 │     │
│  │  - extraction?: ExtractionResult                      │     │
│  │  - useCases?: UseCase[]                               │     │
│  │  - activityLog: ActivityLogEntry[]                    │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               ↓                                                │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  Supabase (src/lib/db/)                              │     │
│  │  - pipelines table (transcript, results, status)      │     │
│  │  - activity table (agent reasoning trace)             │     │
│  │  - refinement table (user feedback, re-runs)          │     │
│  └──────────────────────────────────────────────────────┘     │
├─────────────────────────────────────────────────────────────┤
│                  CLIENT STATE LAYER                            │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  usePipelineStream (src/lib/hooks/)                  │     │
│  │  - Parses SSE events                                  │     │
│  │  - Maintains activityLog, completedStages             │     │
│  │  - Checkpoint state for retry                         │     │
│  └──────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

### Target Architecture (v2.0 Agent-First Chat)

```
┌───────────────────────────────────────────────────────────────┐
│                        UI LAYER                                │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  Root Layout Chat Sidebar (NEW)                       │     │
│  │  - Persistent across routes                           │     │
│  │  - Conversation list                                  │     │
│  │  - Minimized/maximized states                         │     │
│  │  - Message history                                    │     │
│  └──────────────────────────────────────────────────────┘     │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  ChatInterface (NEW: src/components/chat/)            │     │
│  │  - Message input with drag & drop                     │     │
│  │  - Message list with role-based rendering             │     │
│  │  - Rich card rendering (insights, use cases)          │     │
│  │  - Specialist thinking indicators                     │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │ useChat() from Vercel AI SDK                   │
├───────────────┴───────────────────────────────────────────────┤
│                  CLIENT STATE LAYER                            │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  useChat (from ai/react)                              │     │
│  │  - messages: Message[] (role, content, toolInvocations)│    │
│  │  - input: string                                      │     │
│  │  - handleSubmit(), append()                           │     │
│  │  - isLoading, error                                   │     │
│  │  - Streams to /api/chat                               │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │ POST /api/chat                                 │
├───────────────┴───────────────────────────────────────────────┤
│                    API ROUTE LAYER                             │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  /api/chat/route.ts (NEW)                             │     │
│  │  - streamText() from ai package                       │     │
│  │  - anthropic() provider                               │     │
│  │  - messages history from request                      │     │
│  │  - tools: specialist agent calls                      │     │
│  │  - onFinish: persist to Supabase                      │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │ OR direct Anthropic SDK                        │
│               ↓                                                │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  Alternative: Custom SSE Handler                      │     │
│  │  - Reuses runCoordinatorLoop pattern                  │     │
│  │  - Adapts MessageParam[] from useChat                 │     │
│  │  - Returns SSE stream compatible with useChat         │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │                                                │
├───────────────┴───────────────────────────────────────────────┤
│          COORDINATOR LAYER (REFACTORED)                        │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  runConversationalCoordinator (REFACTORED)            │     │
│  │  - Receives messages: Anthropic.MessageParam[]        │     │
│  │  - Decides: answer | call specialist | ask question   │     │
│  │  - System prompt: conversational coordinator          │     │
│  │  - Tools: same specialists + conversation_tools       │     │
│  │  - Returns: text response + tool calls                │     │
│  │  - NO end_turn completion check (ongoing convo)       │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               │ executeSpecialist() (unchanged)                │
├───────────────┴───────────────────────────────────────────────┤
│                SPECIALIST LAYER (UNCHANGED)                    │
│  ┌─────────┐  ┌─────────┐                                     │
│  │Extractor│  │Generator│  (same as v1.0)                     │
│  │ (active)│  │ (active)│                                     │
│  └────┬────┘  └────┬────┘                                     │
│       │ forced     │ forced                                    │
│       │ tool_choice│ tool_choice                               │
│       ↓            ↓                                           │
│  Extraction    UseCases                                        │
├─────────────────────────────────────────────────────────────┤
│                    STATE LAYER (EXTENDED)                      │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  ConversationState (NEW)                              │     │
│  │  - conversationId: string                             │     │
│  │  - messages: Message[] (with tool calls)              │     │
│  │  - attachedResults: Map<msgId, PipelineResult>        │     │
│  │  - coordinatorContext: CoordinatorState               │     │
│  └────────────┬─────────────────────────────────────────┘     │
│               ↓                                                │
│  ┌──────────────────────────────────────────────────────┐     │
│  │  Supabase (EXTENDED)                                  │     │
│  │  - conversations (NEW: id, created_at, title)         │     │
│  │  - messages (NEW: conversation_id, role, content)     │     │
│  │  - tool_invocations (NEW: message_id, tool, result)   │     │
│  │  - pipelines (EXISTS: linked to messages via FK)      │     │
│  │  - activity (EXISTS: linked to pipelines)             │     │
│  └──────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

### Key Architectural Changes

| Component | v1.0 (Pipeline) | v2.0 (Chat) | Migration Strategy |
|-----------|-----------------|-------------|-------------------|
| **Entry Point** | PipelineForm (transcript textarea + submit) | ChatInterface (message input + history) | Coexist: form remains for bulk input, chat for conversation |
| **Coordinator Mode** | Pipeline loop (runs to completion) | Conversational (responds per message) | New function `runConversationalCoordinator` alongside `runCoordinatorLoop` |
| **Client State** | `usePipelineStream` (SSE parser) | `useChat` (Vercel AI SDK) | New hook wraps useChat, backwards-compatible with pipeline mode |
| **API Route** | `/api/pipeline` (SSE stream) | `/api/chat` (text stream or SSE) | Both routes coexist, chat route calls coordinator differently |
| **Persistence** | Pipeline-centric (pipelines table) | Conversation-centric (conversations + messages tables) | New tables extend existing schema |
| **Result Rendering** | PipelineResults component (tab-based) | Rich cards in chat stream (inline) | Shared result components, different contexts |
| **Tool Invocation** | Hidden (internal to coordinator) | Visible (activity indicators, throbber) | Enhanced ActivityLogEntry rendering in chat |

## Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|----------------|----------------|
| **ChatInterface** | Message input/display, file drops, rich cards | New React component, uses `useChat` hook |
| **useChat (Vercel AI SDK)** | Client state for messages, streaming, submission | `npm install ai` → `import { useChat } from 'ai/react'` |
| **ConversationManager** | Conversation CRUD, switching, history | New client component for sidebar |
| **ChatApiRoute** | Route handler for `/api/chat` | New Next.js route, calls coordinator with messages |
| **runConversationalCoordinator** | Message-based coordinator (not loop-based) | Refactored from `runCoordinatorLoop`, single turn per call |
| **ConversationPersistence** | Save/load conversations + messages | New Supabase functions in `src/lib/db/conversations.ts` |
| **RichMessageRenderer** | Renders text, cards, tool calls | New component hierarchy for message types |
| **ChatSidebar** | Persistent sidebar in root layout | New layout component, wraps children |

## Recommended Project Structure

### New Directories

```
src/
├── app/
│   ├── layout.tsx                      # MODIFIED: wrap with ChatLayout
│   ├── api/
│   │   ├── pipeline/route.ts           # EXISTS (unchanged)
│   │   └── chat/
│   │       └── route.ts                # NEW: chat API route
├── components/
│   ├── chat/                           # NEW: chat-specific components
│   │   ├── chat-interface.tsx          # Message list + input
│   │   ├── chat-message.tsx            # Single message renderer
│   │   ├── chat-input.tsx              # Input with drag-drop
│   │   ├── chat-sidebar.tsx            # Conversation list
│   │   ├── rich-cards/                 # Result cards for chat
│   │   │   ├── insight-card.tsx        # Extraction results
│   │   │   ├── use-case-card.tsx       # Use case results
│   │   │   └── specialist-activity.tsx # Tool call indicators
│   │   └── conversation-manager.tsx    # Conversation switching
│   ├── pipeline-form.tsx               # EXISTS (coexists for bulk mode)
│   ├── pipeline-results.tsx            # EXISTS (shared with chat cards)
│   └── ui/                             # EXISTS (shadcn components)
├── lib/
│   ├── agents/
│   │   ├── coordinator.ts              # EXISTS: add runConversationalCoordinator
│   │   ├── specialists.ts              # EXISTS (unchanged)
│   │   └── conversation-tools.ts       # NEW: chat-specific tools
│   ├── db/
│   │   ├── conversations.ts            # NEW: conversation CRUD
│   │   ├── messages.ts                 # NEW: message persistence
│   │   ├── pipelines.ts                # EXISTS (linked from messages)
│   │   └── activity.ts                 # EXISTS (linked from pipelines)
│   ├── hooks/
│   │   ├── use-pipeline-stream.ts      # EXISTS (unchanged)
│   │   └── use-conversation-chat.ts    # NEW: wrapper for useChat
│   └── prompts/
│       ├── coordinator-pipeline.ts     # EXISTS (current system prompt)
│       └── coordinator-conversational.ts # NEW: conversational system prompt
├── types/
│   ├── agent.ts                        # EXISTS: extend for chat
│   ├── pipeline.ts                     # EXISTS (unchanged)
│   ├── conversation.ts                 # NEW: chat types
│   └── message.ts                      # NEW: message types
└── layouts/
    └── chat-layout.tsx                 # NEW: root layout with sidebar
```

### Structure Rationale

- **components/chat/**: Isolates all chat UI logic from pipeline UI. Clean separation enables parallel development.
- **lib/agents/conversation-tools.ts**: Chat-specific tools (e.g., `summarize_conversation`, `search_past_results`) separate from pipeline tools.
- **lib/db/conversations.ts + messages.ts**: New persistence layer for chat. Separate from pipelines but linked via foreign keys.
- **lib/hooks/use-conversation-chat.ts**: Abstracts Vercel AI SDK's `useChat`, adds conversation management, maintains compatibility with activity log rendering.
- **lib/prompts/coordinator-conversational.ts**: New system prompt for conversational mode. Pipeline prompt preserved for bulk processing.
- **layouts/chat-layout.tsx**: Persistent sidebar pattern. Wraps all pages, manages global chat state.

## Architectural Patterns

### Pattern 1: Dual-Mode Coordinator

**What:** Coordinator operates in two modes: pipeline mode (runs to completion) and conversational mode (responds per turn).

**When to use:** When refactoring batch system to conversational but want to preserve batch capability.

**Trade-offs:**
- ✅ Pros: Preserves existing pipeline functionality, gradual migration, both modes share specialist agents
- ❌ Cons: Code duplication risk, need clear mode boundaries, two system prompts to maintain

**Implementation Strategy:**

```typescript
// src/lib/agents/coordinator.ts

// EXISTS: Pipeline mode (unchanged)
export async function* runCoordinatorLoop(
  transcript: string,
  checkpointState?: CompletedStages,
  signal?: AbortSignal,
  pipelineId?: string
): AsyncGenerator<SSEEvent> {
  // Loop up to MAX_ITERATIONS until all stages complete
  // System prompt: COORDINATOR_SYSTEM_PROMPT (German, pipeline-focused)
  // Yield: ActivityLogEntry, checkpoint, done events
}

// NEW: Conversational mode
export async function* runConversationalCoordinator(
  messages: Anthropic.MessageParam[],
  conversationId: string,
  signal?: AbortSignal
): AsyncGenerator<ConversationEvent> {
  // Single turn: respond to latest message
  // System prompt: CONVERSATIONAL_SYSTEM_PROMPT (context-aware)
  // Yield: text chunks, tool calls, specialist activity
  // NO completion check — conversation is ongoing

  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: COORDINATOR_MAX_TOKENS,
    system: CONVERSATIONAL_SYSTEM_PROMPT,
    messages,
    tools: [...coordinatorTools, ...conversationTools],
    tool_choice: { type: 'auto' },
    thinking: { type: 'enabled', budget_tokens: COORDINATOR_THINKING_BUDGET },
  });

  // Process response
  for (const block of response.content) {
    if (block.type === 'text') {
      yield { type: 'text_delta', content: block.text };
    } else if (block.type === 'tool_use') {
      yield { type: 'tool_start', toolName: block.name };
      const result = await executeSpecialist(block.name, block.input as Record<string, unknown>, state, pipelineId);
      yield { type: 'tool_result', toolName: block.name, result };
    }
  }

  // NO end_turn check — conversational mode never "completes"
}
```

**Key Differences:**

| Aspect | Pipeline Mode | Conversational Mode |
|--------|--------------|---------------------|
| **Invocation** | Once per pipeline | Once per user message |
| **Loop** | Up to 10 iterations | Single turn (API route loops externally) |
| **Completion** | `end_turn` + all stages done | Never completes (ongoing conversation) |
| **State** | CoordinatorState (stages) | ConversationState (messages + context) |
| **System Prompt** | "Complete all pipeline stages" | "You are a conversational assistant coordinating specialists" |

### Pattern 2: Vercel AI SDK Integration

**What:** Use Vercel AI SDK's `useChat` hook for client-side chat state and `streamText` for server-side streaming.

**When to use:** When building chat interfaces in Next.js with streaming LLM responses.

**Trade-offs:**
- ✅ Pros: Handles message state, streaming, loading states automatically; standard patterns; tool call support
- ❌ Cons: Abstracts Anthropic SDK (less control), opinionated message format, learning curve for custom tool rendering

**Implementation:**

```typescript
// Client: src/components/chat/chat-interface.tsx
'use client';

import { useChat } from 'ai/react';
import { ChatMessage } from './chat-message';
import { ChatInput } from './chat-input';

export function ChatInterface({ conversationId }: { conversationId: string }) {
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
    api: '/api/chat',
    id: conversationId,
    body: { conversationId }, // Pass to route
    onFinish: (message) => {
      // Optional: custom handling when response completes
    },
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto">
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}
      </div>
      <ChatInput
        value={input}
        onChange={handleInputChange}
        onSubmit={handleSubmit}
        isLoading={isLoading}
      />
    </div>
  );
}
```

```typescript
// Server: src/app/api/chat/route.ts
import { anthropic } from '@ai-sdk/anthropic';
import { streamText } from 'ai';

export async function POST(request: Request) {
  const { messages, conversationId } = await request.json();

  // Option A: Use Vercel AI SDK's streamText (simplest)
  const result = streamText({
    model: anthropic('claude-sonnet-4-5-20250929'),
    messages,
    tools: {
      extract_insights: {
        description: 'Extract insights from transcript',
        parameters: z.object({
          transcript_preview: z.string(),
        }),
        execute: async (params) => {
          // Call executeSpecialist
          const state = {}; // Build from conversation context
          return await executeSpecialist('extract_insights', params, state);
        },
      },
      // ... other tools
    },
    onFinish: async ({ response }) => {
      // Persist to Supabase
      await saveMessage(conversationId, 'assistant', response.text);
    },
  });

  return result.toDataStreamResponse();
}
```

**Alternative (Direct Anthropic SDK):**

```typescript
// Server: src/app/api/chat/route.ts
import { NextRequest } from 'next/server';
import { runConversationalCoordinator } from '@/lib/agents/coordinator';

export async function POST(request: NextRequest) {
  const { messages, conversationId } = await request.json();

  // Convert Vercel AI SDK messages to Anthropic MessageParam format
  const anthropicMessages = messages.map((msg: any) => ({
    role: msg.role === 'user' ? 'user' : 'assistant',
    content: msg.content,
  }));

  // Use existing SSE pattern
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      for await (const event of runConversationalCoordinator(
        anthropicMessages,
        conversationId,
        request.signal
      )) {
        const data = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(data));
      }

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
```

**Recommendation:** Start with **Option A (Vercel AI SDK)** for rapid prototyping, migrate to **Option B (Direct Anthropic SDK)** if custom tool rendering or SSE event structure is needed.

### Pattern 3: Root Layout Persistent Chat Sidebar

**What:** Chat interface persists across all routes via Next.js root layout, similar to Claude Code's sidebar.

**When to use:** When chat is a global feature, not page-specific; enables continuous conversation across navigation.

**Trade-offs:**
- ✅ Pros: Always accessible, state persists across routes, feels like native chat app
- ❌ Cons: Layout complexity, need careful state management, mobile responsive challenges

**Implementation:**

```typescript
// src/app/layout.tsx
import { ChatLayout } from '@/layouts/chat-layout';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ChatLayout>
          {children}
        </ChatLayout>
      </body>
    </html>
  );
}
```

```typescript
// src/layouts/chat-layout.tsx
'use client';

import { useState } from 'react';
import { ChatSidebar } from '@/components/chat/chat-sidebar';
import { ConversationManager } from '@/components/chat/conversation-manager';

export function ChatLayout({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(true);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);

  return (
    <div className="flex h-screen">
      {/* Main content area */}
      <main className={`flex-1 transition-all ${isOpen ? 'mr-96' : 'mr-0'}`}>
        {children}
      </main>

      {/* Persistent chat sidebar */}
      <aside
        className={`fixed right-0 top-0 h-full w-96 border-l bg-background transition-transform ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <ConversationManager
          conversationId={currentConversationId}
          onConversationChange={setCurrentConversationId}
          onClose={() => setIsOpen(false)}
        />
      </aside>

      {/* Toggle button when closed */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed right-4 bottom-4 rounded-full bg-primary p-4 shadow-lg"
        >
          Chat
        </button>
      )}
    </div>
  );
}
```

**State Management Considerations:**
- Use React Context or Zustand for global chat state
- Persist `currentConversationId` to localStorage
- Load conversation history on mount
- Handle conversation switching without losing message scroll position

### Pattern 4: Rich Message Rendering with Tool Call Visualization

**What:** Render different message types (text, tool calls, results) with specialized components.

**When to use:** Multi-agent systems where tool invocations are valuable user feedback.

**Trade-offs:**
- ✅ Pros: Transparency (user sees agent reasoning), better debugging UX, professional feel
- ❌ Cons: UI complexity, need to handle all tool result types, can clutter chat

**Implementation:**

```typescript
// src/components/chat/chat-message.tsx
import { InsightCard } from './rich-cards/insight-card';
import { UseCaseCard } from './rich-cards/use-case-card';
import { SpecialistActivity } from './rich-cards/specialist-activity';

interface ChatMessageProps {
  message: Message; // From useChat
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div className={`max-w-[80%] rounded-lg p-4 ${
        isUser ? 'bg-primary text-primary-foreground' : 'bg-muted'
      }`}>
        {/* Text content */}
        {message.content && (
          <div className="prose prose-sm">{message.content}</div>
        )}

        {/* Tool invocations */}
        {message.toolInvocations?.map((tool) => (
          <div key={tool.toolCallId} className="mt-2">
            {tool.state === 'call' && (
              <SpecialistActivity toolName={tool.toolName} status="running" />
            )}
            {tool.state === 'result' && (
              <>
                <SpecialistActivity toolName={tool.toolName} status="complete" />
                {renderToolResult(tool.toolName, tool.result)}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function renderToolResult(toolName: string, result: any) {
  switch (toolName) {
    case 'extract_insights':
      return <InsightCard insights={result} />;
    case 'generate_use_cases':
      return <UseCaseCard useCases={result} />;
    default:
      return <pre>{JSON.stringify(result, null, 2)}</pre>;
  }
}
```

**Tool Call Lifecycle:**
1. User message arrives
2. Coordinator decides to call specialist
3. `toolInvocations` appears in message with `state: 'call'`
4. UI shows throbber with specialist name
5. Specialist completes
6. `state` updates to `'result'`
7. UI renders rich card with results

### Pattern 5: Conversation Persistence Schema

**What:** Database schema for storing conversations, messages, and tool invocations.

**When to use:** When chat needs to persist across sessions or support history.

**Trade-offs:**
- ✅ Pros: Users can return to conversations, full audit trail, supports conversation sharing
- ❌ Cons: Database growth, privacy considerations, query complexity

**Schema Design:**

```sql
-- New table: conversations
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT, -- Auto-generated from first message or user-defined
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  archived BOOLEAN DEFAULT FALSE
);

-- New table: messages
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT, -- May be null if message is pure tool calls
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Rich metadata
  reasoning TEXT, -- Extended thinking output
  model TEXT, -- Which model generated this (for auditing)

  CONSTRAINT messages_conversation_fk FOREIGN KEY (conversation_id)
    REFERENCES conversations(id) ON DELETE CASCADE
);

-- New table: tool_invocations
CREATE TABLE tool_invocations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  tool_name TEXT NOT NULL,
  tool_input JSONB NOT NULL,
  tool_result JSONB,
  status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  -- Link to existing pipeline if tool created one
  pipeline_id UUID REFERENCES pipelines(id) ON DELETE SET NULL,

  CONSTRAINT tool_invocations_message_fk FOREIGN KEY (message_id)
    REFERENCES messages(id) ON DELETE CASCADE
);

-- Modified: pipelines table (add conversation link)
ALTER TABLE pipelines
ADD COLUMN conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
ADD COLUMN message_id UUID REFERENCES messages(id) ON DELETE SET NULL;

-- Existing: activity table links to pipelines (no changes needed)
-- activity.pipeline_id → pipelines.id → pipelines.message_id → messages.id
```

**Querying Pattern:**

```typescript
// src/lib/db/conversations.ts
export async function loadConversationWithMessages(conversationId: string) {
  // Load conversation metadata
  const { data: conversation, error: convError } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', conversationId)
    .single();

  if (convError) throw convError;

  // Load all messages with tool invocations
  const { data: messages, error: msgError } = await supabase
    .from('messages')
    .select(`
      *,
      tool_invocations (*)
    `)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (msgError) throw msgError;

  return {
    ...conversation,
    messages: messages.map((msg) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      reasoning: msg.reasoning,
      createdAt: msg.created_at,
      toolInvocations: msg.tool_invocations,
    })),
  };
}
```

**Data Flow:**
1. User sends message → insert into `messages` (role: 'user')
2. Coordinator responds → insert into `messages` (role: 'assistant')
3. Coordinator calls specialist → insert into `tool_invocations` (status: 'running')
4. Specialist completes → update `tool_invocations` (status: 'completed', result)
5. If specialist creates pipeline → link `tool_invocations.pipeline_id`

## Data Flow

### Conversational Request Flow

```
[User Types Message in Chat]
    ↓
[useChat.append()] → POST /api/chat
    ↓
[ChatApiRoute] → Load conversation history from Supabase
    ↓
[Build messages array] → [...history, new user message]
    ↓
[runConversationalCoordinator] → Single turn with Claude
    ↓ (coordinator decides)
    ├─ [Text Response] → Stream to client → Display in chat
    │
    ├─ [Tool Call: extract_insights] → executeSpecialist('extract_insights', ...)
    │   ↓
    │   [Extractor Agent] → Extract pain points, processes, opportunities
    │   ↓
    │   [Save to pipelines table] → Insert extraction result
    │   ↓
    │   [Tool Result] → Return to coordinator → Stream to client
    │   ↓
    │   [Render InsightCard in chat]
    │
    └─ [Tool Call: generate_use_cases] → executeSpecialist('generate_use_cases', ...)
        ↓
        [Generator Agent] → Generate use cases from extraction
        ↓
        [Save to pipelines table] → Update with use cases
        ↓
        [Tool Result] → Return to coordinator → Stream to client
        ↓
        [Render UseCaseCard in chat]
    ↓
[Coordinator returns final text] → "I've analyzed your transcript and generated 8 use cases..."
    ↓
[Save assistant message] → Insert into messages table
    ↓
[Save tool invocations] → Insert into tool_invocations table (linked to message)
    ↓
[Client receives complete response] → UI updates with final state
```

### State Persistence Flow

```
[Conversation Start]
    ↓
[Create conversation record] → conversations.id
    ↓
[User Message 1] → messages table (conversation_id FK)
    ↓
[Assistant Response 1] → messages table
    │   ├─ tool_invocations (if any) → tool_invocations table (message_id FK)
    │   └─ pipeline (if created) → pipelines table (conversation_id FK)
    ↓
[User Message 2] → messages table
    ↓
[Load full history] → conversations JOIN messages JOIN tool_invocations
    ↓
[Pass to coordinator] → Coordinator has full context
    ↓
[Assistant Response 2] → New message + tool invocations
    ↓
[Repeat...]
```

**Key Persistence Points:**
1. **After user message:** Immediately save to `messages` table
2. **Before coordinator call:** Load full conversation history
3. **During tool execution:** Update `tool_invocations.status` to 'running'
4. **After tool completion:** Update with result, duration, pipeline link
5. **After coordinator response:** Save assistant message with reasoning
6. **On error:** Save with error status, preserve partial results

### Integration with Existing Pipeline System

```
[Chat Message: "Analyze this transcript: <paste>"]
    ↓
[Coordinator] → Recognizes transcript input
    ↓
[Tool: extract_insights] → Creates NEW pipeline record
    │   ↓
    │   pipelines.conversation_id = current conversation
    │   pipelines.message_id = triggering message
    │   ↓
    │   [Extraction completes] → Save to pipelines.extraction
    │   ↓
    │   [Activity log] → activity.pipeline_id FK
    │
    ↓
[Tool: generate_use_cases] → Updates SAME pipeline record
    │   ↓
    │   pipelines.use_cases = generated use cases
    │   ↓
    │   [Activity log] → activity.pipeline_id FK
    │
    ↓
[Coordinator response] → "Analysis complete. See results above."
    ↓
[Chat UI] → Renders InsightCard + UseCaseCard from tool results
    ↓
[User can click "View Details"] → Navigate to /pipelines/{id}
    ↓
[PipelineResults component] → Loads from pipelines table (same data, different view)
```

**Bidirectional Link:**
- Chat → Pipeline: `tool_invocations.pipeline_id` links to `pipelines.id`
- Pipeline → Chat: `pipelines.message_id` links back to originating chat message
- Activity log visible in both: chat shows inline, pipeline detail page shows full trace

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| **0-100 users** (MVP) | Single Next.js server, Supabase free tier, in-memory conversation state during request, simple message persistence |
| **100-1K users** | Supabase Pro (higher limits), conversation caching in Redis (active conversations), connection pooling, rate limiting per user |
| **1K-10K users** | Separate chat API from main app (scale independently), message queue for async specialist calls, CDN for static chat assets, conversation archival strategy |
| **10K+ users** | Multi-region deployment, read replicas for conversation history, streaming specialist results (don't wait for full completion), conversation summarization (reduce context size) |

### Scaling Priorities

1. **First bottleneck:** Database writes (messages + tool_invocations)
   - **Fix:** Batch message writes, use unlogged tables for tool_invocations (Postgres), async writes with eventual consistency

2. **Second bottleneck:** Conversation history loading (long conversations)
   - **Fix:** Paginate message history, summarize old messages (Claude's context caching), load only recent N messages + summary

3. **Third bottleneck:** Concurrent specialist calls per conversation
   - **Fix:** Queue system (BullMQ), limit concurrent tool executions per user, return "thinking..." immediately with async completion notification

## Anti-Patterns

### Anti-Pattern 1: Mixing Pipeline and Conversational Modes in One Function

**What people do:** Try to make `runCoordinatorLoop` support both modes with flags.

**Why it's wrong:** Modes have fundamentally different control flow (loop vs single turn), different completion semantics, different error handling. Conditional logic becomes spaghetti.

**Do this instead:**
- Separate functions: `runCoordinatorLoop` (pipeline) and `runConversationalCoordinator` (chat)
- Share common code via helpers: `executeSpecialist`, `processToolUse`, `saveActivity`
- Each mode has its own system prompt
- Different return types: `AsyncGenerator<SSEEvent>` vs `AsyncGenerator<ConversationEvent>`

```typescript
// ❌ Wrong: One function with mode flag
async function runCoordinator(input: string, mode: 'pipeline' | 'chat') {
  if (mode === 'pipeline') {
    // Loop logic
    while (iterations < MAX_ITERATIONS) { ... }
  } else {
    // Single turn logic
    // But what about loop? What about completion check?
    // Conditional hell
  }
}

// ✅ Right: Separate functions
async function* runCoordinatorLoop(...) { /* Pipeline */ }
async function* runConversationalCoordinator(...) { /* Chat */ }

// Shared helpers
async function executeSpecialist(...) { /* Used by both */ }
```

### Anti-Pattern 2: Not Persisting Tool Invocations

**What people do:** Store only final assistant messages, lose tool call details.

**Why it's wrong:** Cannot reconstruct conversation state, debugging impossible, cannot show "thinking" indicators on reload, no audit trail.

**Do this instead:**
- Store tool invocations in separate table linked to messages
- Include tool input, output, duration, status
- Link to pipeline if tool created one
- Render tool invocations when loading conversation history

```typescript
// ❌ Wrong: Only store final text
await supabase.from('messages').insert({
  conversation_id,
  role: 'assistant',
  content: 'I analyzed your transcript and found 5 key insights.',
  // Tool calls lost! User sees text but not what happened.
});

// ✅ Right: Store message + tool invocations
const { data: message } = await supabase.from('messages').insert({
  conversation_id,
  role: 'assistant',
  content: 'I analyzed your transcript...',
}).select().single();

// Store each tool invocation
for (const tool of toolInvocations) {
  await supabase.from('tool_invocations').insert({
    message_id: message.id,
    tool_name: tool.name,
    tool_input: tool.input,
    tool_result: tool.result,
    status: 'completed',
    pipeline_id: tool.pipelineId,
  });
}
```

### Anti-Pattern 3: Loading Entire Conversation History Every Time

**What people do:** Pass all messages from conversation start to coordinator on every turn.

**Why it's wrong:** Context window fills up fast, slow API calls, high token costs, Anthropic charges for repeated context (unless using prompt caching correctly).

**Do this instead:**
- Use sliding window: last N messages + summary of older messages
- Enable prompt caching for conversation history (90% cost reduction)
- Summarize conversations periodically (Claude can compress 100 messages → 1 summary)
- Load tool results on-demand (don't inline large extraction results in messages)

```typescript
// ❌ Wrong: Load everything
const allMessages = await loadAllMessages(conversationId);
// 500 messages × 1000 tokens = 500k tokens context

// ✅ Right: Sliding window + summary
const recentMessages = await loadRecentMessages(conversationId, limit: 20);
const summary = await loadConversationSummary(conversationId);

const messages = [
  { role: 'system', content: `Conversation summary: ${summary}` },
  ...recentMessages,
];
// 20 messages × 1000 tokens + 200 token summary = 20.2k tokens
```

**Prompt Caching Strategy:**
```typescript
// Mark conversation history for caching (Anthropic SDK)
const response = await claude.messages.create({
  model: CLAUDE_MODEL,
  system: [
    { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: `Conversation history: ${summary}`, cache_control: { type: 'ephemeral' } },
  ],
  messages: recentMessages,
  // ...
});
// Repeated calls hit cache (0.1x cost) if history unchanged
```

### Anti-Pattern 4: Blocking UI on Tool Execution

**What people do:** Wait for specialist to complete before showing any response.

**Why it's wrong:** Poor UX (user sees nothing for 30+ seconds), feels broken, high abandonment.

**Do this instead:**
- Stream coordinator's text response immediately
- Show tool call indicators ("Analyzing transcript..." throbber)
- Stream tool results as they complete
- Use optimistic UI updates (show "processing" card, update when done)

```typescript
// ❌ Wrong: Wait for everything
async function handleMessage(message: string) {
  setLoading(true);
  const response = await fetch('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
  const result = await response.json();
  setMessages((prev) => [...prev, result]);
  setLoading(false);
  // User sees nothing until full response ready
}

// ✅ Right: Stream updates
function handleMessage(message: string) {
  const { messages, handleSubmit } = useChat({
    api: '/api/chat',
    onChunk: (chunk) => {
      // UI updates as coordinator streams text
    },
  });
  handleSubmit(new Event('submit')); // Triggers streaming
  // User sees immediate feedback, then tool indicators, then results
}
```

### Anti-Pattern 5: No Conversation Title Auto-Generation

**What people do:** Force user to name every conversation or use generic "New Chat 1", "New Chat 2".

**Why it's wrong:** Poor UX, users forget conversation context, hard to find old conversations.

**Do this instead:**
- Auto-generate title from first user message (first 50 chars)
- Let coordinator suggest better title after first response
- Allow user to rename anytime
- Show preview of recent message in conversation list

```typescript
// ❌ Wrong: Generic titles
await supabase.from('conversations').insert({
  title: 'New Conversation',
});

// ✅ Right: Auto-generate
async function createConversation(firstMessage: string) {
  const title = firstMessage.slice(0, 50) + (firstMessage.length > 50 ? '...' : '');

  const { data } = await supabase.from('conversations').insert({
    title,
  }).select().single();

  // Later: ask coordinator for better title
  const suggestedTitle = await claude.messages.create({
    model: 'claude-haiku-4-5', // Cheap model for title gen
    messages: [
      { role: 'user', content: firstMessage },
      { role: 'assistant', content: '...' }, // First response
    ],
    system: 'Suggest a concise 5-7 word title for this conversation.',
  });

  await supabase.from('conversations').update({
    title: suggestedTitle,
  }).eq('id', data.id);
}
```

## Integration Points

### New Components → Existing Components

| New Component | Integrates With | How |
|---------------|-----------------|-----|
| **ChatInterface** | PipelineResults | Renders PipelineResults as rich card when tool completes |
| **ChatApiRoute** | runCoordinatorLoop | Wraps in conversational adapter OR calls new runConversationalCoordinator |
| **ConversationPersistence** | Pipelines DB | Foreign keys link messages → pipelines, tool_invocations → pipelines |
| **useConversationChat** | usePipelineStream | Can switch modes: chat uses useChat, bulk uses usePipelineStream |
| **RichMessageRenderer** | ActivityLog | Shares activity rendering logic, different contexts |

### Modified Components

| Component | Modification | Why |
|-----------|--------------|-----|
| **app/layout.tsx** | Wrap with ChatLayout | Persistent sidebar |
| **coordinator.ts** | Add runConversationalCoordinator function | New conversational mode |
| **pipelines table** | Add conversation_id, message_id columns | Link to chat |
| **agent.ts types** | Add ConversationEvent type | Chat-specific events |

### Coexistence Strategy

Both systems coexist during transition:

1. **PipelineForm remains:** Bulk processing mode for users who prefer form input
2. **ChatInterface added:** Conversational mode for iterative work
3. **Shared specialist agents:** Both modes call same executeSpecialist functions
4. **Shared database:** Pipelines created via chat visible in pipeline list
5. **Shared results rendering:** PipelineResults component used in both contexts

**Migration Path:**
- Phase 1: Add chat alongside form (both work)
- Phase 2: User feedback determines primary UX
- Phase 3: Deprecate less-used mode OR keep both (different use cases)

## Build Order (Dependency-Based)

### Phase 1: Database Schema (Week 1)
**Build:** New tables (conversations, messages, tool_invocations), modify pipelines table
**Why first:** Everything depends on persistence layer
**Validate:** Can insert conversation, messages, tool_invocations via SQL

### Phase 2: Conversation Persistence Layer (Week 1)
**Build:** src/lib/db/conversations.ts, messages.ts with CRUD functions
**Why now:** API routes need this
**Validate:** Can create conversation, save/load messages programmatically

### Phase 3: Conversational Coordinator (Week 1-2)
**Build:** runConversationalCoordinator in coordinator.ts, new system prompt
**Why now:** Core chat logic before UI
**Validate:** Can call with messages array, get text + tool calls back

### Phase 4: Chat API Route (Week 2)
**Build:** /api/chat/route.ts with Vercel AI SDK or custom SSE
**Why now:** Bridges client and coordinator
**Validate:** POST messages, receive streaming response

### Phase 5: Basic Chat UI (Week 2-3)
**Build:** ChatInterface, ChatMessage, ChatInput components
**Why now:** Minimal UI to test end-to-end
**Validate:** Can send message, see response, no tool calls yet

### Phase 6: Tool Call Rendering (Week 3)
**Build:** SpecialistActivity, InsightCard, UseCaseCard in chat context
**Why now:** Makes tool calls visible
**Validate:** Specialist execution shows throbber → result card

### Phase 7: Root Layout Integration (Week 3-4)
**Build:** ChatLayout, ChatSidebar, ConversationManager
**Why now:** Full chat UX with persistence
**Validate:** Chat persists across navigation, conversation switching works

### Phase 8: Polish & Coexistence (Week 4)
**Build:** Link between chat and pipeline views, conversation history UI
**Why now:** User can switch between modes
**Validate:** Create pipeline in chat → visible in pipeline list

**Critical Dependencies:**
- Phase 3 requires Phase 2 (persistence layer)
- Phase 4 requires Phase 3 (conversational coordinator)
- Phase 5 requires Phase 4 (API route)
- Phase 6 requires Phase 5 (basic chat working)
- Phase 7 requires Phase 5 (can develop in parallel with Phase 6)

**Parallelization Opportunities:**
- Phase 2 + Phase 3 can be parallel (different developers)
- Phase 6 + Phase 7 can be parallel (UI work, different components)

## Refactoring Strategy: Pipeline → Conversational

### Coordinator Refactoring

**Current: Pipeline Loop**
```typescript
// Loops until all stages complete OR max iterations
while (iterations < MAX_ITERATIONS) {
  const response = await claude.messages.create({ ... });

  // Process tool calls
  for (const tool of toolUseBlocks) {
    await executeSpecialist(tool.name, tool.input, state);
  }

  // Check completion
  if (response.stop_reason === 'end_turn') {
    if (state.extraction && state.useCases) {
      yield { type: 'done', data: stateToCompletedStages(state) };
      return; // Pipeline complete
    }
  }
}
```

**Target: Conversational Turn**
```typescript
// Single turn, no loop (API route handles repeated calls)
const response = await claude.messages.create({
  model: CLAUDE_MODEL,
  messages, // From request (includes history)
  system: CONVERSATIONAL_SYSTEM_PROMPT,
  tools: [...coordinatorTools, ...conversationTools],
  tool_choice: { type: 'auto' },
});

// Stream text immediately
for (const block of response.content) {
  if (block.type === 'text') {
    yield { type: 'text_delta', content: block.text };
  } else if (block.type === 'tool_use') {
    yield { type: 'tool_start', toolName: block.name };
    const result = await executeSpecialist(block.name, block.input, state);
    yield { type: 'tool_result', toolName: block.name, result };
  }
}

// NO completion check — conversation is ongoing
// Coordinator may say "I need more info" or "Done! Want to refine?"
```

**Key Changes:**
1. **Remove loop:** API route calls coordinator per message (external loop)
2. **Remove completion check:** Conversational mode never "completes"
3. **Add conversation context:** Build state from conversation history, not just current transcript
4. **New system prompt:** "You are a conversational assistant" vs "Complete all pipeline stages"
5. **New tools:** Add `ask_user`, `summarize_conversation`, `search_past_results`

### System Prompt Refactoring

**Current: Pipeline Prompt (German)**
```
Du bist ein Coordinator-Agent für eine AI-Consulting-Pipeline...
Deine Aufgabe ist es, selbstständig zu entscheiden, welche Spezialisten wann aufgerufen werden...
Die Pipeline umfasst nur 2 Stages: Extraction und Generation.
```

**Target: Conversational Prompt**
```
You are a conversational AI consultant coordinator. You help consultants analyze interview transcripts and generate AI use cases through natural conversation.

**Your role:**
- Respond to user messages with helpful, context-aware replies
- Decide when to call specialist agents vs. answer directly
- Ask clarifying questions when needed
- Provide proactive suggestions based on conversation history

**Available specialists:**
1. extract_insights — Analyze transcripts for pain points, processes, opportunities
2. generate_use_cases — Derive AI use cases from extracted insights

**Available conversation tools:**
1. ask_user — Request clarification or additional information
2. search_past_results — Retrieve results from earlier in the conversation
3. summarize_conversation — Provide a summary of what's been discussed

**Behavior guidelines:**
- Start by understanding what the user wants to accomplish
- If they paste a transcript, offer to analyze it (don't auto-analyze without confirmation)
- After calling a specialist, explain what you found and ask if they want to dig deeper
- If user asks about past results, use search_past_results instead of re-running
- Be conversational, not robotic — you're a helpful coworker

**Context:**
The user is a consultant conducting client interviews. They're trying to identify AI/GenAI opportunities for their client.
```

### Type Extensions

**New Types for Chat:**
```typescript
// src/types/conversation.ts
export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  reasoning?: string; // Extended thinking
  toolInvocations?: ToolInvocation[];
  createdAt: string;
}

export interface ToolInvocation {
  id: string;
  messageId: string;
  toolName: string;
  toolInput: Record<string, unknown>;
  toolResult?: Record<string, unknown>;
  status: 'pending' | 'running' | 'completed' | 'failed';
  errorMessage?: string;
  pipelineId?: string; // Link to pipeline if created
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
}

// Extends existing CoordinatorState
export interface ConversationContext extends CoordinatorState {
  conversationId: string;
  messageHistory: ConversationMessage[];
  currentPipelineId?: string; // If working on a pipeline
}

// New SSE event types for chat
export type ConversationEvent =
  | { type: 'text_delta'; content: string }
  | { type: 'tool_start'; toolName: string; toolInput: Record<string, unknown> }
  | { type: 'tool_result'; toolName: string; result: Record<string, unknown> }
  | { type: 'thinking'; reasoning: string }
  | { type: 'error'; message: string }
  | { type: 'metadata'; conversationId: string; messageId: string };
```

## Sources

### High Confidence (Existing Codebase Analysis)
- Current coordinator architecture: `src/lib/agents/coordinator.ts`
- SSE streaming pattern: `src/app/api/pipeline/route.ts`
- Client state management: `src/lib/hooks/use-pipeline-stream.ts`
- Specialist execution: `src/lib/agents/specialists.ts`
- Database schema: `src/lib/db/pipelines.ts`, `src/lib/db/activity.ts`
- Type definitions: `src/types/agent.ts`, `src/types/pipeline.ts`

### Medium Confidence (Training Data on Patterns)
- Vercel AI SDK `useChat` hook patterns (training data, not verified against current docs)
- Next.js App Router layout patterns for persistent sidebars
- Anthropic SDK message streaming patterns
- Supabase schema design for chat applications
- Tool call rendering in chat interfaces

### Low Confidence (Assumptions Requiring Validation)
- Vercel AI SDK tool invocation format (may have changed)
- Anthropic SDK streaming API details (verify exact event types)
- Supabase real-time capabilities for live chat updates (not researched)
- Next.js Server Components vs Client Components boundaries for chat (evolving patterns)

**Research Gaps:**
1. Exact Vercel AI SDK API (useChat configuration options, tool rendering format)
2. Anthropic SDK streaming tool use patterns (verify tool_result format in stream)
3. Performance characteristics of conversation history loading at scale
4. Best practices for conversation summarization frequency

**Recommended Validation:**
- Prototype Phase 3 (Conversational Coordinator) first to test core assumptions
- Build Phase 4 (Chat API Route) with both Vercel AI SDK and custom SSE, compare
- Load test conversation history queries with 1000+ messages before production

---

*Architecture research for: Agent-First Chat UI Integration*
*Researched: 2026-02-11*
*Confidence: MEDIUM — Based on existing codebase (HIGH) and training data patterns (MEDIUM). External API documentation not accessible; validation required during implementation.*
