# AI Use Case Generator

## What This Is

Ein selbst-orchestrierendes Multi-Agenten-System fuer Beratungsprojekte. Nutzer kopieren Interview-Transkripte hinein, und autonome Agenten extrahieren daraus hochwertige AI/GenAI Use Cases fuer das Kundenunternehmen — inklusive Bewertung, Ranking und Loesungsideen. Agenten orchestrieren sich selbst mit sichtbarem Reasoning und streamen ihre Aktivitaet in Echtzeit.

## Core Value

**Aus Interviews werden in Minuten AI Use Cases, die sonst 2 Stunden Handarbeit kosten — bei gleicher oder besserer Qualitaet.**

## Current State (v1.0 shipped)

- **Shipped:** 2026-02-11
- **LOC:** ~4,694 TypeScript
- **Stack:** Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, shadcn/ui, Anthropic SDK, Supabase
- **Working features:** Transcript input, insight extraction, use case generation, evaluation, ranking, self-orchestrating coordinator with SSE streaming, activity log with agent reasoning
- **Not shipped:** Dashboard UI (Phase 4 deferred), authentication, export

## Requirements

### Validated

- ✓ Nutzer kann Interview-Transkripte per Copy-Paste eingeben — v1.0
- ✓ Agenten extrahieren Key Insights aus Transkripten (Pain Points, Prozesse, Chancen) — v1.0
- ✓ Agenten leiten AI/GenAI Use Cases aus den Insights ab — v1.0
- ✓ Use Cases werden bewertet (Machbarkeit, Business Impact, Offene Fragen, etc.) — v1.0
- ✓ System rankt Use Cases und identifiziert Top 5 — v1.0
- ✓ Agenten orchestrieren sich selbst (kein starres Skript) — v1.0
- ✓ Verarbeitung laeuft vollautomatisch ohne Nutzereingriff — v1.0

### Active

(Defined during v2.0 milestone planning via `/gsd:new-milestone`)

### Out of Scope

- Real-Time Audio Transcription — Partner mit Otter.ai etc.
- Automated Implementation — Unrealistische Erwartungen
- Custom Agent Programming — Wartungsalbtraum, Security-Risiken
- Mobile App — Web-first

## Context

**Beratungskontext:**
Das System wird in Beratungsprojekten eingesetzt. Berater fuehren Interviews mit Kunden/Stakeholdern, um deren Pain Points, Prozesse und Chancen zu verstehen. Daraus sollen konkrete Vorschlaege entstehen, wo und wie Generative KI im Kundenunternehmen eingesetzt werden koennte.

**v2.0 Vision: Agent-First Chat UI**
Richtungswechsel von Dashboard-UI zu einem Claude-Code-aehnlichen Chat-Interface. Berater interagieren per Konversation mit einem Coordinator-Agent, der bis zu 10 Spezialisten koordiniert. Chat persistiert seitenweit, unterstuetzt Multi-Kunden-Kontext, und Agenten agieren wie Coworker.

**Bestehender Workflow:**
Es existiert ein funktionierender Pipeline-Workflow (v1.0) mit Coordinator + 4 Spezialisten. Dieser wird in v2.0 von einem Pipeline-Modell zu einem konversationellen Modell umgebaut.

## Constraints

- **Tech Stack**: Claude/Anthropic SDK als LLM-Basis, Next.js App Router
- **Deployment**: Noch offen (lokal oder Cloud)
- **Input-Format**: Aktuell Text via Copy-Paste, Chat-basiert in v2.0
- **Auth**: Deferred — kein User/RLS in v1.0

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Selbst-orchestrierende Agenten | Flexibilitaet statt starrem Workflow | ✓ Good — Coordinator mit tool_choice: auto funktioniert zuverlaessig |
| Claude/Anthropic als Basis | Praeferenz des Nutzers, starke Tool-Use API | ✓ Good — Forced tool_choice garantiert strukturierte Ausgaben |
| Next.js 16 mit App Router | Modernste Patterns, SSE-Support | ✓ Good — SSE streaming funktioniert einwandfrei |
| Orchestrator-Workers Pattern | Anthropic "Building Effective Agents" Guide | ✓ Good — Coordinator entscheidet autonom, skalierbar auf 10+ Agenten |
| Extended Thinking nur fuer Coordinator | Spezialisten brauchen Zuverlaessigkeit via forced tool_choice | ✓ Good — Beste Balance aus Reasoning und Struktur |
| SSE statt WebSockets | Einfacheres Protokoll, ausreichend fuer One-Way-Streaming | ✓ Good — Weniger Komplexitaet, Next.js-kompatibel |
| Separate Types von Zod Schemas | Types bleiben lesbar, Schemas validieren zur Laufzeit | ✓ Good — Klare Trennung bewaehrt sich |
| Problem-first Use Case Generation | Prompts erzwingen Problem→Loesung Flow | ✓ Good — Verhindert generische Tech-First-Vorschlaege |
| Dashboard statt Dokument-Export | Visuelle Aufbereitung fuer schnelle Erfassung | ⚠️ Revisit — Wird in v2.0 durch Chat UI ersetzt |
| Vollautomatisch ohne Zwischenfeedback | Geschwindigkeit ist Hauptziel | ⚠️ Revisit — v2.0 fuehrt konversationelles Feedback ein |

---
*Last updated: 2026-02-11 after v1.0 milestone*
