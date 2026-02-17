# DESIGN: AI-Native Interaction Model

> Status: DRAFT | Date: 2026-02-13
> Scope: Defines the fundamental interaction paradigm for the AI Consultant Workspace

---

## 1. Vision

**"Die UI ist das Artefakt. Natural Language ist der Pinsel."**

Every user action in the AI Consultant Workspace is AI-mediated. The agent (ORION) is not a side feature bolted onto a traditional CRUD app — it IS the primary interaction layer. Rich visual UI exists to DISPLAY artifacts, not to gate or modify them. Modifications, creations, and deletions all flow through natural language.

### Core Principle

> Every action the user can perform MUST be possible through the agent.
> The agent is the primary path. Direct manipulation is an acceleration shortcut for power users, not the default.

---

## 2. Current State Assessment

### What is AI-native today (agent CAN do it)

| Action | Agent Tool | Status |
|--------|-----------|--------|
| Analyze transcript | `extract_insights` | Working |
| Generate use cases | `generate_use_cases` | Working |
| Evaluate use cases | `evaluate_use_cases` | Working |
| Rank use cases | `rank_use_cases` | Working |
| Query data (pain points, use cases, etc.) | `query_*` tools | Working |
| Navigate to client/tab | `control_panel` | Working |
| Get dashboard overview | `get_dashboard_overview` | Working |
| List clients (fuzzy match) | `list_clients` | Working |

### What is NOT AI-native (agent CANNOT do it)

| Action | Current Path | Gap |
|--------|-------------|-----|
| Create client | Manual form (`CreateClientDialog`) | No agent tool |
| Update client (name, industry, milestone) | Not implemented at all | No tool, no UI |
| Delete/archive client | Not implemented at all | No tool, no UI |
| Add/manage contacts | Only on creation (form) | No agent tool |
| Manage sources (delete, rename) | Only partial UI in Quellen tab | No agent tool |
| Modify use case scores/ratings | Not implemented | No tool, no UI |
| Add berater notes/comments | Not implemented | No tool, no UI |
| Create/switch/archive chat sessions | Manual UI only (dropdown) | No agent tool |
| Export results | Not implemented | No tool, no UI |
| Set client milestone | Not implemented | No tool, no UI |

### Architectural Gap Summary

The agent has **12 tools** today. For full AI-native coverage, it needs approximately **12 additional tools** (detailed in Section 5).

---

## 3. Interaction Model: Two Layers

### Layer 1: Global Chat (left side)

The always-present conversational interface. Used for:

- **Open-ended questions**: "Welche Kunden brauchen Aufmerksamkeit?"
- **New tasks**: "Erstelle einen neuen Kunden fuer BMW, Automotive"
- **Cross-client queries**: "Vergleiche die Use Cases von Siemens und BMW"
- **Pipeline orchestration**: "Analysiere dieses Transkript" (paste/upload)
- **Navigation by intent**: "Geh zu den Erkenntnissen von Volkswagen"

**Architecture**: Already exists (`ChatView` + `/api/chat/unified` + Vercel AI SDK). Needs expanded tool set.

### Layer 2: Contextual Inline Input (on cards/sections)

A scoped chat input that appears when the user clicks on a specific element (card, section, data point). The input is pre-contextualized — the agent knows WHICH element the user is interacting with.

**Example flow**:
```
User clicks Use Case card "KI-gestuetzte Qualitaetspruefung" (Score: 7.5)
  -> Inline input appears below/on the card
  -> User types: "Score hoeher, Kunde hat bereits KI-Pilotprojekte"
  -> Agent receives: { context: { type: 'use_case', id: 'uc-123', currentScore: 7.5 }, message: "Score hoeher..." }
  -> Agent calls: update_use_case_score({ useCaseId: 'uc-123', newScore: 8.8, rationale: '...' })
  -> Card updates in-place with new score + agent's rationale annotation
```

**Key characteristics**:
- Same agent endpoint (`/api/chat/unified`) with added `elementContext` parameter
- Response can include both a text reply AND a data mutation
- The mutation updates the UI in-place (not as a chat message)
- History of contextual interactions is persisted as part of the chat session

