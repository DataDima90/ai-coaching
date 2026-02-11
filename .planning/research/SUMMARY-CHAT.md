# Project Research Summary

**Project:** AI Use Case Generator v2.0 - Agent-First Chat
**Domain:** Conversational chat interface for multi-agent consulting systems
**Researched:** 2026-02-11
**Confidence:** MEDIUM-HIGH

## Executive Summary

Agent-first chat interfaces (Claude Code, ChatGPT, Cursor) have established clear user expectations for conversational AI interactions. Converting the AI Use Case Generator from a form-based pipeline to a chat interface requires three key architectural decisions: (1) enhance the existing coordinator with conversational capabilities rather than replacing it, (2) use the Vercel AI SDK for chat streaming while preserving direct Anthropic SDK usage for complex specialist orchestration, and (3) implement metadata-driven rich message rendering to display structured outputs (use cases, insights) as interactive cards rather than plain text.

The recommended approach is a hybrid coordinator model where the agent operates in two modes within the same conversation: responding conversationally for questions and clarifications, and invoking specialists or spawning full pipelines for analysis requests. This preserves the validated orchestrator-workers pattern from v1.0 while adding the conversational layer users expect. The existing SSE infrastructure, checkpoint system, activity logging, and specialist logic remain unchanged, minimizing rewrite risk.

Critical risks include unbounded context window growth (conversations accumulating 50+ messages), race conditions in message persistence due to async streaming, and losing structured specialist outputs during message rendering. Mitigation strategies include implementing conversation summarization after 20 messages, using sequential database transactions for message ordering, and enriching message metadata with type discriminators for custom component rendering.

## Key Findings

### Recommended Stack

The existing stack (Next.js 16, React 19, @anthropic-ai/sdk, Supabase, Zod 4) remains the foundation. Two focused additions enable chat UI without disrupting the validated architecture.

**Core technologies:**
- **Vercel AI SDK (ai@4.x + @ai-sdk/anthropic@1.x)**: Chat streaming, message management, React hooks — Industry standard for AI chat with Next.js App Router. Provides `useChat` hook for client-side state and `streamText` API for server-side streaming. Complements (not replaces) existing @anthropic-ai/sdk for complex agent orchestration.
- **react-dropzone@14.2.x**: Drag-and-drop transcript upload — Lightweight, accessibility-focused file upload. Enables users to drop transcript files directly into chat instead of copy-paste.
- **Supabase schema extensions**: New `conversations` table with JSONB message storage — Extends existing Supabase database with conversation persistence. Messages stored as JSONB array, linked to existing `pipelines` table via optional conversation_id column.

**Critical insight:** Vercel AI SDK handles chat UI/streaming concerns, while existing @anthropic-ai/sdk retains responsibility for tool orchestration, extended thinking, and multi-turn coordinator loops. These libraries complement each other rather than creating duplication.

**Version verification required:** Package versions (ai@4.x, @ai-sdk/anthropic@1.x) from January 2025 training data. Must verify with `npm info` before installation to check for breaking changes.

### Expected Features

Agent-first chat has 13 table-stakes features users expect in any AI chat interface, missing any creates perception of incompleteness. These include text message input, message history display, real-time streaming, conversation persistence, agent identity badges, typing indicators, send button/Enter to send, auto-scroll, basic markdown formatting, message timestamps, message grouping, error recovery, and checkpoint visibility.

**Must have (table stakes):**
- Text message input with send button — replaces form textarea as primary interaction
- Message history display with auto-scroll — replaces activity log as main view
- Real-time streaming via SSE — reuse existing pipeline SSE infrastructure
- Conversation persistence to Supabase — save/load conversations across sessions
- Agent identity badges and avatars — reuse existing AgentId badges from activity log
- Rich result cards for use cases/insights — embed existing UseCaseCard and InsightDisplay components into messages
- Checkpoint visibility in header — show which pipeline stages completed
- Error recovery with retry button — extend existing checkpoint-retry system to chat context

**Should have (competitive differentiators):**
- Activity log in sidebar for transparency — split-screen showing coordinator reasoning while chatting
- Inline refinement from message buttons — reuse existing RefinementChat component for specialist feedback
- Multi-turn context awareness — coordinator remembers previous exchanges, can reference earlier results
- File drop zone for transcript upload — drag .txt files into chat to start analysis
- Smart input suggestions — quick action buttons ("Analyze transcript", "Generate more use cases")
- Proactive notifications — coordinator suggests next steps using existing notify_user tool

