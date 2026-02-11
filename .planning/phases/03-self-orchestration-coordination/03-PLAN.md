# Phase 3: Self-Orchestration & Coordination — Implementierungsplan

## Context

Phase 2 ist abgeschlossen: Eine starre Pipeline (Extract → Generate → Evaluate → Rank) transformiert Transkripte in priorisierte Top-5 AI Use Cases. Phase 3 ersetzt die starre Orchestrierung durch einen **Coordinator-Agent**, der selbst entscheidet welcher Spezialist wann aufgerufen wird — mit sichtbarem Reasoning und Decision-Tracking in Echtzeit.

**Requirements:** AGT-01, AGT-02, AGT-03

**Architektur-Entscheidung:** Orchestrator-Workers-Pattern nach Anthropics "Building Effective Agents"-Guide. Ein Coordinator-Claude-Call mit Tools für jeden Spezialisten. SSE Route Handler für Echtzeit-Streaming. Activity Log als zentrales Datenmodell für Entscheidungstransparenz.

---

## Plan 03-01: Backend — Types, Coordinator Agent, Specialist Wrappers, SSE Route

### Architektur-Überblick

```
Client POST /api/pipeline { transcript, completedStages? }
  ↓
Route Handler (SSE text/event-stream)
  ↓
Coordinator Loop:
  ┌─ Claude API (tool_choice: auto, thinking: enabled)
  │   ├─ [thinking] → SSE event: coordinator reasoning
  │   ├─ [text] → SSE event: coordinator decision
  │   └─ [tool_use] → Dispatch to specialist
  │        ↓
  │     Specialist Function (existing stages/generate, evaluate, rank + new extract)
  │        ↓
  │     Result → Save to CoordinatorState (checkpoint)
  │     Result → Join into enriched types (EvaluatedUseCase[], RankedUseCase[])
  │        ↓
  │     Summary → Feed back to coordinator
  │     Checkpoint SSE event → Client receives CompletedStages
  └─ Loop until stop_reason === 'end_turn'
  ↓
buildPipelineResult(state) → PipelineResult (enriched/joined types)
  ↓
SSE event: { type: 'done', data: PipelineResult }
```

**Context-Window-Management:** Coordinator bekommt nie volle Specialist-Outputs. Nur Summaries: "Extracted 7 pain points, 4 processes, 6 opportunities. Summary: ..." Die vollen Daten liegen in `CoordinatorState` (server-seitig).

### Dateien

| Neu erstellen | Zweck |
|---|---|
| `src/types/agent.ts` | Agent-Identity, ActivityLogEntry, CoordinatorState Types |
| `src/lib/stages/extract.ts` | Extraction als eigenständiges Stage-Modul (Refactor aus pipeline.ts) |
| `src/lib/agents/coordinator.ts` | Coordinator System Prompt, Tool-Definitionen, Agentic Loop |
| `src/lib/agents/specialists.ts` | Specialist-Execution-Router, Join-Logik, Result-Summarization, buildPipelineResult |
| `src/app/api/pipeline/route.ts` | SSE Route Handler |

| Ändern | Was |
|---|---|
| `src/lib/claude.ts` | Coordinator-spezifische Konstanten |
| `src/types/pipeline.ts` | `PipelineState` um Activity-Log erweitern |
| `src/app/actions/pipeline.ts` | Import von `stages/extract.ts` statt lokaler Funktion |

### Tasks

**Task 1: Types, Config, Pipeline Extension** (3 kleine Einheiten zusammengefasst)

a) `src/types/agent.ts` (neue Datei):
- `AgentId` Type: `'coordinator' | 'extractor' | 'generator' | 'evaluator' | 'ranker'`
- `ActivityEventType`: `'thinking' | 'decision' | 'tool_call' | 'tool_result' | 'checkpoint' | 'error'`
- `ActivityLogEntry` Interface:
  ```
  { id, timestamp, agent: AgentId, type: ActivityEventType,
    content: string, reasoning?: string, data?: unknown, durationMs?: number }
  ```
- `CoordinatorState` Interface:
  ```
  { transcript: string, extraction?: ExtractionResult, useCases?: UseCase[],
    evaluatedUseCases?: EvaluatedUseCase[], ranking?: RankingResult,
    activityLog: ActivityLogEntry[] }
  ```
