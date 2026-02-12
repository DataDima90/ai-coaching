# Phase 07: Contextual Chat-Panel Synchronization

## Vision

Transformation des Systems von einem "Tool mit Kundenauswahl" zu einem "intelligenten Assistenten", der:

1. **Ohne Kundenauswahl funktioniert** — Agent begruesst proaktiv mit Projekt-Uebersicht
2. **Kontext-aware ist** — Panel zeigt automatisch, was im Chat relevant ist
3. **Bidirektional synchronisiert** — Chat steuert Panel, Panel kann Chat-Kontext setzen

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           DASHBOARD                                     │
├─────────────────────────────┬───────────────────────────────────────────┤
│         CHAT                │              PANEL                        │
│                             │                                           │
│ Agent: "Guten Tag! Du hast  │  ┌─ Projekt-Uebersicht ──────────────┐   │
│ 3 aktive Projekte:          │  │                                    │   │
│                             │  │ Firma A: Extraktion done           │   │
│ • Firma A — Extraktion done │  │ Firma B: Top 5 ready               │   │
│ • Firma B — Top 5 ready     │  │ Firma C: Neu                       │   │
│ • Firma C — Neu             │  │                                    │   │
│                             │  └────────────────────────────────────┘   │
│ Womit starten?"             │                                           │
├─────────────────────────────┼───────────────────────────────────────────┤
│                             │                                           │
│ User: "Zeig mir die Use     │  Panel wechselt automatisch:             │
│ Cases von Firma B"          │                                           │
│                             │  ┌─ Firma B ─────────────────────────┐   │
│ Agent: "Firma B hat 12 Use  │  │ Tab: [Use Cases] ← aktiv          │   │
│ Cases, hier die Top 5..."   │  │                                    │   │
│                             │  │ #1 Use Case X ← highlighted        │   │
│                             │  │ #2 Use Case Y                      │   │
│                             │  └────────────────────────────────────┘   │
└─────────────────────────────┴───────────────────────────────────────────┘
```

---

## Arbeitspakete

### 07-01: Chat ohne Kundenauswahl (Dashboard-Modus)

**Ziel:** Chat funktioniert auf dem Dashboard ohne dass ein Kunde ausgewaehlt ist.

**Dateien:**
- `src/components/chat-view.tsx` — Placeholder entfernen, Dashboard-Modus
- `src/app/api/chat/route.ts` — Multi-Client-Kontext laden wenn kein clientId
- `src/lib/agents/conversational-coordinator.ts` — Dashboard System-Prompt

**Aufgaben:**

1. **ChatView Dashboard-Modus**
   ```tsx
   // Statt "Kein Kunde ausgewaehlt" Placeholder:
   if (!clientId) {
     // Dashboard-Modus: Chat funktioniert, Agent hat Multi-Client-Kontext
     return <ChatInterface mode="dashboard" />;
   }
   ```

2. **API: Multi-Client-Kontext**
   ```typescript
   // Wenn kein clientId:
   // - Lade alle Clients mit ihrem aktuellen Status
   // - Fuege Kontext zum System-Prompt hinzu
   // - Agent kann ueber alle Projekte sprechen
   ```

3. **System-Prompt fuer Dashboard**
   ```
   Du bist auf dem Dashboard. Der Berater hat folgende Projekte:

   1. Firma A (Automotive) — Extraktion abgeschlossen
      → Naechster Schritt: Use-Case-Generierung
   2. Firma B (Retail) — Top 5 Use Cases fertig
      → Bereit fuer Review
   3. Firma C (Healthcare) — Neues Projekt
      → Warte auf Transkript

   Begruesse den Berater proaktiv mit diesem Status.
   ```

4. **Neues Tool: `get_projects_overview`**
   ```typescript
   get_projects_overview: {
     description: 'Gibt den aktuellen Status aller Kundenprojekte zurueck',
     execute: async () => {
       const clients = await loadAllClients();
       return clients.map(c => ({
         id: c.id,
         name: c.name,
         industry: c.industry,
         status: determineProjectStatus(c),
         nextStep: suggestNextStep(c),
       }));
     }
   }
   ```

**Akzeptanzkriterien:**
- [ ] Dashboard zeigt funktionalen Chat (kein Placeholder)
- [ ] Agent begruesst mit Projekt-Uebersicht
- [ ] Agent kann Fragen zu allen Projekten beantworten
- [ ] "Wie ist der Stand bei Firma A?" funktioniert

**Geschaetzter Aufwand:** 2-3h

---

### 07-02: Panel-Control-Events

**Ziel:** Agent kann das Panel steuern (Tab wechseln, Client wechseln, Element highlighten).

**Dateien:**
- `src/types/panel-control.ts` — Event-Schema (NEU)
- `src/app/api/chat/route.ts` — Control-Events im Stream
- `src/components/app-shell.tsx` — Panel-State-Context
- `src/components/results-panel.tsx` — Reagiert auf Control-Events

**Aufgaben:**

1. **Event-Schema definieren**
   ```typescript
   // src/types/panel-control.ts

   export type PanelControlEvent =
     | { type: 'switch_client'; clientId: string }
     | { type: 'navigate_tab'; tab: PanelTab }
     | { type: 'highlight_item'; itemId: string; itemType: 'painpoint' | 'usecase' | 'process' }
     | { type: 'show_overview' }
     | { type: 'show_comparison'; clientIds: string[] };

   export type PanelTab =
     | 'uebersicht'
     | 'erkenntnisse'
     | 'anwendungsfaelle'
     | 'loesungen'
     | 'roadmap'
     | 'quellen';
   ```

2. **Tool: `control_panel`**
   ```typescript
   control_panel: {
     description: 'Steuert das Results Panel — wechselt Client, Tab, oder highlighted Elemente',
     inputSchema: z.object({
       action: z.enum(['switch_client', 'navigate_tab', 'highlight_item', 'show_overview']),
       clientId: z.string().optional(),
       tab: z.enum(['uebersicht', 'erkenntnisse', 'anwendungsfaelle', ...]).optional(),
       itemId: z.string().optional(),
     }),
     execute: async (params) => {
       // Tool-Result enthaelt Control-Event
       // Frontend parsed dieses Event und aktualisiert Panel
       return {
         success: true,
         panelControl: params,
       };
     }
   }
   ```

3. **Panel-State-Context**
   ```typescript
   // In app-shell.tsx oder separater Context

   interface PanelState {
     mode: 'overview' | 'client';
     clientId: string | null;
     activeTab: PanelTab;
     highlightedItem: { id: string; type: string } | null;
   }

   const PanelContext = createContext<{
     state: PanelState;
     dispatch: (event: PanelControlEvent) => void;
   }>();
   ```

4. **Frontend Event-Handler**
   ```typescript
   // In ChatView oder useChat Hook

   // Wenn Tool-Result `panelControl` enthaelt:
   if (toolResult.panelControl) {
     panelDispatch(toolResult.panelControl);
   }
   ```

**Akzeptanzkriterien:**
- [ ] Agent kann Tab wechseln: "Schau dir die Use Cases an" → Tab wechselt
- [ ] Agent kann Client wechseln: "Wechsle zu Firma B" → Panel zeigt Firma B
- [ ] Agent kann highlighten: "Der zweite Pain Point..." → Element wird hervorgehoben
- [ ] Events werden zuverlaessig vom Frontend verarbeitet

**Geschaetzter Aufwand:** 3-4h

---

### 07-03: Dashboard Panel (Multi-Client-Uebersicht)

**Ziel:** Wenn kein Client ausgewaehlt ist, zeigt das Panel eine Uebersicht aller Projekte.

**Dateien:**
- `src/components/results-panel.tsx` — Neuer "Overview"-Modus
- `src/components/project-overview-panel.tsx` — Neue Komponente (NEU)

**Aufgaben:**

1. **ResultsPanel erweitern**
   ```tsx
   // results-panel.tsx

   interface ResultsPanelProps {
     mode: 'overview' | 'client';
     // Wenn mode === 'overview':
     allClients?: ClientWithStatus[];
     // Wenn mode === 'client':
     clientId?: string;
     // ... rest
   }

   export function ResultsPanel(props) {
     if (props.mode === 'overview') {
       return <ProjectOverviewPanel clients={props.allClients} />;
     }
     return <ClientResultsPanel {...props} />;
   }
   ```

2. **ProjectOverviewPanel**
   ```tsx
   // project-overview-panel.tsx

   function ProjectOverviewPanel({ clients, onSelectClient }) {
     return (
       <div>
         <h2>Projekt-Uebersicht</h2>

         {/* Status-Karten fuer jeden Client */}
         {clients.map(client => (
           <ProjectStatusCard
             key={client.id}
             client={client}
             onClick={() => onSelectClient(client.id)}
           />
         ))}

         {/* Aggregierte Stats */}
         <div>
           <Stat label="Aktive Projekte" value={activeCount} />
           <Stat label="Use Cases generiert" value={totalUseCases} />
           <Stat label="Ausstehende Reviews" value={pendingReviews} />
         </div>
       </div>
     );
   }
   ```

3. **ProjectStatusCard**
   ```tsx
   function ProjectStatusCard({ client }) {
     return (
       <Card>
         <div>{client.name}</div>
         <Badge>{client.industry}</Badge>
         <ProgressIndicator status={client.pipelineStatus} />
         <div>Naechster Schritt: {client.nextStep}</div>
       </Card>
     );
   }
   ```

**Akzeptanzkriterien:**
- [ ] Dashboard zeigt Projekt-Uebersicht im Panel
- [ ] Jedes Projekt zeigt Status und naechsten Schritt
- [ ] Klick auf Projekt → wechselt zu Client-Ansicht
- [ ] Aggregierte Statistiken werden angezeigt

**Geschaetzter Aufwand:** 2-3h

---

### 07-04: Proaktive Agent-Begruessungen

**Ziel:** Agent sendet automatisch kontextabhaengige Begruessungen beim Seitenladen.

**Dateien:**
- `src/components/chat-view.tsx` — Trigger fuer proaktive Nachricht
- `src/app/api/chat/proactive/route.ts` — Neuer Endpoint (NEU)
- `src/lib/agents/conversational-coordinator.ts` — Begruessungs-Prompts

**Aufgaben:**

1. **Proaktive Nachricht beim Laden**
   ```tsx
   // chat-view.tsx

   useEffect(() => {
     // Wenn Chat leer und Seite gerade geladen:
     if (messages.length === 0 && !isLoadingHistory) {
       triggerProactiveGreeting();
     }
   }, [isLoadingHistory]);

   async function triggerProactiveGreeting() {
     // Sendet leere User-Message oder speziellen Trigger
     // Agent antwortet mit kontextabhaengiger Begruessungs
     await fetch('/api/chat/proactive', {
       method: 'POST',
       body: JSON.stringify({
         clientId, // null fuer Dashboard
         trigger: 'page_load'
       })
     });
   }
   ```

2. **Begruessungs-Strategien**
   ```
   Dashboard (kein Client):
   → Projekt-Uebersicht mit Status und Empfehlungen

   Client-Page (neues Projekt):
   → "Willkommen bei [Firma]. Teile ein Transkript um zu starten."

   Client-Page (Extraktion done):
   → "Bei [Firma] ist die Extraktion abgeschlossen. Soll ich Use Cases generieren?"

   Client-Page (Pipeline complete):
   → "Die Analyse fuer [Firma] ist abgeschlossen. Hier sind die Top 5 Use Cases."
   ```

**Akzeptanzkriterien:**
- [ ] Dashboard: Agent begruesst mit Projekt-Uebersicht
- [ ] Client-Page: Agent begruesst mit aktuellem Status
- [ ] Begruessungen erscheinen automatisch (ohne User-Input)
- [ ] Begruessungen sind kontextabhaengig und hilfreich

**Geschaetzter Aufwand:** 2-3h

---

### 07-05: Bidirektionale Synchronisation (Optional)

**Ziel:** Panel-Interaktionen koennen Chat-Kontext beeinflussen.

**Dateien:**
- `src/components/results-panel.tsx` — onClick Handler
- `src/components/chat-view.tsx` — Kontext-Updates empfangen

**Aufgaben:**

1. **Panel → Chat Kontext**
   ```tsx
   // Wenn User im Panel auf einen Use Case klickt:
   function handleUseCaseClick(useCase) {
     // Option A: Nachricht in Chat einfuegen
     sendMessage({ text: `Erzaehl mir mehr ueber "${useCase.title}"` });

     // Option B: Kontext setzen ohne Nachricht
     setChatContext({ focusedItem: useCase });
   }
   ```

2. **Context-Aware Responses**
   ```
   Wenn User im Panel auf Pain Point klickt und dann im Chat fragt:
   "Wie koennen wir das loesen?"

   → Agent weiss welcher Pain Point gemeint ist
   ```

**Akzeptanzkriterien:**
- [ ] Klick auf Use Case → Agent kann darauf Bezug nehmen
- [ ] Klick auf Pain Point → "Wie loesen wir das?" funktioniert
- [ ] Keine explizite Referenz noetig nach Panel-Interaktion

**Geschaetzter Aufwand:** 2-3h (kann spaeter implementiert werden)

---

## Implementierungsreihenfolge

```
Phase 07-01: Chat ohne Kundenauswahl     ← FIRST (Quick Win)
     ↓
