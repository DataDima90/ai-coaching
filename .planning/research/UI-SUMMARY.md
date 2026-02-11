# Chat UI Research Summary

**Project:** AI Use Case Generator v2.0 — Agent-First Chat UI
**Domain:** Agent-First Chat Interfaces for Multi-Agent Consulting Systems
**Researched:** 2026-02-11
**Overall confidence:** MEDIUM (Training data from January 2025, no WebSearch available)

## Executive Summary

Agent-first chat interfaces have clear established patterns from tools like Claude Code, ChatGPT, and Cursor. Users expect conversation-based interaction, real-time streaming, agent identity visibility, rich message types beyond text, and conversation persistence. The v2.0 milestone transitions the AI Use Case Generator from a form-submit pipeline to a conversational chat where the coordinator agent is the primary interaction partner.

**Critical finding:** Chat UI is not a cosmetic redesign. It requires fundamental changes to coordinator behavior (conversational not task-based), message-centric state management, and multi-turn context handling. However, 70% of v1.0 infrastructure can be reused: SSE streaming, activity log patterns, result cards, checkpoint system, and specialist logic remain unchanged.

**Key insight:** The transition is less about building new features and more about reorganizing existing features around a conversational paradigm. The coordinator already has the tools (extract_insights, generate_use_cases, notify_user, request_rerun) — it just needs a conversational prompt and message history context.

**Complexity assessment:** Lower than expected. Most "chat features" already exist in different forms: SSE = streaming, ActivityLog = agent transparency, UseCaseCard = rich messages, CompletedStages = checkpoint visibility. The core work is conversation persistence and coordinator prompt rewrite.

## Key Findings by Area

### Stack (Reuse Existing)
- **Next.js 16 + React 19:** Already in place, sufficient for chat UI
- **Anthropic SDK:** No changes needed, coordinator tools remain same
- **SSE infrastructure:** Already streaming events, maps directly to chat messages
- **Supabase:** Already in use, add `conversations` and `messages` tables

**New dependencies:**
- None required. Possible enhancement: Vercel AI SDK's `useChat` hook (deferred to v2.0.x for evaluation)

### Architecture (Minimal Changes)
- **Coordinator → Conversational Coordinator:** Prompt rewrite, add message history context
- **Pipeline state → Conversation state:** `CoordinatorState` becomes `ConversationState` with `messageHistory`
- **SSE events → Chat messages:** Direct mapping, no new event types needed
- **Form input → Chat input:** UI change only, backend unchanged

**Pattern shift:**
```
v1.0: User submits form → Coordinator runs pipeline → Results displayed
v2.0: User sends message → Coordinator responds → Multi-turn refinement
```

### Features (70% Already Built)

**Table stakes (13 features):**
- 8 are simple UI updates (input box, message list, send button, etc.)
- 5 reuse existing components (streaming, agent badges, cards, checkpoints, error recovery)

**Differentiators (14 features):**
- 8 already exist (rich cards, inline refinement, activity log, coordinator transparency, proactive notifications, checkpoints, agent avatars, collapsible thinking)
- 6 need new work (multi-turn context, structured outputs, smart suggestions, file upload, message grouping, timestamps)

**MVP (v2.0) feature count:** 13 table stakes + 13 differentiators = 26 features total
- **Reuse existing:** 16 features (62%)
- **New UI components:** 6 features (23%)
- **New infrastructure:** 4 features (15%) — conversation persistence, multi-turn context, file upload, message grouping

### Pitfalls (Identified 9 Anti-Features)

**Critical to avoid:**
1. **Infinite scroll history** → Use conversation list with load-on-demand
2. **Real-time collaborative editing** → Single-user per conversation (defer multi-user to v2.1+)
3. **Message editing** → Delete + resend, simpler
4. **Custom agent personalities** → Single well-designed coordinator, tune via prompt
5. **Voice input** → File upload instead (accept Otter.ai transcripts)

**Rationale:** These seem valuable but add disproportionate complexity for v2.0. All can be deferred to v2.1+ if user research validates need.

## Implications for Roadmap

Based on research, suggested v2.0 phase structure:

### Subphase 2.0.1: Chat UI Foundation (Week 1)
**Goal:** Replace form with chat, keep pipeline behavior identical.

**Work items:**
- Replace `PipelineForm` with `ChatView` component
- Build `ChatInput` (textarea + send button)
- Build `MessageList` component
- Map SSE events to `Message` objects
- Render messages in list (text, system, tool calls, tool results)

**Addresses:** Table stakes (text input, message display, send button, auto-scroll, basic formatting)
**Avoids:** Scope creep — no new backend logic, pure UI refactor
**Validation:** Same transcript → same results, different UI
**Risk:** LOW — UI-only change, no agent logic touched

### Subphase 2.0.2: Conversation Persistence (Week 1-2)
**Goal:** Save/load conversations from Supabase.

**Work items:**
- Create `conversations` table (`id`, `created_at`, `updated_at`, `title`)
- Create `messages` table (`id`, `conversation_id`, `timestamp`, `agent`, `type`, `content`, `status`)
- Create `coordinator_state` table (`conversation_id`, `transcript`, `extraction`, `use_cases`)
- Build `ConversationList` sidebar component
- Implement save/load logic
- Add "New Conversation" button