**Architecture**: NEW component needed (`ContextualInput`). Sends messages to the same unified API but with `elementContext` in the body. The API route passes this context to the system prompt so the agent understands what it's operating on.

### How the two layers interact

```
+--------------------------------------------------+
|  App Shell                                        |
|  +------------------+ +-----------------------+  |
|  |  Global Chat     | |  Results Panel        |  |
|  |  (Layer 1)       | |                       |  |
|  |                  | |  +--- Card --------+  |  |
|  |  Open-ended      | |  | Use Case X      |  |  |
|  |  questions,      | |  | Score: 7.5      |  |  |
|  |  tasks,          | |  |                 |  |  |
|  |  pipeline        | |  | [Contextual     |  |  |
|  |                  | |  |  Input] (L2)    |  |  |
|  |                  | |  +-----------------+  |  |
|  +------------------+ +-----------------------+  |
+--------------------------------------------------+
```

Both layers share:
- The same agent (ORION / unified coordinator)
- The same tool set
- The same session context
- The same `panelControl` event system for UI mutations

---

## 4. What the Agent Replaces (UI components becoming optional)

### 4.1 CreateClientDialog -> `create_client` tool

**Current**: User clicks "Neues Kundenprojekt" button -> fills form (name, industry, contact) -> submits.

**AI-native**: User says "Erstelle einen neuen Kunden fuer Siemens, Industrieautomation, Ansprechpartner Max Mueller, CTO, max@siemens.de" -> Agent creates client + contact in one step, navigates to client page.

**Agent behavior**:
- If incomplete info: Agent asks follow-up ("Welche Branche?" / "Wer ist der Ansprechpartner?")
- If ambiguous: Agent clarifies ("Es gibt bereits einen Client 'Siemens AG'. Meinst du den oder einen neuen?")
- On success: Returns `panelControl: { type: 'switch_client', clientId: '...' }` to navigate

**The button stays** as an accelerator but becomes secondary. The empty-state onboarding card can suggest: "Sag mir einfach den Firmennamen und ich lege das Projekt an."

### 4.2 Source Upload (Quellen tab) -> integrated via chat

**Current**: File attachment in chat or Quellen tab upload (partial).

**AI-native**: User drags file into chat OR types "Hier ist das Interview mit Herrn Mueller bei Siemens" + pastes text. Agent:
1. Detects it's a transcript
2. Creates the source entry
3. Runs extraction
4. Navigates to Erkenntnisse tab
5. Summarizes findings

**No need to manually find the client, find the Quellen tab, find the upload button.** One action in chat does everything.

### 4.3 Navigation -> Agent as guide

**Current**: User must learn the sidebar structure (7 tabs), know which client to click, discover the admin/team pages.

**AI-native**: "Was kann ich als naechstes tun?" -> Agent suggests relevant actions based on project state. "Zeig mir die Ergebnisse" -> Agent navigates to the right tab. "Geh zurueck" -> Agent returns to dashboard.

The sidebar tabs remain for direct access (power users who already know the layout), but new users are guided entirely by the agent.

### 4.4 Data Modification -> Contextual Input on cards

**Current**: No modification possible (read-only display).

**AI-native**: Click on any data card -> contextual input -> describe the change -> agent executes.

Examples:
- Click Pain Point card: "Das ist eigentlich kein echtes Problem, entferne es" -> Agent deletes
- Click Use Case card: "Bewertung anpassen: Machbarkeit hoeher wegen Cloud-Infrastruktur" -> Agent re-scores
- Click Source entry: "Loesche diese Quelle" -> Agent deletes (with confirmation)

---

## 5. Missing Agent Tools (Implementation Roadmap)

### 5.1 Client Management Tools