- `SSEEvent` Type: `ActivityLogEntry | { type: 'checkpoint'; completedStages: CompletedStages } | { type: 'done'; data: PipelineResult } | { type: 'error'; message: string }`

b) `src/lib/claude.ts` — 3 neue Konstanten:
- `COORDINATOR_MAX_TOKENS = 4096`
- `COORDINATOR_THINKING_BUDGET = 8192`
- `MAX_COORDINATOR_ITERATIONS = 10`

c) `src/types/pipeline.ts`:
- `PipelineState` um `activityLog?: ActivityLogEntry[]` erweitern
- Import von `ActivityLogEntry` aus `./agent`

**Task 2: Extraction Refactor** `src/lib/stages/extract.ts` (neue Datei)
- `runExtraction()` aus `pipeline.ts` extrahieren (inklusive tool-definition, Zod-Validierung, stop_reason-Check)
- Export als `runExtraction(transcript: string): Promise<ExtractionResult>`
- `ExtractionResultSchema` Import und Validierung bleiben in der Funktion
- `pipeline.ts` aktualisieren: `import { runExtraction } from '@/lib/stages/extract'` statt lokaler Funktion
- **Verifizierung:** `npx tsc --noEmit` — bestehende Pipeline weiterhin funktionsfähig

**Task 3: Specialist Wrappers & Result Builder** `src/lib/agents/specialists.ts` (neue Datei)

`executeSpecialist(toolName, toolInput, state: CoordinatorState)`: Promise<{ success, summary, error? }>

Wichtig: Tool-Inputs vom Coordinator sind nur informativ — die echten Daten kommen aus `CoordinatorState`.

- `extract_insights`:
  - Ruft `runExtraction(state.transcript)` auf (aus `stages/extract.ts`)
  - Speichert in `state.extraction`
  - Return-Summary: "Extracted N pain points, N processes, N opportunities. Summary: {extraction.summary}"

- `generate_use_cases`:
  - **Dependency-Check:** `state.extraction` muss existieren
  - Ruft `generateUseCases(state.extraction)` auf — **volles ExtractionResult-Objekt**, nicht den Summary-String
  - Speichert in `state.useCases`
  - Return-Summary: "Generated N AI use cases covering N pain points"

- `evaluate_use_cases`:
  - **Dependency-Check:** `state.useCases` UND `state.extraction` müssen existieren
  - Ruft `evaluateUseCases(state.useCases, state.extraction.summary)` auf — **zweites Argument: extraction.summary**
  - **Join-Logik** (repliziert pipeline.ts L170-182): Baut `EvaluatedUseCase[]` aus UseCase + UseCaseEvaluation
  - Speichert `state.evaluatedUseCases` als joined `EvaluatedUseCase[]`
  - Return-Summary: "Evaluated N use cases. Avg feasibility: X, avg impact: X"

- `rank_use_cases`:
  - **Dependency-Check:** `state.evaluatedUseCases` UND `state.extraction` müssen existieren
  - Ruft `rankUseCases(state.evaluatedUseCases, state.extraction.summary)` auf
  - **Join-Logik** (repliziert pipeline.ts L194-213): Baut `RankedUseCase[]` mit vollem UseCase + Evaluation + Ranking-Info
  - Baut vollständige `RankingResult` mit `rankedUseCases[]`, methodology, clientPriorities, scoringBreakdown
  - Speichert `state.ranking`
  - Return-Summary: "Ranked N use cases. Top 5: {titles}"

`buildPipelineResult(state: CoordinatorState): PipelineResult`
- Nimmt `CoordinatorState` mit allen gespeicherten Stage-Outputs
- Gibt `PipelineResult` zurück (genau der Typ den `PipelineResults`-Komponente erwartet)
- Validiert Vollständigkeit: wirft Fehler wenn extraction/useCases/evaluatedUseCases/ranking fehlen

`stateToCompletedStages(state: CoordinatorState): CompletedStages`
- Konvertiert CoordinatorState in CompletedStages für Checkpoint-Events an den Client

**Task 4: Coordinator Agent** `src/lib/agents/coordinator.ts` (neue Datei)

