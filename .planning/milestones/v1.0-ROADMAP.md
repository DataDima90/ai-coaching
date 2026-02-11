# Roadmap: AI Use Case Generator

## Overview

Transform interview transcripts into prioritized AI use cases through a self-orchestrating multi-agent system. Start with foundational infrastructure and single-agent validation, build complete agent pipeline with validation gates to prevent error cascades, add self-orchestrating coordination, then deliver user-facing dashboard with production readiness. Four phases compress the value chain into rapid iteration while preserving critical architectural dependencies.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3, 4): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation & Single-Agent Validation** - Infrastructure, data models, and first working agent
- [x] **Phase 2: Complete Agent Pipeline** - All specialist agents with sequential processing and validation gates
- [x] **Phase 3: Self-Orchestration & Coordination** - Coordinator agent with dynamic task management and context handling
- [ ] **Phase 4: Dashboard & Production Readiness** - User interface, export capabilities, and production hardening

## Phase Details

### Phase 1: Foundation & Single-Agent Validation
**Goal**: Infrastructure is established and single agent extracts insights end-to-end
**Depends on**: Nothing (first phase)
**Requirements**: INF-01, INP-01, INP-02, INS-01, INS-02, INS-03, INS-04
**Success Criteria** (what must be TRUE):
  1. User can paste interview transcript and receive validation feedback
  2. System extracts pain points, processes, and opportunities from transcript
  3. Extracted insights are displayed in structured format
  4. Progress indicator shows extraction status in real-time
  5. System handles invalid input with clear error messages
**Plans:** 2 plans

Plans:
- [x] 01-01-PLAN.md — Project scaffolding, types, schemas, and Claude client
- [x] 01-02-PLAN.md — Extraction server action, UI components, and end-to-end wiring

### Phase 2: Complete Agent Pipeline
**Goal**: Full pipeline transforms transcripts into ranked Top 5 use cases automatically
**Depends on**: Phase 1
**Requirements**: UCG-01, UCG-02, UCE-01, UCE-02, UCE-03, UCE-04, RNK-01, RNK-02, RNK-03
**Success Criteria** (what must be TRUE):
  1. User receives AI/GenAI use cases generated from extracted insights
  2. Each use case includes title, description, and clear connection to specific insights
  3. System evaluates each use case for feasibility, business impact, technical complexity, and risks
  4. System automatically ranks all use cases and identifies Top 5
  5. Ranking logic is transparent with visible criteria and scoring
**Plans:** 2 plans

Plans:
- [x] 02-01-PLAN.md — Pipeline backend: schemas, prompts, stage functions, resumable orchestrator
- [x] 02-02-PLAN.md — Pipeline UI: tabbed results, progress indicator, retry support

### Phase 3: Self-Orchestration & Coordination
**Goal**: Agents orchestrate themselves dynamically with visible reasoning and decision-making
**Depends on**: Phase 2
**Requirements**: AGT-01, AGT-02, AGT-03
**Success Criteria** (what must be TRUE):
  1. System completes processing without rigid workflow scripts (agents decide coordination)
  2. User can see which agent made which decision at each processing step
  3. Agent reasoning is visible and understandable for each major action
  4. System resumes processing from last checkpoint after interruption
**Plans:** 1 plan

Plans:
- [x] 03-PLAN.md — Types, coordinator agent, specialist wrappers, SSE route, activity log UI, pipeline form update

### Phase 4: Dashboard & Production Readiness
**Goal**: Complete web application with visual dashboard, export capabilities, and production-grade reliability
**Depends on**: Phase 3
**Requirements**: DSH-01, DSH-02, DSH-03, DSH-04, DSH-05, OUT-01, OUT-02
**Success Criteria** (what must be TRUE):
  1. User views all results in visual dashboard with clear navigation
  2. Dashboard shows extracted insights, generated use cases with evaluations, and Top 5 highlighted
  3. User sees real-time agent activity and reasoning during processing
  4. User can copy results as text or export as PDF/DOCX
  5. System requires authentication and encrypts sensitive consulting data
**Plans**: TBD

Plans:
- TBD (created during plan-phase)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Single-Agent Validation | 2/2 | Complete | 2026-02-10 |
| 2. Complete Agent Pipeline | 2/2 | Complete | 2026-02-11 |
| 3. Self-Orchestration & Coordination | 1/1 | Complete | 2026-02-11 |
| 4. Dashboard & Production Readiness | 0/TBD | Not started | - |

---
*Roadmap created: 2026-02-09*
*Depth: quick (4 phases)*
*Coverage: 27/27 v1 requirements mapped*