```typescript
// CREATE
create_client: {
  description: 'Legt ein neues Kundenprojekt an',
  inputSchema: z.object({
    name: z.string(),
    industry: z.string().optional(),
    contactName: z.string().optional(),
    contactRole: z.string().optional(),
    contactEmail: z.string().optional(),
  }),
  // Returns: { success, clientId, panelControl: switch_client }
}

// UPDATE
update_client: {
  description: 'Aktualisiert Client-Daten (Name, Branche, Milestone, Status)',
  inputSchema: z.object({
    clientName: z.string(),
    updates: z.object({
      name: z.string().optional(),
      industry: z.string().optional(),
      current_milestone: z.enum(['onboarding', 'ws1', 'ws2', 'ws3', 'umsetzung']).optional(),
      is_active: z.boolean().optional(),
    }),
  }),
}

// DELETE (soft)
archive_client: {
  description: 'Archiviert ein Kundenprojekt (setzt is_active=false)',
  inputSchema: z.object({
    clientName: z.string(),
    reason: z.string(),
  }),
}
```

### 5.2 Contact Management Tools

```typescript
add_contact: {
  description: 'Fuegt einen Ansprechpartner zu einem Client hinzu',
  inputSchema: z.object({
    clientName: z.string(),
    name: z.string(),
    role: z.string().optional(),
    email: z.string().optional(),
    isPrimary: z.boolean().optional(),
  }),
}

update_contact: {
  description: 'Aktualisiert einen Ansprechpartner',
  inputSchema: z.object({
    clientName: z.string(),
    contactName: z.string(), // for resolution
    updates: z.object({ name, role, email, isPrimary }).partial(),
  }),
}
```

### 5.3 Source Management Tools

```typescript
delete_source: {
  description: 'Loescht eine Quelle (Transkript, Dokument) von einem Client',
  inputSchema: z.object({
    clientName: z.string(),
    sourceName: z.string(), // fuzzy match
    confirm: z.boolean(), // agent must confirm destructive action
  }),
}

rename_source: {
  description: 'Benennt eine Quelle um',
  inputSchema: z.object({
    clientName: z.string(),
    currentName: z.string(),
    newName: z.string(),
  }),
}
```

### 5.4 Data Modification Tools

```typescript
update_use_case: {
  description: 'Modifiziert einen Use Case — Titel, Beschreibung, oder Bewertungen. Begruendet Aenderungen automatisch.',
  inputSchema: z.object({
    clientName: z.string(),
    useCaseTitle: z.string(), // fuzzy match
    updates: z.object({
      title: z.string().optional(),
      description: z.string().optional(),
      feasibility_score: z.number().min(1).max(10).optional(),
      business_impact_score: z.number().min(1).max(10).optional(),
      rationale: z.string().optional(), // why the change was made
    }),
  }),
  // Returns: updated use case data + panelControl to highlight the modified card
}

add_berater_note: {
  description: 'Fuegt eine Berater-Notiz zu einem Element hinzu (Use Case, Pain Point, etc.)',
  inputSchema: z.object({
    clientName: z.string(),
    elementType: z.enum(['use_case', 'pain_point', 'process', 'opportunity']),
    elementTitle: z.string(), // fuzzy match
    note: z.string(),
  }),
}

delete_insight: {
  description: 'Entfernt einen extrahierten Insight (Pain Point, Process, Opportunity)',
  inputSchema: z.object({
    clientName: z.string(),
    type: z.enum(['pain_point', 'process', 'opportunity']),
    title: z.string(), // fuzzy match
    reason: z.string(),
  }),
}
```

### 5.5 Session Management Tools

```typescript
manage_session: {
  description: 'Erstellt, archiviert, oder wechselt Chat-Sessions',
  inputSchema: z.object({
    action: z.enum(['create', 'archive', 'switch', 'list']),
    sessionTitle: z.string().optional(),
    clientName: z.string().optional(),
  }),
}
```

### 5.6 Export Tools (future)

```typescript
export_results: {
  description: 'Exportiert Ergebnisse als PDF, PPTX, oder Markdown',
  inputSchema: z.object({
    clientName: z.string(),
    format: z.enum(['pdf', 'pptx', 'markdown']),
    sections: z.array(z.enum(['erkenntnisse', 'anwendungsfaelle', 'loesungen', 'roadmap'])),
  }),
}
```

