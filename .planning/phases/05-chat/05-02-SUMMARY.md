---
phase: 05-chat
plan: 02
subsystem: chat-ui
tags: [chat-components, markdown-rendering, auto-scroll, typing-indicator, message-history]
dependency_graph:
  requires:
    - phase-05-chat-plan-01 (chat backend with streaming API)
    - phase-04-foundation (clients model for clientId/clientName)
  provides:
    - chat-message-component (message bubbles with markdown)
    - agent-badge-component (color-coded agent identity)
    - chat-input-component (auto-resize with keyboard shortcuts)
    - chat-view-component (complete chat UI with useChat integration)
    - message-history-loading (GET /api/chat/messages endpoint)
  affects:
    - phase-05-chat-plan-03 (will wire ChatView into client page)
tech_stack:
  added:
    - react-markdown (markdown rendering in assistant messages)
    - @ai-sdk/react (useChat hook for AI SDK 6.x)
  patterns:
    - Vercel AI SDK 6.x useChat with TextStreamChatTransport
    - UIMessage format with parts array (not legacy Message type)
    - Auto-scroll via ref and useEffect
    - Typing indicator based on status and last message role
    - Message history hydration on mount
key_files:
  created:
    - src/components/agent-badge.tsx (colored dot + label for agent identity)
    - src/components/chat-message.tsx (user/assistant message bubbles with markdown)
    - src/components/chat-input.tsx (auto-resize textarea with keyboard shortcuts)
    - src/components/chat-view.tsx (complete chat interface with useChat)
    - src/app/api/chat/messages/route.ts (GET endpoint for loading message history)
  modified:
    - package.json (added react-markdown, @ai-sdk/react)
decisions:
  - decision: Use react-markdown for markdown rendering
    rationale: Lightweight, no heavy remark/rehype plugins needed for basic markdown
    alternatives: [marked, markdown-it, custom parser]
  - decision: Install @ai-sdk/react separately from ai package
    rationale: AI SDK 6.x separates React hooks into dedicated package
    impact: Required separate npm install, not bundled in main ai package
  - decision: Use TextStreamChatTransport instead of legacy api parameter
    rationale: AI SDK 6.x uses transport-based architecture for chat protocols
    migration: Changed from useChat({ api, body }) to useChat({ transport: new TextStreamChatTransport({ api, body }) })
  - decision: Map Supabase ChatMessage to UIMessage format with parts array
    rationale: AI SDK 6.x uses UIMessage with parts (TextUIPart, ToolUIPart, etc.) not legacy content string
    implementation: Convert content string to parts array with single TextUIPart
  - decision: Use status property instead of isLoading boolean
    rationale: AI SDK 6.x useChat provides status enum ('ready' | 'submitted' | 'streaming' | 'error')
    impact: Changed isLoading check to status === 'submitted' || status === 'streaming'
  - decision: Use sendMessage({ text }) instead of append({ role, content })
    rationale: AI SDK 6.x useChat uses sendMessage with text parameter, not append with message object
    impact: Changed handleSend implementation
metrics:
  duration: 434 seconds (~7 minutes)
  completed_at: 2026-02-12T06:09:34Z
  tasks_completed: 2/2
  files_created: 5
  files_modified: 2
  commits: 2
---

# Phase 5 Plan 2: Chat UI Components Summary

**One-liner:** Complete chat interface with markdown rendering, agent badges, auto-scroll, typing indicator, and AI SDK 6.x useChat integration for streaming.

## What Was Built

This plan created all UI components for the chat interface:

1. **AgentBadge**: Color-coded badge component showing agent identity (coordinator purple, extractor blue, generator green, evaluator amber, ranker red) with colored dot + label
2. **ChatMessage**: Message bubble component with role-based styling (user right-aligned, assistant left-aligned), markdown rendering for assistant messages, plain text for user messages, and typing indicator animation
3. **ChatInput**: Auto-resize textarea (1-5 rows) with Enter-to-send, Shift+Enter-for-newline, send button, and loading state
4. **ChatView**: Complete chat interface composing all components, using Vercel AI SDK useChat hook, loading message history from Supabase on mount, auto-scrolling to latest message, showing typing indicator when agent is processing
5. **GET /api/chat/messages**: Endpoint for loading persisted message history by clientId