**Defer (v2.1+ or validate first):**
- Conversation branching (fork conversation at any point) — HIGH complexity state management
- Message search within conversations — needs indexing infrastructure
- Voice input for transcripts — scope creep, transcription accuracy issues
- Real-time collaborative editing — requires WebSocket infrastructure and conflict resolution
- Custom agent personalities — maintenance burden, dilutes UX consistency

### Architecture Approach

The hybrid coordinator pattern preserves the validated orchestrator-workers architecture from v1.0 while adding conversational capabilities. The coordinator operates in two modes: conversational responses for questions/clarifications, and specialist dispatch for analysis requests. This dual-mode operation enables natural conversation flow without disrupting the existing specialist execution pipeline.

**Major components:**

1. **Chat Route Handler (POST /api/chat)** — New Next.js route handler using Vercel AI SDK's `streamText()`. Manages chat message streaming, routes tool calls to existing specialists, persists messages to Supabase. Complements (not replaces) existing `/api/pipeline` route.

2. **Enhanced Coordinator** — Existing coordinator.ts with extended system prompt for conversational mode. Receives full message history as context, decides whether to respond conversationally or invoke specialists. No rewrite of existing orchestration logic; enhancement is additive.

3. **Metadata-Driven Message Renderer** — Client component that discriminates message types via metadata field. Routes structured specialist outputs (ExtractionResult, UseCase[]) to appropriate rich components (InsightSummary, UseCaseCard). Keeps message structure simple while enabling rich UI.

4. **Conversation Persistence Layer** — New Supabase `conversations` table with JSONB message storage. Linked to existing `pipelines` table via optional conversation_id. Messages include type discriminator in metadata for rendering decisions.

5. **Hybrid Pipeline Execution** — Coordinator can spawn full pipeline via `start_pipeline` tool that calls existing `/api/pipeline` route. Pipeline events stream back and render as chat messages. Preserves existing checkpoint system for resume-from-failure.

**Key patterns:**
- Conversation-scoped state (each conversation independent, no cross-contamination)
- Progressive disclosure for pipeline results (collapsed cards that expand on demand)
- SSE-to-message mapping (existing SSE events become chat message types)
- Specialist outputs enriched with metadata for custom rendering

### Critical Pitfalls

Research identified 15 total pitfalls (5 critical, 5 moderate, 5 minor). Top 5 critical pitfalls that cause rewrites or major issues:

1. **Replacing instead of enhancing existing coordinator** — Rewriting coordinator logic to fit chat breaks validated specialist dispatch, activity logging, and checkpoint system. Prevention: Keep existing `runCoordinatorLoop()` unchanged, add conversational wrapper via Vercel AI SDK, route tools to existing `executeSpecialist()`.

2. **Unbounded context window growth** — Sending full conversation history on every message causes token costs to scale linearly, latency to increase, and eventual context limit exhaustion. Prevention: Implement conversation summarization after 20 messages; keep recent 10 messages full, summarize older messages into system message.

3. **Race conditions in message persistence** — Async SSE streaming plus async database writes causes messages to save out of order, making conversation history garbled. Prevention: Use sequential message IDs with PostgreSQL transaction locks or Supabase RPC function for atomic appends.

4. **Losing specialist structured output** — Specialists return structured JSON (ExtractionResult, UseCase[]) but chat rendering displays as plain text instead of rich cards. Prevention: Preserve full structured data in message metadata, not just text summaries. Message renderer discriminates on metadata.type to render appropriate components.

5. **No error recovery for long-running pipelines** — Pipelines take 1-2 minutes, network drops mid-execution lose all progress. Prevention: Store pipeline_id in conversation metadata, show "Resume pipeline" button on error, implement coordinator `resume_pipeline` tool that loads checkpoint and continues.

**Additional moderate risks:** Tight coupling to Vercel AI SDK APIs (create adapter layer), forgetting mobile/tablet UX (consultants use iPads), no conversation title auto-generation (list shows "Conversation 1, 2, 3"), activity log verbosity overwhelming chat (collapse by default), file upload without validation (reject >10MB files).

## Implications for Roadmap

Based on research, suggested phase structure optimizes for maximum component reuse from v1.0 while delivering incremental value. Four-phase approach balances risk (validate chat foundation first) with user value (conversational UX end-to-end).

### Phase 1: Chat Foundation (Replaces Form)
**Rationale:** Establish chat UI as primary interaction before adding advanced features. Validates that existing SSE pipeline can feed chat messages without behavioral changes. Minimal backend work (no coordinator prompt changes), focused on UI conversion.

**Delivers:** Chat input replaces form textarea, message history replaces results section, SSE events render as chat messages, conversation persistence to Supabase.