`COORDINATOR_SYSTEM_PROMPT`:
- "Du bist ein Coordinator-Agent für eine AI-Consulting-Pipeline"
- Verfügbare Spezialisten mit **expliziten Datenabhängigkeiten**:
  - "extract_insights: Analysiert Transkript. KEINE Voraussetzung."
  - "generate_use_cases: ERFORDERT abgeschlossene Extraction."
  - "evaluate_use_cases: ERFORDERT generierte Use Cases."
  - "rank_use_cases: ERFORDERT evaluierte Use Cases."
- "**Erkläre dein Reasoning immer in deinem Text-Output** bevor du einen Spezialisten aufrufst."
  (Fallback für AGT-03 falls Thinking-Blocks leer/kurz sind)
- "Nach jedem Spezialisten-Ergebnis: bewerte Qualität, entscheide ob nächster Schritt sinnvoll ist"
- "Wenn ein Spezialist zu wenige Ergebnisse liefert: überlege ob Re-Run sinnvoll"
- "Sprache: Deutsch oder Englisch, passend zum Transkript"

`coordinatorTools`: Tool[] mit 4 Tools:
- `extract_insights`: Input = `{ transcript_preview: string }` (max 200 chars)
- `generate_use_cases`: Input = `{ extraction_summary: string }`
- `evaluate_use_cases`: Input = `{ use_case_count: number }`
- `rank_use_cases`: Input = `{ evaluated_count: number }`
- Jedes Tool hat PREREQUISITE in der description

`runCoordinatorLoop(transcript, checkpointState?)`: AsyncGenerator<SSEEvent>
- Baut initiale Message: Transcript + ggf. Checkpoint-Info ("Extraction already done: N pain points...")
- **Coordinator State** verwalten: CoordinatorState initialisieren mit transcript + ggf. restored checkpointState
- Loop (max `MAX_COORDINATOR_ITERATIONS`):
  - Claude API Call: `tool_choice: auto` (NICHT forced!), `thinking: { type: 'enabled', budget_tokens: COORDINATOR_THINKING_BUDGET }`
  - Thinking-Block → yield `ActivityLogEntry(type=thinking, reasoning=block.thinking)`
  - Text-Block → yield `ActivityLogEntry(type=decision, content=block.text)`
    - **Fallback für AGT-03:** Wenn kein thinking-Block vorhanden oder < 50 chars, nutze text als primäres Reasoning
  - Tool-Use-Block:
    1. yield `ActivityLogEntry(type=tool_call, content="Calling specialist: {name}")`
    2. `executeSpecialist(name, input, state)` aufrufen
    3. yield `ActivityLogEntry(type=tool_result, content=summary, durationMs=elapsed)`
    4. yield `{ type: 'checkpoint', completedStages: stateToCompletedStages(state) }`
    5. Summary an Coordinator zurückfüttern (als tool_result message)
  - Abbruch bei `stop_reason === 'end_turn'` oder MAX_ITERATIONS erreicht
- Am Ende: `buildPipelineResult(state)` aufrufen, yield als done-Event

**Task 5: SSE Route Handler** `src/app/api/pipeline/route.ts` (neue Datei)
- `export const dynamic = 'force-dynamic'`
- `export const maxDuration = 120`
- `POST(request: Request)`:
  - Body parsen: `{ transcript, completedStages? }`
  - Input validieren (TranscriptInputSchema von schemas.ts)
  - Bei Validierungsfehler: `Response.json({ error }, { status: 400 })`
  - `ReadableStream` mit `start()` Callback:
    - `runCoordinatorLoop(transcript, completedStages)` iterieren
    - Jedes Event als SSE-Data senden: `data: ${JSON.stringify(event)}\n\n`
    - Bei Fehler: Error-Event senden
    - `controller.close()`
  - Response mit SSE-Headers:
    - `Content-Type: text/event-stream; charset=utf-8`
    - `Cache-Control: no-cache, no-transform`
    - `Connection: keep-alive`
    - `Content-Encoding: none`
    - `X-Accel-Buffering: no`

**Task 6: Backend-Verifizierung**
- `npx tsc --noEmit` → 0 Fehler
- `npm run build` → Erfolg
- Bestehende Server Action `pipeline.ts` bleibt funktionsfähig (Fallback)
- Kurzer manueller Test: SSE Route erreichbar, Coordinator startet