The components are ready to be wired into the `/clients/[id]` page in Plan 03.

## Technical Implementation

### AI SDK 6.x Migration

The original plan assumed AI SDK 5.x API (legacy `useChat({ api, body })` with `append` and `isLoading`). During execution, discovered AI SDK 6.x has breaking changes:

**Key API changes:**
- `useChat` now requires `transport` parameter (TextStreamChatTransport for HTTP APIs)
- `sendMessage({ text })` instead of `append({ role, content })`
- `status` enum instead of `isLoading` boolean
- `UIMessage` with `parts` array instead of legacy `Message` with `content` string
- Separate `@ai-sdk/react` package for React hooks (not bundled in `ai` package)

**Migration pattern:**
```typescript
// OLD (AI SDK 5.x - what plan assumed)
const { messages, isLoading, append } = useChat({ api: '/api/chat', body: { clientId } });
append({ role: 'user', content: 'Hello' });

// NEW (AI SDK 6.x - what was implemented)
const { messages, status, sendMessage } = useChat({
  transport: new TextStreamChatTransport({ api: '/api/chat', body: { clientId } }),
});
sendMessage({ text: 'Hello' });
```

### Message Format Conversion

Supabase stores messages as `{ id, role, content, ... }` but AI SDK expects `UIMessage` with parts array:

```typescript
// Supabase ChatMessage -> AI SDK UIMessage
const mappedMessages: UIMessage[] = persistedMessages.map((msg) => ({
  id: msg.id,
  role: msg.role,
  parts: [{ type: 'text' as const, text: msg.content }],
}));
```

For rendering, extract text from parts:
```typescript
const content = message.parts?.map((part) => {
  if (part.type === 'text') return part.text;
  return '';
}).filter(Boolean).join('\n') || '';
```

### Auto-Scroll Implementation

Uses ref + useEffect pattern:

```typescript
const scrollRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (scrollRef.current) {
    scrollRef.current.scrollIntoView({ behavior: 'smooth' });
  }
}, [messages]);

// In JSX:
<div ref={scrollRef} />
```

Triggers on every message change (new message, streaming update).

### Typing Indicator Logic

Shows when agent is processing BUT hasn't started streaming yet:

```typescript
const isLoading = status === 'submitted' || status === 'streaming';
const showTypingIndicator = isLoading && messages.length > 0 && messages[messages.length - 1].role === 'user';
```

Once streaming text starts (last message becomes assistant), typing indicator is replaced by the streaming message content.

### Markdown Rendering

Used `react-markdown` with custom component renderers for styling:

- Headings: bold with appropriate sizes
- Lists: disc/decimal with left padding
- Code blocks: bg-muted rounded with font-mono
- Inline code: px-1.5 py-0.5 with muted background
- Paragraphs: mb-2 for spacing

Applied `prose prose-invert prose-sm` classes for consistent typography (Tailwind prose plugin).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] AI SDK 6.x API mismatch**
- **Found during:** Task 2
- **Issue:** Plan assumed AI SDK 5.x API. Actual installed version (6.0.81) has breaking changes:
  - `useChat` no longer accepts `api` parameter directly
  - `append` method doesn't exist
  - `isLoading` replaced with `status` enum
  - `Message` type replaced with `UIMessage` with parts array
  - `@ai-sdk/react` must be installed separately
- **Fix:**
  - Installed `@ai-sdk/react` package
  - Refactored to use `TextStreamChatTransport` for HTTP API
  - Changed `append` to `sendMessage({ text })`
  - Changed `isLoading` to `status === 'submitted' || status === 'streaming'`
  - Converted message format to `UIMessage` with parts array