Phase 07-02: Panel-Control-Events        ← Kernfunktionalitaet
     ↓
Phase 07-03: Dashboard Panel             ← Visuelle Umsetzung
     ↓
Phase 07-04: Proaktive Begruessungen     ← UX Polish
     ↓
Phase 07-05: Bidirektionale Sync         ← OPTIONAL (spaeter)
```

---

## Technische Entscheidungen

### State Management

**Option A: React Context (empfohlen)**
- Einfacher, keine zusaetzliche Dependency
- Panel-State in AppShell-Context
- Ausreichend fuer diese Anforderungen

**Option B: Zustand/Jotai**
- Wenn State-Management komplexer wird
- Bessere DevTools
- Overkill fuer aktuellen Scope

**Entscheidung:** React Context in AppShell

### Event-Uebertragung

**Option A: Tool-Results (empfohlen)**
- Agent ruft `control_panel` Tool auf
- Tool-Result enthaelt Control-Event
- Frontend parsed und dispatched

**Option B: Custom SSE Events**
- Separate Event-Typen im Stream
- Komplexere Stream-Verarbeitung
- Mehr Kontrolle, aber mehr Aufwand

**Entscheidung:** Tool-Results fuer Panel-Control

---

## Risiken und Mitigationen

| Risiko | Mitigation |
|--------|------------|
| State-Desync zwischen Chat und Panel | Single Source of Truth in Context |
| Performance bei vielen Clients | Pagination / Lazy Loading |
| Zu viele Panel-Wechsel (UX) | Debouncing, nur bei expliziter Referenz wechseln |
| Proaktive Messages nerven | Einstellbar machen, nicht zu aufdringlich |

---

## Erfolgsmetriken

1. **Funktional:** Chat funktioniert auf Dashboard ohne Kundenauswahl
2. **Kontextual:** Panel zeigt immer relevante Daten zum Chat-Inhalt
3. **Proaktiv:** Agent begruesst mit nuetzlichem Status-Update
4. **Fluessig:** Wechsel zwischen Clients fuehlt sich natuerlich an

---

## Geschaetzter Gesamtaufwand

| Phase | Aufwand |
|-------|---------|
| 07-01 | 2-3h |
| 07-02 | 3-4h |
| 07-03 | 2-3h |
| 07-04 | 2-3h |
| 07-05 | 2-3h (optional) |
| **Gesamt** | **11-16h** |

---

*Erstellt: 2026-02-12*
*Status: Geplant*
