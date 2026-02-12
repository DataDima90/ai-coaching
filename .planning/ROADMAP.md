# Roadmap: AI Use Case Generator

## Milestones

- ✅ **v1.0 MVP** - Phases 1-3 (shipped 2026-02-11) | [Archive](milestones/v1.0-ROADMAP.md)
- 🚧 **v2.0 AI Consultant Workspace** - Phases 4-7 (in progress)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-3) - SHIPPED 2026-02-11</summary>

### Phase 1: Foundation & Single-Agent Validation
**Goal**: Validate Next.js foundation and single specialist execution
**Plans**: 2 plans

Plans:
- [x] 01-01: Next.js 16 foundation with TypeScript, Tailwind CSS 4, shadcn/ui
- [x] 01-02: Insight extraction specialist with forced tool use

### Phase 2: Complete Agent Pipeline
**Goal**: All four specialists operational with structured outputs
**Plans**: 2 plans

Plans:
- [x] 02-01: Use case generation and evaluation specialists
- [x] 02-02: Ranking specialist and pipeline result assembly

### Phase 3: Self-Orchestration & Coordination
**Goal**: Autonomous coordinator orchestrates all specialists via SSE streaming
**Plans**: 1 plan

Plans:
- [x] 03-01: Coordinator agent with extended thinking and checkpoint-based retry

</details>

### 🚧 v2.0 AI Consultant Workspace (In Progress)

**Milestone Goal:** Transform form-based pipeline into conversational AI workspace with client management, chat+panel UI, and agent-native interactions.

#### Phase 4: Foundation
**Goal**: Dashboard with client management, dark theme, and routing infrastructure
**Depends on**: Phase 3 (v1.0 pipeline complete)
**Requirements**: CLIENT-01, CLIENT-02, CLIENT-03, CLIENT-06, DASH-01, DASH-03, DASH-04, PERS-01, DESIGN-01, DESIGN-03
**Success Criteria** (what must be TRUE):
  1. User opens app and sees dashboard with client cards (not old form)
  2. User can create a new client with name and industry
  3. Client card shows milestone progress bar (all future-state for new client)
  4. Clicking card navigates to /clients/[id] route (empty placeholder for now)
  5. Dark theme applied across all views
**Plans**: 2 plans

Plans:
- [x] 04-01-PLAN.md — Dark theme, client data model, Supabase migration, API routes
- [x] 04-02-PLAN.md — Dashboard UI, client cards, milestone progress, create dialog, routing

#### Phase 5: Chat
**Goal**: Pure chat interface with Vercel AI SDK integration and conversational coordinator
**Depends on**: Phase 4 (dashboard and routing infrastructure)
**Requirements**: CHAT-01, CHAT-02, CHAT-03, CHAT-04, CHAT-05, CHAT-06, CHAT-07, CHAT-08, CHAT-09, CORD-01, CORD-03, CORD-05, PERS-02, DESIGN-02
**Success Criteria** (what must be TRUE):
  1. User can chat with coordinator from dashboard (pure chat, centered)
  2. Agent responses stream in real-time
  3. Agent can answer questions conversationally without invoking specialists
  4. Agent can dispatch extract_insights specialist when given a transcript
  5. Messages persist across page reloads
  6. Agent identity badges visible (coordinator purple, extractor blue, etc.)
**Plans**: 3 plans

Plans:
- [ ] 05-01-PLAN.md — Chat data model, Vercel AI SDK, conversational coordinator API route
- [ ] 05-02-PLAN.md — Chat UI components (message list, input, badges, markdown, auto-scroll)
- [ ] 05-03-PLAN.md — Page integration and end-to-end verification

#### Phase 6: Panel + Rich Rendering
**Goal**: Chat+panel layout with structured results display
**Depends on**: Phase 5 (chat interface operational)
**Requirements**: PANEL-01, PANEL-02, PANEL-03, PANEL-04, PANEL-05, PANEL-06, PANEL-07, CORD-02, CORD-04
**Success Criteria** (what must be TRUE):
  1. Opening a client shows chat+panel layout (not pure chat)
  2. Panel shows Use Cases tab and Insights tab
  3. Use cases render as interactive cards (reuse existing UseCaseCard)
  4. Insights render as structured summary (reuse existing InsightDisplay)
  5. Panel scrolls independently from chat
  6. Agent references earlier results in conversation
  7. Agent suggests next steps after analysis completes
**Plans**: 3 plans

Plans:
- [ ] 06-01-PLAN.md — Chat+panel layout, results panel with tabs, dark-theme adapted components
- [ ] 06-02-PLAN.md — Pipeline results persistence, full specialist tools in coordinator, CORD-02/CORD-04
- [ ] 06-03-PLAN.md — Wire results into panel, pipeline progress indicator, end-to-end verification

#### Phase 7: Agent-Driven Dashboard + File Upload + Polish
**Goal**: Agent-native interactions with file upload, agent status, and full persistence
**Depends on**: Phase 6 (chat+panel working)
**Requirements**: CLIENT-04, CLIENT-05, CLIENT-07, DASH-02, DASH-05, CORD-06, FILE-01, FILE-02, FILE-03, FILE-04, PERS-03, PERS-04, DESIGN-04
**Success Criteria** (what must be TRUE):
  1. Each client card shows agent-generated status message
  2. Cards sorted by priority (needs attention first, then active, then waiting)
  3. Agent status bar shows "X agents working · Y waiting"
  4. User can drag .txt file into chat, agent processes it
  5. Inline action buttons on cards trigger navigation to chat+panel
  6. Results and activity log persist linked to client in Supabase
  7. Tablet layout works (panel as drawer)
**Plans**: TBD

Plans:
- [ ] TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation & Single-Agent Validation | v1.0 | 2/2 | Complete | 2026-02-10 |
| 2. Complete Agent Pipeline | v1.0 | 2/2 | Complete | 2026-02-11 |
| 3. Self-Orchestration & Coordination | v1.0 | 1/1 | Complete | 2026-02-11 |
| 4. Foundation | v2.0 | 2/2 | Complete | 2026-02-11 |
| 5. Chat | v2.0 | 0/3 | Planning complete | - |
| 6. Panel + Rich Rendering | v2.0 | 0/3 | Planning complete | - |
| 7. Agent-Driven Dashboard + File Upload + Polish | v2.0 | 0/TBD | Not started | - |

---
*Roadmap created: 2026-02-09*
*v1.0 archived: 2026-02-11*
*v2.0 roadmap added: 2026-02-11*
*Phase 4 planned: 2026-02-11*
*Phase 5 planned: 2026-02-11*
*Phase 4 executed: 2026-02-11*
*Phase 6 planned: 2026-02-12*