---

## Plan 03-02: Frontend — SSE Client, Activity Log, Pipeline UI Update

### Architektur-Überblick

```
PipelineForm (Client Component)
  ├─ Textarea + Submit Button
  ├─ usePipelineStream() Hook:
  │   ├─ fetch('/api/pipeline', { method: 'POST', body: { transcript, completedStages? } })
  │   ├─ ReadableStream Reader → parse SSE lines
  │   └─ For each event:
  │       ├─ ActivityLogEntry → append to activityLog state
  │       ├─ { type: 'checkpoint' } → update completedStages for retry
  │       ├─ { type: 'done' } → set PipelineResult, stop
  │       └─ { type: 'error' } → set error, stop
  │
  ├─ <ActivityLog entries={activityLog} isRunning={isRunning} />
  │   ├─ Agent-Badge (color-coded per agent)
  │   ├─ Event content (decision text, tool call info)
  │   ├─ Collapsible reasoning (thinking blocks)
  │   └─ Duration badge (for tool results)
  │
  └─ <PipelineResults data={results} /> (existing, unchanged — receives PipelineResult)
```

### Dateien

| Neu erstellen | Zweck |
|---|---|
| `src/lib/hooks/use-pipeline-stream.ts` | Custom Hook für SSE-Konsum + State Management |
| `src/components/activity-log.tsx` | Activity Log mit Agent-Badges und collapsible Reasoning |

| Ändern | Was |
|---|---|
| `src/components/pipeline-form.tsx` | Von useActionState zu SSE-basiertem Submit wechseln |
| `src/components/pipeline-progress.tsx` | Fake-Cycling durch ActivityLog ersetzen |
| `src/components/pipeline-results.tsx` | Neuen "Agent Activity" Tab hinzufügen |

### Tasks

**Task 1: shadcn/ui + Agent Badge Komponente**
- `npx shadcn@latest add collapsible scroll-area` (für Activity Log UI)
- Agent Badge als Teil von `activity-log.tsx` (inline, kein eigenes File nötig):
  - Mapping: coordinator=purple, extractor=blue, generator=green, evaluator=amber, ranker=red
  - Props: `agent: AgentId`

**Task 2: Custom Hook** `src/lib/hooks/use-pipeline-stream.ts`
- `usePipelineStream()` Hook:
  - State: `activityLog: ActivityLogEntry[]`, `isRunning: boolean`, `error: string | null`, `result: PipelineResult | null`, `completedStages: CompletedStages`
  - `startPipeline(transcript: string, completedStages?: CompletedStages)`:
    - `fetch('/api/pipeline', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ transcript, completedStages }) })`
    - `response.body.pipeThrough(new TextDecoderStream()).getReader()`
    - SSE-Line-Parsing mit Buffer für unvollständige Chunks
    - Event-Dispatch:
      - `ActivityLogEntry` → append to activityLog
      - `{ type: 'checkpoint', completedStages }` → update completedStages state (für Retry)
      - `{ type: 'done', data: PipelineResult }` → setResult(data), setIsRunning(false)
      - `{ type: 'error', message }` → setError(message), setIsRunning(false)
  - `reset()`: Alle State zurücksetzen
  - Returns: `{ activityLog, isRunning, error, result, completedStages, startPipeline, reset }`

**Task 3: Activity Log** `src/components/activity-log.tsx`
- ScrollArea mit max-h-[500px], auto-scroll to bottom (useRef + scrollIntoView)
- Agent-Badge inline (farbkodiert per Agent, s. Task 1)
- Jeder Entry:
  - AgentBadge links
  - Content-Text (decision/tool_call description)
  - Collapsible reasoning (für thinking- UND decision-Events, default collapsed)
  - Duration-Badge rechts (für tool_result Events mit durationMs)
  - Relative Timestamps ("3s ago")
- Loading-Indikator am Ende wenn `isRunning` (pulsing dot)

