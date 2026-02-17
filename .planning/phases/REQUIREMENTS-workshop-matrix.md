# Requirements: Workshop-Matrix & Menschliche Use-Case-Auswahl

> **Status**: DRAFT — Pending approval
> **Scope**: Replaces automatic evaluation/ranking with human-driven workshop selection
> **Trigger**: The current auto-evaluation by PRISM and auto-ranking don't match the real consulting process where the CLIENT selects Top 5 in Workshop 1.

---

## 1. Problem Statement

### Current State (v1-v3)
The pipeline automatically evaluates and ranks use cases:
1. SCOUT extracts insights
2. SPARK generates use cases
3. **PRISM evaluates** (assigns scores automatically)
4. **PRISM ranks** (selects Top 5 automatically)
5. UI transitions to a "results" view

### Real Consulting Process
In Workshop 1 (WS1), the consultant **presents** use cases and the **client** selects the Top 5 based on:
- **Business Impact** (subjective + objective)
- **Implementation Complexity** (subjective + objective)
- **Participant perception** (politics, priorities, gut feeling)

The AI should NOT make the final decision. The AI should **prepare and advise**, the human **decides**.

---

## 2. Design Principle

> **AI-unterstützte menschliche Entscheidung** statt **AI-Entscheidung**

The system shifts from "AI evaluates and ranks" to "AI suggests, humans decide in a collaborative workshop setting."

---

## 3. Functional Requirements

### FR-1: PRISM Agent Role Change — Advisory Mode

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1.1 | PRISM provides **suggested** Business Impact and Implementation Complexity scores for each use case (not final scores) | Must |
| FR-1.2 | PRISM's suggestions are labeled as "AI-Einschätzung" / "AI Suggestion" | Must |
| FR-1.3 | The consultant can review and adjust PRISM's suggestions **before** the workshop | Must |
| FR-1.4 | PRISM does NOT produce a ranking or Top 5 selection | Must |
| FR-1.5 | PRISM's output includes a brief rationale for each suggestion (1-2 sentences) | Should |

### FR-2: Pipeline Stage Replacement

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-2.1 | `evaluate_use_cases` and `rank_use_cases` stages are **replaced** by PRISM advisory mode | Must |
| FR-2.2 | New pipeline flow: SCOUT (extract) → SPARK (generate) → PRISM (advise) → **Workshop (human)** | Must |
| FR-2.3 | The pipeline does NOT auto-transition to a "results" view after PRISM | Must |
| FR-2.4 | After PRISM advises, the system shows the Workshop Matrix view | Must |

### FR-3: 2×2 Workshop Matrix

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-3.1 | Interactive 2×2 matrix with axes: **Business Impact** (Y-axis) × **Implementation Complexity** (X-axis) | Must |
| FR-3.2 | Use cases displayed as **draggable cards** on the matrix | Must |
| FR-3.3 | Cards show: title + short description + category color | Must |
| FR-3.4 | Cards are **clickable** — opens full use case details (description, pain points, solution approach) | Must |
| FR-3.5 | **Berater decides start mode**: "Mit AI-Vorschlag" (PRISM pre-positions cards) OR "Leere Matrix" (all cards in a sidebar/tray) | Must |
| FR-3.6 | Cards are **color-coded by category** (department/area/theme from the use case) | Must |
| FR-3.7 | Matrix has a visible legend showing category → color mapping | Should |
| FR-3.8 | Matrix quadrants are subtly labeled (e.g., "Quick Wins", "Strategisch", "Niedrig priorisiert", "Aufwendig") | Should |

### FR-4: Explicit Top 5 Selection

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-4.1 | Top 5 selection is an **explicit human action** — not derived from position | Must |
| FR-4.2 | Each card has a "Als Top 5 markieren" toggle/button | Must |
| FR-4.3 | Maximum 5 selections (with clear feedback if limit reached) | Must |
| FR-4.4 | Selected cards are visually highlighted (e.g., golden border, star icon) | Must |
| FR-4.5 | A "Top 5 bestätigen" action finalizes the selection and persists it | Must |
| FR-4.6 | After confirmation, the Top 5 are saved to the client's project | Must |
| FR-4.7 | Position on matrix is informational — the client's subjective judgment is the deciding factor | Must |

### FR-5: Multi-User / Shared Whiteboard

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-5.1 | Real-time sync via **Supabase Realtime** — both consultant and client see the same matrix | Must |
| FR-5.2 | Both users can **drag cards** on the matrix simultaneously (shared whiteboard) | Must |
| FR-5.3 | Optimistic updates with conflict resolution (last-write-wins for card positions) | Must |
| FR-5.4 | Visual indicator showing other user's cursor/activity (e.g., "Kunde bewegt Karte X") | Should |
| FR-5.5 | Changes persist immediately — no "save" button needed for card positions | Must |

### FR-6: Workshop Access via Shareable Link

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-6.1 | Consultant generates a **shareable UUID link** for the workshop (e.g., `/workshop/{uuid}`) | Must |
| FR-6.2 | Anyone with the link can access the workshop matrix — no login required | Must |
| FR-6.3 | Client can **bookmark** the link and return anytime | Must |
| FR-6.4 | Consultant can **revoke** the link (disables access) | Should |
| FR-6.5 | Link contains enough entropy (UUID v4) to be practically unguessable | Must |
| FR-6.6 | Optional: Link expiry after configurable time (e.g., 30 days) | Could |

### FR-7: Workshop Lifecycle

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-7.1 | WS1 is **self-contained** — no automatic transition to WS2 (Lösungen) | Must |
| FR-7.2 | After Top 5 confirmation, results are **persisted** to the client project | Must |
| FR-7.3 | The consultant can **reopen** the workshop matrix after confirmation (for review) | Should |
| FR-7.4 | Workshop state (card positions, selections) is persisted even before final confirmation | Must |