---

## 6. Contextual Input Component Architecture

### 6.1 ContextualInput Component

```typescript
interface ContextualInputProps {
  elementContext: {
    type: 'use_case' | 'pain_point' | 'process' | 'opportunity' | 'source' | 'client';
    id: string;
    title: string;
    currentData: Record<string, unknown>; // current values for context
  };
  onClose: () => void;
  onMutationComplete: (updatedData: unknown) => void; // trigger UI refresh
}
```

### 6.2 API Integration

The existing `/api/chat/unified` route gets an optional `elementContext` parameter:

```typescript
const { messages, clientId, sessionId, elementContext } = body;

// If elementContext is present, inject it into the system prompt:
// "Der Nutzer interagiert gerade mit dem Use Case 'KI-Qualitaetspruefung' (Score: 7.5).
//  Wenn der Nutzer eine Aenderung beschreibt, fuehre sie auf dieses Element aus."
```

### 6.3 UI Behavior

1. User clicks on a card/element -> small input field appears inline (below the card or as a floating popover)
2. User types a message -> sent to `/api/chat/unified` with `elementContext`
3. Agent responds with:
   - A brief text confirmation ("Score angepasst von 7.5 auf 8.8")
   - A data mutation (via tool call, e.g., `update_use_case`)
   - An optional `panelControl` event (e.g., highlight the modified card)
4. The card re-renders with updated data
5. Input closes automatically or stays open for follow-up

### 6.4 Visual Design

```
+---------------------------------------------+
|  KI-gestuetzte Qualitaetspruefung            |
|  Score: 8.8 (was 7.5)  |  Impact: High      |
|  ----------------------------------------   |
|  "Angepasst: Vorhandene KI-Erfahrung        |
|   reduziert Implementierungsrisiko"          |
|  — ORION, gerade eben                        |
|  ----------------------------------------   |
|  [ Kommentar oder Anweisung...     ] [Send]  |
+---------------------------------------------+
```

- Subtle border highlight while input is active
- Agent's last contextual response shown as annotation on the card
- History of modifications visible via expand/collapse

---

## 7. System Prompt Evolution

The current system prompt in `conversational-coordinator.ts` needs to evolve to reflect the AI-native paradigm:

### Additions to system prompt:

```
**AI-NATIVE INTERAKTION:**

Du bist das primaere Interface. Der Nutzer kann ALLES ueber dich erledigen:
- Kunden anlegen, bearbeiten, archivieren
- Transkripte zuordnen und analysieren
- Use Cases modifizieren und bewerten
- Quellen verwalten
- Navigation steuern

Wenn der Nutzer eine Aktion beschreibt, fuehre sie DIREKT aus.
Wenn Informationen fehlen, frage gezielt nach.
Wenn eine Aktion destruktiv ist (loeschen), frage einmal zur Bestaetigung.

**KONTEXTUELLES INPUT:**

Wenn elementContext vorhanden ist, bezieht sich die Nachricht auf dieses spezifische Element.
Interpretiere die Nachricht im Kontext des Elements und fuehre Aenderungen darauf aus.
```

---

## 8. Migration Strategy

### Phase A: Tool Expansion (no UI changes)

Add missing tools to `/api/chat/unified/route.ts`:
1. `create_client` (replaces form as primary path)
2. `update_client`
3. `archive_client`
4. `update_use_case` (first data modification capability)
5. `delete_insight`
6. `delete_source`

**Result**: Agent can do everything, UI still works as before. Both paths coexist.

### Phase B: Contextual Input Component

Build `ContextualInput` component:
1. Generic component that works with any element type
2. Integrate into `ResultsPanel` cards (Use Cases, Pain Points, etc.)
3. Add `elementContext` support to `/api/chat/unified`
4. Visual design: inline input below cards with agent response annotation

**Result**: Users can click on cards and interact via natural language.

### Phase C: UI Simplification

Once agent tools are proven reliable:
1. Remove `CreateClientDialog` as the primary CTA — replace with chat prompt suggestion
2. Simplify Quellen tab (remove manual upload, keep drag-to-chat)
3. Reduce form complexity throughout — agent handles validation conversationally
4. Keep direct manipulation shortcuts for: navigation clicks, tab switching, drag-drop reorder