**Addresses:** All table-stakes features from FEATURES.md (text input, message history, streaming, persistence, agent badges, auto-scroll, send button).

**Avoids:** Pitfall #1 (replacing coordinator) by routing through existing pipeline. No changes to coordinator logic yet.

**Stack:** Vercel AI SDK for `useChat` hook, new Supabase `conversations` table, existing SSE infrastructure.

**Architecture:** MessageRenderer component with metadata discriminator, ChatContainer managing conversation state, new POST /api/chat route handler.

**Testing criteria:** Same transcript input yields same results, different UI. Conversation persists across page reloads.

### Phase 2: Rich Message Rendering
**Rationale:** Once chat foundation works, enable structured outputs to render as interactive components instead of text. Delivers immediate UX improvement (cards instead of JSON) while validating metadata-driven rendering pattern.

**Delivers:** Use cases display as UseCaseCard components (not JSON strings), insights render as InsightSummary, activity log entries show as SpecialistActivity indicators. Existing v1.0 result components embedded into chat messages.

**Addresses:** Rich result cards differentiator from FEATURES.md. Structured outputs pattern from ARCHITECTURE.md.

**Avoids:** Pitfall #4 (losing structured output) by enriching message metadata with type discriminators and full data payloads.

**Stack:** No new dependencies. Reuses existing shadcn/ui components (Card, Badge, List) from v1.0.

**Architecture:** Message metadata includes `{ type: 'extraction_result' | 'use_cases' | 'activity', data: unknown }`. MessageRenderer switches on type to render appropriate component.

**Testing criteria:** Specialist outputs appear as interactive cards with working action buttons (copy, refine, export).

### Phase 3: Conversational Coordinator
**Rationale:** With chat UI validated, enhance coordinator to respond conversationally instead of only dispatching specialists. Enables natural multi-turn conversation, clarifying questions, context awareness.

**Delivers:** Coordinator can answer questions ("What did you find in the transcript?"), ask clarifying questions ("Should I focus on automation or analytics?"), reference previous results ("Based on the 5 use cases I generated earlier...").

**Addresses:** Multi-turn context differentiator from FEATURES.md. Conversational flow requirement from ARCHITECTURE.md.

**Avoids:** Pitfall #2 (unbounded context) by implementing message summarization after 20 turns.

**Stack:** Enhanced coordinator system prompt (conversational mode instructions), message history passed to `streamText()`.

**Architecture:** Coordinator prompt extended with conversation history and current state snapshot. Coordinator decides: respond conversationally OR invoke specialist tool.

**Testing criteria:** User says "Add 3 more use cases" without re-pasting transcript. Coordinator understands context and calls generator.

### Phase 4: File Upload & Enhanced Features
**Rationale:** Once conversational flow works, add convenience features that improve daily use. File upload removes copy-paste friction, activity log sidebar increases transparency, inline refinement enables iterative improvement.

**Delivers:** Drag-and-drop transcript upload, activity log in sidebar (split-screen), smart input suggestions ("Analyze transcript", "Generate more"), inline refinement buttons on use case cards.

**Addresses:** File drop zone, activity log sidebar, inline refinement differentiators from FEATURES.md.

**Avoids:** Pitfall #10 (file upload without validation) by adding client and server-side checks (max 10MB, .txt only).

**Stack:** react-dropzone for file handling, new Supabase `conversation_files` table (optional), existing RefinementChat component.

**Architecture:** File content extracted, sent to coordinator as transcript. RefinementChat modal overlays chat, triggers specialist re-run, updated use case streams back as new message.

**Testing criteria:** Drag .txt file into chat, pipeline starts. Click "Refine" on use case card, specialist re-runs with feedback.

### Phase Ordering Rationale

**Phase 1 first** because chat foundation must work before adding features. Validates SSE-to-message mapping and conversation persistence without coordinator changes (lowest risk).

**Phase 2 before Phase 3** because rich rendering is easier to test than conversational logic. Metadata-driven rendering has no LLM variability; either components render or they don't.

**Phase 3 before Phase 4** because conversational coordinator enables file upload to work naturally ("I received your transcript, analyzing now..."). Without conversational mode, file upload would require form-like submit flow.

**Phase 4 last** because it builds on all previous phases: file upload triggers conversational coordinator which invokes specialists whose outputs render as rich cards.

**Dependency chain:**
```
Phase 1 (Chat UI) → Phase 2 (Rich rendering) → Phase 3 (Conversational) → Phase 4 (File upload + features)
         ↓                    ↓                         ↓                            ↓
    SSE mapping      Metadata discriminator    Multi-turn context        react-dropzone + existing tools
```

### Research Flags