**Addresses:** Table stakes (conversation persistence), MVP required
**Avoids:** Complex features (search, folders, sharing) — defer to v2.0.x
**Validation:** Create conversation, reload page, conversation loads
**Risk:** LOW — Standard CRUD operations, Supabase already integrated

### Subphase 2.0.3: Rich Message Types (Week 2)
**Goal:** Embed existing result components into messages.

**Work items:**
- Create `RichMessageRenderer` component
- Render `UseCaseCard` for use case messages
- Render `InsightDisplay` for extraction messages
- Render `ActivityLogEntry` patterns for thinking/tool messages
- Add agent avatars (color-coded circles with initials)
- Add typing indicators during streaming

**Addresses:** Differentiators (rich cards, structured outputs, agent avatars, typing indicators)
**Avoids:** New result components — reuse all existing cards
**Validation:** Use cases appear as cards in chat, not text
**Risk:** LOW — Component reuse, styling integration only

### Subphase 2.0.4: Multi-Turn Context (Week 2-3)
**Goal:** Coordinator remembers conversation history.

**Work items:**
- Extend `CoordinatorState` to include `messageHistory: Message[]`
- Rewrite coordinator system prompt for conversational flow
- Pass full message history to coordinator on each turn
- Update coordinator to respond contextually ("As you mentioned earlier...")
- Test multi-turn scenarios ("Add 3 more use cases", "Focus on automation")

**Addresses:** Differentiators (multi-turn context), critical for conversational feel
**Avoids:** Complex memory systems — full history in context (Claude Opus 4.6 has 1M token window)
**Validation:** User can refine without re-explaining context
**Risk:** MEDIUM — Coordinator prompt rewrite, behavior may need tuning

### Subphase 2.0.5: File Upload & Polish (Week 3)
**Goal:** Drag transcript into chat, final UX enhancements.

**Work items:**
- Add drag-and-drop file zone to chat
- Parse `.txt` files, send content to coordinator
- Add smart input suggestions ("Analyze transcript", "Generate more use cases")
- Add checkpoint visibility in chat header (reuse `PipelineProgress`)
- Add error recovery UI (retry button on error messages)
- Add message timestamps ("2m ago" format)
- Add message grouping (consecutive messages from same agent)

**Addresses:** Differentiators (file upload, smart suggestions, checkpoint visibility), table stakes (error recovery)
**Avoids:** PDF/DOCX support — defer to v2.1+
**Validation:** Drop transcript file → pipeline starts automatically
**Risk:** LOW — File API is standard, suggestions are UI-only

### Subphase 2.0.6 (Optional): Activity Log Sidebar (Week 3-4)
**Goal:** Add transparency via coordinator reasoning sidebar.

**Work items:**
- Split screen layout: chat (main) + activity log (sidebar)
- Reuse existing `ActivityLog` component
- Populate with coordinator thinking/decisions
- Collapsible sidebar (mobile hide by default)

**Addresses:** Differentiators (activity log, coordinator transparency, collapsible thinking)
**Avoids:** Complex layouts — simple split screen
**Validation:** See coordinator reasoning while chatting
**Risk:** LOW — Reusing existing component, layout challenge only

**Note:** This subphase is optional for v2.0 launch. Activity log data already in messages, sidebar is UX enhancement.

## Phase Ordering Rationale