---

## 4. Non-Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| NFR-1 | Matrix drag & drop must feel responsive (< 100ms visual feedback) | Must |
| NFR-2 | Real-time sync latency < 500ms for card position updates | Should |
| NFR-3 | Matrix must work on tablet screens (workshop on iPad) | Should |
| NFR-4 | Shareable links must use cryptographically secure UUIDs | Must |
| NFR-5 | Workshop data scoped to client project — no cross-client leakage | Must |

---

## 5. User Stories

### US-1: Berater bereitet Workshop vor
> Als Berater möchte ich nach der AI-Analyse die Use Cases auf einer 2×2 Matrix sehen (mit AI-Vorschlag), damit ich mich auf den Workshop vorbereiten kann und die Vorschläge vor dem Termin justieren kann.

**Acceptance Criteria:**
- [ ] After SPARK + PRISM complete, I see a matrix with pre-positioned cards
- [ ] I can drag cards to adjust positions
- [ ] I can toggle between "AI-Vorschlag" and "Leere Matrix"
- [ ] I can click a card to see full details

### US-2: Berater teilt Workshop mit Kunde
> Als Berater möchte ich einen Link generieren, den ich dem Kunden schicke, damit er im Workshop live auf die gleiche Matrix zugreifen kann.

**Acceptance Criteria:**
- [ ] I can generate a shareable link for the workshop
- [ ] The client can open the link without login
- [ ] The client sees the same matrix I see
- [ ] I can revoke the link after the workshop

### US-3: Kunde wählt Top 5 im Workshop
> Als Workshop-Teilnehmer (Kunde) möchte ich Use Cases auf der Matrix verschieben und meine Top 5 markieren, damit meine Einschätzung und die meines Teams direkt erfasst wird.

**Acceptance Criteria:**
- [ ] I can drag use case cards on the matrix
- [ ] I can mark up to 5 use cases as "Top 5"
- [ ] I see which use cases others have marked
- [ ] My changes are visible to the consultant in real-time

### US-4: Berater finalisiert Ergebnis
> Als Berater möchte ich nach dem Workshop die ausgewählten Top 5 bestätigen und im Projekt speichern, damit die Ergebnisse für WS2 verfügbar sind.

**Acceptance Criteria:**
- [ ] I can review the Top 5 selection after the workshop
- [ ] I can confirm and save the selection to the client project
- [ ] The saved Top 5 are visible in the client's project overview

---

## 6. Data Model Changes

### New: `workshop_sessions` table
```
id: uuid (PK)
client_id: uuid (FK → clients)
access_token: uuid (shareable link token)
status: enum ('preparing', 'active', 'completed', 'revoked')
start_mode: enum ('ai_suggested', 'empty')
created_at: timestamp
completed_at: timestamp?
```

### New: `workshop_card_positions` table
```
id: uuid (PK)
workshop_id: uuid (FK → workshop_sessions)
use_case_id: uuid (FK → use_cases or inline reference)
x_position: float (0-1, normalized)
y_position: float (0-1, normalized)
is_top5: boolean (default false)
moved_by: enum ('ai', 'berater', 'kunde')
updated_at: timestamp
```

### Modified: Use case data
- Add `category` field (for color coding) — derived from use case content by SPARK
- Add `ai_business_impact` and `ai_complexity` fields — PRISM's suggestions (0-100 scale)
- Add `ai_rationale` field — PRISM's brief explanation

---

## 7. Impact on Existing Architecture

### Agents
| Agent | Change |
|-------|--------|
| SCOUT | No change |
| SPARK | Add `category` to use case output |
| PRISM | Major: Advisory mode only. Suggests scores, does NOT rank. No Top 5 output. |
| ORION | Update: Pipeline ends after PRISM advice (no rank step). Transitions to workshop. |

### Pipeline Stages
| Stage | Change |
|-------|--------|
| `extract_insights` | No change |
| `generate_use_cases` | Add category field |
| `evaluate_use_cases` | **REPLACED** by PRISM advisory mode |
| `rank_use_cases` | **REMOVED** — replaced by human workshop selection |

### UI Components
| Component | Change |
|-----------|--------|
| Results Panel | Add "Workshop" tab with 2×2 matrix |
| Pipeline Progress | Remove "Ranking" step, add "Workshop bereit" indicator |
| New: WorkshopMatrix | Interactive 2×2 drag & drop component |
| New: WorkshopAccess | Link generation & management |

---

## 8. Deferred / Out of Scope

| Feature | Reason |
|---------|--------|
| Workshop fullscreen/presentation mode | Later feature — normal UI first |
| WS2 (Lösungen) integration | WS1 is self-contained for now |
| Auth system for client access | Shareable link is sufficient for now |
| Multiple voting rounds | Future enhancement |
| Weighted voting (different participants, different weights) | Future enhancement |
| Export workshop results (PDF/PPT) | Future enhancement |

---

## 9. Open Questions

1. **Category taxonomy**: Should SPARK define categories freely, or should there be a predefined list (e.g., HR, Vertrieb, Produktion, Kundenservice)?
2. **Matrix persistence during workshop**: Should we show a "version history" of card movements, or just the latest state?
3. **Concurrent editing conflicts**: If both users drag the same card simultaneously, who "wins"? (Proposed: last-write-wins with visual feedback)
4. **Client identity**: In the shared workshop, should the client enter a name/role when joining via link? (For "moved by" attribution)

---

## 10. Dependencies

- **Supabase Realtime** — required for multi-user sync (already available in project)
- **Drag & drop library** — e.g., `@dnd-kit/core` for React 19 compatibility
- **PRISM agent refactor** — must be completed before workshop UI
- **Use case category** — SPARK must generate categories before color coding works