**Result**: Fully AI-native experience. Forms exist only as accelerators.

### Phase D: Onboarding Flow

Redesign first-use experience:
1. No empty forms. Instead: ORION greets and guides.
2. "Wie heisst dein erster Kunde?" -> Agent creates
3. "Hast du schon ein Interview-Transkript?" -> Agent processes
4. Agent explains what it found and suggests next steps

**Result**: Zero learning curve. No need to understand the UI structure.

---

## 9. Direct Manipulation Accelerators (keep for power users)

These remain as shortcuts that bypass the agent for speed:

| Action | Shortcut | Why keep it |
|--------|----------|-------------|
| Tab switching | Click sidebar tab | Zero latency, spatial memory |
| Client switching | Click client card | Zero latency, visual scanning |
| Drag & drop reorder | Drag use case cards | Spatial interaction, no good NL equivalent |
| Toggle expand/collapse | Click chevron | Instant, no AI needed |
| File drag-to-chat | Drop file onto chat | Natural gesture, agent processes after |
| Back/forward navigation | Browser buttons / back link | Standard web behavior |

**Principle**: If it's a **zero-reasoning action** (just moving/toggling, no AI decision-making involved), direct manipulation can be faster. But the agent should ALWAYS be able to do it too.

---

## 10. Supabase Schema Impact

### New tables needed:

**`berater_notes`** (for contextual annotations):
```sql
CREATE TABLE berater_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id),
  element_type TEXT NOT NULL, -- 'use_case', 'pain_point', 'process', 'opportunity'
  element_id TEXT NOT NULL,   -- ID within the element's table or JSON
  note TEXT NOT NULL,
  agent_context TEXT,         -- what the agent understood/responded
  created_by UUID REFERENCES berater(id),
  created_at TIMESTAMPTZ DEFAULT now()
);
```

**`element_modifications`** (audit trail for AI-driven changes):
```sql
CREATE TABLE element_modifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id),
  element_type TEXT NOT NULL,
  element_id TEXT NOT NULL,
  modification_type TEXT NOT NULL, -- 'score_change', 'text_edit', 'delete', 'create'
  old_value JSONB,
  new_value JSONB,
  rationale TEXT,                  -- agent's reasoning for the change
  triggered_by TEXT NOT NULL,      -- 'agent' or 'direct_ui'
  berater_id UUID REFERENCES berater(id),
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### Existing table modifications:

- `clients`: No changes needed, already has all fields for update
- `client_use_cases`: Score fields exist, need update APIs
- `use_case_evaluations`: Already has score + rationale fields

---

## 11. Success Metrics

**AI-native coverage**: % of user actions that are possible through the agent
- Current: ~60%
- After Phase A: ~85%
- After Phase B+C: ~95%
- After Phase D: ~100%

**Agent-first adoption**: % of user actions actually performed through the agent (vs direct UI)
- Target: >70% after 1 month of use

**Zero-click onboarding**: New berater can complete first analysis without clicking any button
- Target: First transcript analysis completed in <3 minutes via chat only

---

## 12. Open Questions

1. **Confirmation UX for destructive actions**: Should the agent ask in chat ("Bist du sicher?") or should a UI confirmation dialog appear? Chat-only is more consistent with AI-native, but a dialog is more visible.

2. **Contextual input vs global chat**: When the user types in a contextual input on a card, should that message ALSO appear in the global chat history? Probably yes (for auditability), but the UX needs to not feel duplicated.

3. **Optimistic updates**: When the agent modifies data, should the UI update optimistically (before DB confirmation) or wait for the tool response? Optimistic is faster but risks showing stale data on error.

4. **Multi-element operations**: "Loesche alle Use Cases mit Score unter 5" — agent can do this via loop, but should there be a batch tool?

5. **Offline fallback**: If the AI API is down, should the direct manipulation UI become primary? Or should the app show a "Service unavailable" state?