**Why this order:**
1. **Foundation first (2.0.1):** Chat UI without persistence validates component design
2. **Persistence second (2.0.2):** Required before multi-turn (can't have context without saving history)
3. **Rich messages third (2.0.3):** Visual upgrade, parallel with persistence work
4. **Multi-turn fourth (2.0.4):** Depends on persistence (needs saved history)
5. **Upload & polish fifth (2.0.5):** Enhancement features, can be done in parallel with 2.0.4
6. **Sidebar last (2.0.6):** Optional, enhances but not required

**Parallelization opportunities:**
- 2.0.2 (persistence) + 2.0.3 (rich messages) can be parallel
- 2.0.5 (upload) + 2.0.6 (sidebar) can be parallel

## Research Flags for Subphases

| Subphase | Research Needed | Confidence | Notes |
|----------|----------------|------------|-------|
| 2.0.1 (Chat UI) | None | HIGH | Standard React patterns, existing SSE reuse |
| 2.0.2 (Persistence) | None | HIGH | Standard CRUD, Supabase docs sufficient |
| 2.0.3 (Rich Messages) | None | HIGH | Component reuse, styling challenge only |
| 2.0.4 (Multi-Turn) | **Prompt engineering** | MEDIUM | Coordinator conversational prompt needs experimentation |
| 2.0.5 (Upload) | None | HIGH | File API standard, parser for .txt is trivial |
| 2.0.6 (Sidebar) | None | HIGH | Layout challenge, no new logic |

**Deep dive needed:** Subphase 2.0.4 (Multi-Turn Context) — Conversational coordinator prompt design. This is the only subphase requiring experimentation. May need 2-3 iterations to get coordinator behavior right.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| **Stack** | HIGH | Existing stack sufficient, no new dependencies required |
| **Features** | MEDIUM | Core patterns known (training data), but 2026 refinements unknown (no WebSearch) |
| **Architecture** | HIGH | Orchestrator-workers pattern unchanged, minimal coordinator extension |
| **Pitfalls** | MEDIUM | Anti-features identified from training knowledge, but 2026 lessons unknown |

**Overall confidence: MEDIUM** — Core patterns are well-established (chat has been standard since 2020s), but without WebSearch, cannot verify 2025-2026 refinements (e.g., Vercel AI SDK v4 patterns, latest Claude Code features, ChatGPT 2025 updates).

**Risk mitigation:**
1. **Start with MVP features** (2.0.1-2.0.3) — lowest risk, pure UI
2. **Validate multi-turn early** (2.0.4) — highest uncertainty, test with users
3. **Defer unverified features** (conversation branching, advanced search) — wait for validation

## Gaps to Address

### Unverified Due to WebSearch Unavailability

**2026 industry patterns:**
- Latest chat UI best practices (2025-2026 evolution)
- Vercel AI SDK v4+ patterns (`useChat`, `streamText` updates)
- Claude Code latest features (post-January 2025)
- ChatGPT interface updates (2025-2026)
- Cursor latest chat patterns (2025-2026)

**Recommendation:** Before building, validate with:
1. **Vercel AI SDK docs:** Check if `useChat` simplifies implementation
2. **Claude Code observation:** Use tool yourself, note recent UI patterns
3. **Competitor analysis:** Test ChatGPT, Cursor, note chat interactions
4. **User research:** Show mockups to consultants at 2b AHEAD, validate expectations

### Implementation Details Requiring Experimentation

**Multi-turn coordinator prompt (Subphase 2.0.4):**
- How much history to include? (Last 10 messages? Full conversation?)
- How to structure history? (Raw text? Summarized?)
- How to handle long conversations? (Sliding window? Semantic compression?)
- How to tune coordinator personality? (Formal? Casual? Collaborative?)

**Recommendation:** Build 2-3 prompt variants, test with real transcripts, iterate based on quality.

### Phase-Specific Research Needs

**Before starting each subphase:**

- **2.0.1 (Chat UI):** Review React chat component libraries (react-chat-elements, stream-chat-react) — may accelerate UI work
- **2.0.2 (Persistence):** Review Supabase real-time subscriptions — may enable live updates (defer to v2.1 if complex)
- **2.0.3 (Rich Messages):** Review shadcn/ui card variants — ensure consistent styling
- **2.0.4 (Multi-Turn):** Research conversational AI prompt patterns — check Anthropic's prompt library
- **2.0.5 (Upload):** Review file parsing libraries (file-type, mime-types) — ensure security
- **2.0.6 (Sidebar):** Review responsive layout patterns — mobile UX for split screen

## Success Criteria for v2.0

**Chat UI is complete when:**

- [ ] User can send messages, see conversation history (replaces form)
- [ ] Messages stream in real-time (reuse SSE)
- [ ] Conversations persist across sessions (Supabase storage)
- [ ] Use cases appear as rich cards in messages (component reuse)
- [ ] Coordinator responds conversationally, not robotically (prompt tuning)
- [ ] User can refine results via multi-turn chat ("Add 3 more", "Focus on X")
- [ ] File upload works (drag `.txt` into chat)
- [ ] Checkpoints visible, resume on error (reuse existing logic)
- [ ] Agent identity clear (badges, avatars, transparency)
- [ ] Activity log available (sidebar or inline)

**Quality bar:**
- **Conversational feel:** Coordinator sounds like coworker, not script
- **Response latency:** < 2s for coordinator text, < 30s for specialist execution (same as v1.0)
- **Error recovery:** User can retry without losing context
- **Mobile usable:** Chat works on tablet/phone (responsive, not optimized)

## Next Steps for Orchestrator

**Immediate actions:**
1. **Create v2.0 roadmap** from subphases above (2.0.1 → 2.0.6)
2. **Validate with stakeholder** (Dimitri) — confirm priorities, sequence
3. **Create subphase plans** — detailed work breakdown for each
4. **Identify blockers** — flag 2.0.4 prompt design as experimentation phase

**Research to conduct before build:**
1. **Review Vercel AI SDK docs** — determine if `useChat` simplifies work
2. **Test Claude Code** — observe latest chat patterns firsthand
3. **User research** — show mockups to 2b AHEAD consultants, validate UX

**Open questions for user:**
- Priority: Activity log sidebar (2.0.6) required for launch, or defer to v2.0.x?
- Scope: Support PDF/DOCX transcripts in v2.0, or only `.txt` files?
- UX: Mobile optimization in v2.0, or desktop-first with responsive (not optimized)?

---
*Research summary for: AI Use Case Generator v2.0 — Agent-First Chat UI*
*Compiled: 2026-02-11*
*Overall confidence: MEDIUM (Training data from January 2025, no WebSearch for verification)*