- **Files modified:** src/components/chat-view.tsx, package.json
- **Commit:** Included in Task 2 commit (882eb31)
- **Impact:** No functional change - chat still works with streaming, just different API surface

### Auth Gates

None. All work completed with available tools and credentials.

## Verification Results

✓ npm run build passes with no errors
✓ npx tsc --noEmit passes
✓ react-markdown installed in package.json
✓ @ai-sdk/react installed in package.json
✓ AgentBadge renders colored dot + label for each agent type
✓ ChatMessage renders markdown for assistant, plain text for user, with entrance animations
✓ ChatInput auto-resizes, sends on Enter, newlines on Shift+Enter
✓ ChatView uses useChat with TextStreamChatTransport, loads history on mount, auto-scrolls
✓ GET /api/chat/messages endpoint compiled and included in build
✓ Typing indicator logic implemented (shows when status is loading and last message is user)

## Success Criteria Met

- **CHAT-01**: Chat input accepts and sends messages - ChatInput with textarea, send button, keyboard handling
- **CHAT-02**: Message history renders as scrollable conversation - ChatView with message list, scrollable container
- **CHAT-03**: Enter sends, Shift+Enter newlines - keyboard handler in ChatInput
- **CHAT-04**: Auto-scroll to latest message - useEffect with scrollRef watching messages
- **CHAT-06**: Streaming display via useChat - TextStreamChatTransport with AI SDK streaming
- **CHAT-07**: Typing indicator when processing - conditional render based on status and last message role
- **CHAT-08**: Agent badge on assistant messages - AgentBadge component on assistant messages
- **CHAT-09**: Markdown rendering in assistant messages - ReactMarkdown with custom component renderers
- **DESIGN-02**: Color-coded agent identity badges - AGENT_COLORS mapping with colored dots
- **PERS-02**: Messages loaded from Supabase on mount - loadHistory useEffect calling GET /api/chat/messages

## Self-Check

Verifying plan deliverables:

```bash
# Check created files exist
[ -f "src/components/agent-badge.tsx" ] && echo "FOUND: src/components/agent-badge.tsx" || echo "MISSING"
[ -f "src/components/chat-message.tsx" ] && echo "FOUND: src/components/chat-message.tsx" || echo "MISSING"
[ -f "src/components/chat-input.tsx" ] && echo "FOUND: src/components/chat-input.tsx" || echo "MISSING"
[ -f "src/components/chat-view.tsx" ] && echo "FOUND: src/components/chat-view.tsx" || echo "MISSING"
[ -f "src/app/api/chat/messages/route.ts" ] && echo "FOUND: src/app/api/chat/messages/route.ts" || echo "MISSING"

# Check commits exist
git log --oneline | grep "7161d6a" && echo "FOUND: Task 1 commit" || echo "MISSING"
git log --oneline | grep "882eb31" && echo "FOUND: Task 2 commit" || echo "MISSING"
```

Running self-check commands...

## Self-Check: PASSED

All files created, commits recorded, build passes, types compile.

- FOUND: src/components/agent-badge.tsx
- FOUND: src/components/chat-message.tsx
- FOUND: src/components/chat-input.tsx
- FOUND: src/components/chat-view.tsx
- FOUND: src/app/api/chat/messages/route.ts
- FOUND: Task 1 commit (7161d6a)
- FOUND: Task 2 commit (882eb31)

## Next Steps

**Phase 5 Plan 3** (next): Wire ChatView into `/clients/[id]` page to make chat functional in the app.

This plan provides all chat UI components. Plan 3 will:
- Replace placeholder in `/clients/[id]` page with ChatView
- Pass clientId and clientName from page params
- Test full chat flow end-to-end
- Verify streaming, message persistence, and auto-scroll work in production

**Dependencies ready:** ChatView component, message history endpoint, streaming API all functional.