**Phases needing deeper research during planning:**
- **Phase 3 (Conversational Coordinator):** Coordinator system prompt requires experimentation to balance conversational responses vs specialist dispatch. Prompt engineering is iterative; will need multiple test conversations to tune. Recommend `/gsd:research-phase` for prompt templates and conversational patterns.
- **Phase 4 (File Upload):** PDF/DOCX parsing if scope expands beyond .txt. Deferred to v2.1, but if user requests, needs parsing library research (pdf-parse, mammoth).

**Phases with standard patterns (skip research-phase):**
- **Phase 1 (Chat Foundation):** Vercel AI SDK patterns well-documented, SSE-to-message mapping straightforward, Supabase JSONB storage validated in existing codebase.
- **Phase 2 (Rich Rendering):** Metadata-driven discriminated unions are standard React pattern, existing components (UseCaseCard, InsightSummary) already built, no new research needed.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | MEDIUM | Vercel AI SDK patterns validated via training data, version numbers (ai@4.x, @ai-sdk/anthropic@1.x) unverified due to lack of web access. Core recommendation solid, must verify versions before npm install. |
| Features | HIGH | Chat UI feature expectations well-established (Claude Code, ChatGPT patterns), table-stakes features validated across multiple tools, MVP definition aligns with v1.0 component reuse. |
| Architecture | HIGH | Hybrid coordinator pattern preserves existing orchestrator-workers architecture, metadata-driven rendering is standard React pattern, conversation persistence extends validated Supabase schema. |
| Pitfalls | HIGH | Critical pitfalls (unbounded context, race conditions, losing structured output) validated from production chat systems and existing codebase experience. Mitigation strategies battle-tested. |

**Overall confidence:** MEDIUM-HIGH (HIGH on patterns and architecture, MEDIUM on package versions)

### Gaps to Address

**Version verification gap:** Vercel AI SDK version numbers (ai@4.x, @ai-sdk/anthropic@1.x) from January 2025 training data need verification. Before running `npm install`, must check:
```bash
npm info ai version
npm info @ai-sdk/anthropic version
npm info @ai-sdk/anthropic peerDependencies
```
If version numbers differ significantly (e.g., ai@5.x or @3.x), pause to research breaking changes.

**Context window management validation:** Conversation summarization threshold (20 messages) is estimate based on typical consulting conversation length. May need adjustment based on actual token usage patterns. Recommendation: Monitor token usage in Phase 3, adjust threshold if needed.

**Mobile UX testing gap:** Research focused on desktop patterns. Consultants use iPads in client meetings (per project context), so mobile UX critical. Recommendation: Test on mobile viewport from Phase 1 onward. Touch-friendly buttons (44px minimum), native scrolling feel, file upload works on mobile.

**Real-time collaboration deferral:** Research flagged real-time collaboration as anti-feature (HIGH complexity, unclear need). However, if multiple consultants need to work on same conversation, architecture would need significant changes (WebSocket infrastructure, operational transform for conflict resolution, presence indicators). Recommendation: Validate single-user assumption with stakeholders before starting Phase 1.

## Sources

### Primary (HIGH confidence)
- Existing codebase architecture (coordinator.ts, specialists.ts, /api/pipeline route) — Validated orchestrator-workers pattern, SSE streaming infrastructure, checkpoint system, activity logging
- Vercel AI SDK patterns from training data (January 2025) — `useChat` hook patterns, `streamText` API, tool execution, SSE streaming
- Claude Code production experience (direct observation) — Chat UI patterns, message types, agent identity visibility, thinking indicators
- Anthropic "Building Effective Agents" documentation — Orchestrator-workers pattern, tool orchestration, forced tool_choice for specialists

### Secondary (MEDIUM confidence)
- ChatGPT interface patterns (2022-2024) — Conversation persistence, message grouping, inline actions, error recovery
- Cursor chat patterns (2024) — Agent transparency, checkpoint visibility, progressive disclosure
- Supabase JSONB storage patterns — Message persistence as JSONB arrays, existing pipelines table schema
- react-dropzone documentation (training data) — File upload patterns, drag-and-drop UX, validation strategies

### Tertiary (LOW confidence, needs validation)
- Specific version numbers (ai@4.x, @ai-sdk/anthropic@1.x) — From training data, unverified due to lack of web access
- Conversation summarization threshold (20 messages) — Estimate based on typical conversation length, not domain-specific data
- Context window costs ($3/M input tokens) — Claude Sonnet 4.5 pricing from training data, may have changed
- File upload size limits (10MB) — Common web app default, not validated for transcript use case specifically

---
*Research completed: 2026-02-11*
*Ready for roadmap: yes*
