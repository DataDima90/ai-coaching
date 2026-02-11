# Requirements: AI Use Case Generator

**Defined:** 2026-02-11
**Core Value:** Aus Interviews werden in Minuten AI Use Cases, die sonst 2 Stunden Handarbeit kosten — bei gleicher oder besserer Qualitaet.

## v2.0 Requirements

Requirements for v2.0 AI Consultant Workspace. Each maps to roadmap phases 4-7.

### CLIENT — Client Management

- [ ] **CLIENT-01**: User can create a new client with name and industry
- [ ] **CLIENT-02**: User can see all clients on the dashboard as cards
- [ ] **CLIENT-03**: User can see milestone progress bar on each client card (Onboarding → WS1 → WS2 → WS3 → Umsetzung)
- [ ] **CLIENT-04**: User can see agent status message on each client card (what agent did, what it needs)
- [ ] **CLIENT-05**: User can click inline actions on client cards (e.g., "Start analysis", "Review results")
- [ ] **CLIENT-06**: User can click a client card to open Chat+Panel for that client
- [ ] **CLIENT-07**: Client cards are sorted by agent priority (needs attention first, then active, then waiting)

### DASH — Dashboard / AI-OS Home

- [ ] **DASH-01**: User sees dashboard as home screen when opening the app
- [ ] **DASH-02**: User sees agent status bar ("X agents working · Y waiting for you")
- [ ] **DASH-03**: Active client cards have solid borders, inactive cards are dimmed
- [ ] **DASH-04**: User can create a new client from dashboard
- [ ] **DASH-05**: Chat input is always visible at bottom of dashboard

### CHAT — Chat Interface

- [ ] **CHAT-01**: User can type and send messages via chat input
- [ ] **CHAT-02**: User can see message history as scrollable conversation
- [ ] **CHAT-03**: User can send messages with Enter key (Shift+Enter for newline)
- [ ] **CHAT-04**: Chat auto-scrolls to latest message
- [ ] **CHAT-05**: User can see pure chat mode (centered, full width, no panel) when no client context
- [ ] **CHAT-06**: User can see agent responses streaming in real-time
- [ ] **CHAT-07**: User can see typing indicator when agent is processing
- [ ] **CHAT-08**: User can see which agent is responding via identity badge
- [ ] **CHAT-09**: User can see markdown-formatted text in messages

### PANEL — Results Panel

- [ ] **PANEL-01**: Panel slides in from right when client context is activated
- [ ] **PANEL-02**: Panel has tabs for different artifact types (v2.0: Use Cases, Insights)
- [ ] **PANEL-03**: User can see use cases as interactive cards in panel
- [ ] **PANEL-04**: User can see extracted insights as structured summary in panel
- [ ] **PANEL-05**: Panel scrolls independently from chat
- [ ] **PANEL-06**: Header shows back-to-dashboard button and client name with industry
- [ ] **PANEL-07**: User can see pipeline checkpoint progress in panel header

### CORD — Conversational Coordinator

- [ ] **CORD-01**: Coordinator responds conversationally to questions without invoking specialists
- [ ] **CORD-02**: Coordinator remembers previous messages and references earlier results
- [ ] **CORD-03**: Coordinator asks clarifying questions when user intent is unclear
- [ ] **CORD-04**: Coordinator proactively suggests next steps after completing analysis
- [ ] **CORD-05**: Coordinator dispatches specialists OR responds conversationally based on intent
- [ ] **CORD-06**: Coordinator generates status messages for client dashboard cards

### FILE — Transcript Input

- [ ] **FILE-01**: User can paste transcript text directly into chat
- [ ] **FILE-02**: User can drag-and-drop .txt transcript files into chat
- [ ] **FILE-03**: User can see file attachment preview in chat after upload
- [ ] **FILE-04**: System validates file type and size before processing

### PERS — Persistence

- [ ] **PERS-01**: Client data persists in Supabase across sessions
- [ ] **PERS-02**: Chat conversations persist per client in Supabase
- [ ] **PERS-03**: Pipeline results (insights, use cases) persist linked to client
- [ ] **PERS-04**: Agent activity log persists linked to client

### DESIGN — Visual Design

- [ ] **DESIGN-01**: Dark theme workspace ("Dark Atelier" aesthetic)
- [ ] **DESIGN-02**: Color-coded agent identity (coordinator=purple, extractor=blue, generator=green)
- [ ] **DESIGN-03**: Milestone progress bar with status symbols (done, current, future)
- [ ] **DESIGN-04**: Responsive layout (desktop: side-by-side, tablet: panel as drawer)