**Task 4: Pipeline Form + Progress Update**
- `src/components/pipeline-form.tsx`:
  - `useActionState(runPipeline, null)` **ersetzen** durch `usePipelineStream()` Hook
  - Submit-Handler: `e.preventDefault()` + `startPipeline(transcript)` statt formAction
  - Transcript-Validierung client-seitig (min 100 chars) vor Submit
  - Error-Display: SSE-Fehler anzeigen (hook.error)
  - Retry: `startPipeline(transcript, completedStages)` mit gespeicherten Stages
  - Button-Text: "Analyze & Generate Use Cases" / "Processing..." / "Retry"
  - Completed-Stages Badges (grüne Badges für abgeschlossene Stages, wie bisher)
- `src/components/pipeline-progress.tsx`:
  - Fake-Cycling-Animation entfernen
  - Props ändern: `entries: ActivityLogEntry[], isRunning: boolean` statt `pending: boolean`
  - Rendert `<ActivityLog entries={entries} isRunning={isRunning} />`

**Task 5: Pipeline Results Update** `src/components/pipeline-results.tsx`
- Neuen Tab "Agent Activity" hinzufügen (nach "Insights")
- Zeigt vollständigen Activity Log nach Pipeline-Abschluss
- Props erweitern: `activityLog?: ActivityLogEntry[]`
- Coordinator-Reasoning-Entries prominent darstellen
- Bestehende Tabs bleiben unverändert (PipelineResult-Typ bleibt identisch)

**Task 6: End-to-End-Verifizierung**
- Leeres Formular → Client-seitige Validierung ("min 100 characters")
- Sample-Transkript → SSE-Stream startet → Activity Log zeigt Echtzeit-Events
- Coordinator-Reasoning sichtbar in Activity Log (AGT-03): Text-basiertes Reasoning als Fallback
- Agent-Badges zeigen welcher Agent welche Entscheidung traf (AGT-02)
- Pipeline läuft ohne starres Skript durch — Coordinator entscheidet (AGT-01)
- Ergebnis-Tabs weiterhin funktional (Ranking, Use Cases, Evaluations, Insights)
- Neuer "Agent Activity" Tab zeigt Decision-Trace nach Abschluss
- Retry nach Fehler/Abbruch: Checkpoint-SSE-Events haben completedStages geliefert, Retry startet von letztem Checkpoint
- `PipelineResults` erhält korrekten `PipelineResult`-Typ (enriched/joined, nicht raw)

---

## Pitfall-Mitigierung

| Pitfall | Maßnahme |
|---|---|
| tool_choice + thinking inkompatibel | Coordinator: `tool_choice: auto` + thinking enabled. Spezialisten: `tool_choice: forced` ohne thinking (unverändert) |
| SSE-Buffering | Headers: `Content-Encoding: none`, `X-Accel-Buffering: no` |
| Coordinator Context Window Explosion | Nur Summaries an Coordinator zurückfüttern, volle Daten in CoordinatorState |
| Coordinator ruft Spezialisten in falscher Reihenfolge | Datenabhängigkeiten in Tool-Descriptions + Dependency-Checks in executeSpecialist |
| Thinking-Output leer/zu kurz (Sonnet 4.5 summarized thinking) | **Fallback:** Coordinator-Prompt erzwingt Text-basiertes Reasoning. UI nutzt text-Blocks als Reasoning wenn thinking < 50 chars |
| Checkpoint-Verlust bei Stream-Abbruch | Checkpoint-SSE-Events nach jedem Specialist senden, Client speichert CompletedStages in React State |
| Coordinator-Loop hängt | MAX_ITERATIONS=10 Safety-Limit, maxDuration=120 im Route Handler |
| CoordinatorState → PipelineResult Mismatch | `buildPipelineResult()` mit expliziter Join-Logik (UseCase+Eval→EvaluatedUseCase, +Ranking→RankedUseCase) |
| Specialist-Signaturen nicht passend | executeSpecialist nutzt volle Objekte aus CoordinatorState, nicht Tool-Inputs. Explizit: evaluateUseCases(useCases, extraction.summary), rankUseCases(evaluatedUseCases, extraction.summary) |

## Ausführungsreihenfolge

1. **03-01** zuerst (Backend komplett: Types, Extraction-Refactor, Coordinator, Specialists, SSE Route)
2. **03-02** danach (Frontend braucht SSE-Endpoint + Agent Types)

Bestehende Server Action `pipeline.ts` bleibt als Fallback erhalten, wird aber nicht mehr von der UI aufgerufen.