## Future Requirements

Deferred to v2.1+. Tracked but not in current roadmap.

### WS2-WS3 — Advanced Consulting Stages

- **WS2-01**: Agent generates Loesungsideen (solution ideas) from use cases
- **WS3-01**: Agent creates implementation roadmap from prioritized use cases
- **UMST-01**: Agent tracks implementation progress per client

### KNOWLEDGE — Extended Knowledge Pool

- **KNOW-01**: Agent can perform web research about client's industry
- **KNOW-02**: User can upload PDF/DOCX documents for analysis
- **KNOW-03**: Agent maintains company profile from multiple sources

### EXPORT — Sharing & Export

- **EXP-01**: User can export use cases as PDF report
- **EXP-02**: User can share results with client stakeholders via link

### INFRA — Infrastructure

- **INFRA-01**: Background processing (agents work while app closed)
- **INFRA-02**: Notification feed as separate view
- **INFRA-03**: Authentication and row-level security

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| WS2/WS3/Umsetzung milestones | Future consulting process stages — v2.1+ |
| Web research / company profiling | Future knowledge pool sources — v2.1+ |
| Document upload (PDF, DOCX) | Future, .txt sufficient for v2.0 |
| Sharing/Export to clients | v2.x feature |
| Background processing | Requires job queue infrastructure |
| Notification feed (separate view) | v2.x, inline card messages sufficient |
| Authentication/RLS | Single-user for v2.0 |
| Conversation branching | HIGH complexity, unclear UX value |
| Voice input | Scope creep, not core consulting workflow |
| Custom consulting process per client | Standard process for v2.0, extensible later |
| @Mentions for direct agent access | v2.1+, coordinator handles routing |
| Multi-client context in one chat | v2.1+, one client per conversation |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CLIENT-01 | Phase 4 | Pending |
| CLIENT-02 | Phase 4 | Pending |
| CLIENT-03 | Phase 4 | Pending |
| CLIENT-04 | Phase 7 | Pending |
| CLIENT-05 | Phase 7 | Pending |
| CLIENT-06 | Phase 4 | Pending |
| CLIENT-07 | Phase 7 | Pending |
| DASH-01 | Phase 4 | Pending |
| DASH-02 | Phase 7 | Pending |
| DASH-03 | Phase 4 | Pending |
| DASH-04 | Phase 4 | Pending |
| DASH-05 | Phase 7 | Pending |
| CHAT-01 | Phase 5 | Pending |
| CHAT-02 | Phase 5 | Pending |
| CHAT-03 | Phase 5 | Pending |
| CHAT-04 | Phase 5 | Pending |
| CHAT-05 | Phase 5 | Pending |
| CHAT-06 | Phase 5 | Pending |
| CHAT-07 | Phase 5 | Pending |
| CHAT-08 | Phase 5 | Pending |
| CHAT-09 | Phase 5 | Pending |
| PANEL-01 | Phase 6 | Pending |
| PANEL-02 | Phase 6 | Pending |
| PANEL-03 | Phase 6 | Pending |
| PANEL-04 | Phase 6 | Pending |
| PANEL-05 | Phase 6 | Pending |
| PANEL-06 | Phase 6 | Pending |
| PANEL-07 | Phase 6 | Pending |
| CORD-01 | Phase 5 | Pending |
| CORD-02 | Phase 6 | Pending |
| CORD-03 | Phase 5 | Pending |
| CORD-04 | Phase 6 | Pending |
| CORD-05 | Phase 5 | Pending |
| CORD-06 | Phase 7 | Pending |
| FILE-01 | Phase 7 | Pending |
| FILE-02 | Phase 7 | Pending |
| FILE-03 | Phase 7 | Pending |
| FILE-04 | Phase 7 | Pending |
| PERS-01 | Phase 4 | Pending |
| PERS-02 | Phase 5 | Pending |
| PERS-03 | Phase 7 | Pending |
| PERS-04 | Phase 7 | Pending |
| DESIGN-01 | Phase 4 | Pending |
| DESIGN-02 | Phase 5 | Pending |
| DESIGN-03 | Phase 4 | Pending |
| DESIGN-04 | Phase 7 | Pending |

**Coverage:**
- v2.0 requirements: 35 total
- Mapped to phases: 35
- Unmapped: 0

---
*Requirements defined: 2026-02-11*
*Last updated: 2026-02-11 after initial definition*
