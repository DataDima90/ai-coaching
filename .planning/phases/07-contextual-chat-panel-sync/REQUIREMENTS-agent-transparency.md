# Requirements: Agent Transparency Page ("Mein Team")

> **Status**: Approved (2026-02-13)
> **Phase**: 07 (Agent-Driven Dashboard + Polish)
> **Prioritaet**: Hoch — Kernfeature fuer Berater-Vertrauen

---

## Vision

Die Agents sollen sich fuer den Berater anfuehlen wie **echte Teamkollegen** — mit
Persoenlichkeit, transparenten Faehigkeiten und nachvollziehbarer Arbeitshistorie.
Der Berater soll jederzeit verstehen: *Wer sind meine Agents, was koennen sie, und
was haben sie getan?*

---

## Agent-Persoenlichkeiten (Fest vordefiniert)

Namenskonzept: Kurze, evokative Namen die die Rolle spiegeln — professionell, nicht
kindisch, leicht merkbar.

| Agent-ID       | Name       | Rolle                        | Avatar-Konzept          | Faehigkeits-Badges                                  |
|----------------|------------|------------------------------|-------------------------|------------------------------------------------------|
| coordinator    | **ORION**  | Teamleitung & Orchestrierung | Kompass-Stern / Netzwerk | `Planung` `Qualitaetskontrolle` `Delegation`         |
| extractor      | **SCOUT**  | Erkenntnis-Analyse           | Lupe / Radar            | `Transkript-Analyse` `Pain Points` `Prozesse` `Chancen` |
| generator      | **SPARK**  | Use-Case-Entwicklung         | Gluehbirne / Funke      | `Ideengenerierung` `KI-Anwendungsfaelle` `Kreativitaet` |
| evaluator      | **PRISM**  | Bewertung & Scoring          | Prisma / Waage          | `Machbarkeit` `Business Impact` `Komplexitaet`       |
| ranker         | **COMPASS**| Priorisierung & Ranking      | Kompass / Podium        | `Priorisierung` `Top-5-Selektion` `Methodik`         |
| synthesizer    | **ATLAS**  | Strategische Synthese        | Weltkarte / Netzwerk    | `Strategische Themes` `Executive Summary` `Gesamtbild` |

### Namens-Begruendung

- **ORION**: Der Navigator am Himmel — leitet das Team, gibt Richtung vor
- **SCOUT**: Kundschafter — geht als Erster ins Terrain, findet relevante Insights
- **SPARK**: Funke — verwandelt Erkenntnisse in konkrete Ideen
- **PRISM**: Prisma — betrachtet jede Idee aus mehreren Perspektiven (3 Dimensionen)
- **COMPASS**: Kompass — zeigt, welche Use Cases am wichtigsten sind
- **ATLAS**: Atlas — sieht das strategische Gesamtbild, verdichtet alles

### Design-Entscheidungen

- Alle 6 Agents werden **separat** dargestellt (Evaluator + Ranker nicht zusammengefasst)
- Namen und Avatare sind **fest vordefiniert** (nicht vom Berater konfigurierbar)
- Spaetere Anpassbarkeit als optionales Feature denkbar

---

## Funktionale Anforderungen

### F1: Globale Agent-Uebersicht (`/dashboard/agents`)

- **F1.1**: Team-Board-Layout mit allen 6 Agents als Karten
- **F1.2**: ORION (Koordinator) visuell hervorgehoben — groessere Karte, "Team Lead"-Badge
- **F1.3**: Jede Agent-Karte zeigt:
  - Name + Avatar/Icon
  - Rolle (Kurzbeschreibung)
  - Kurzstatus: Letzte Aktivitaet, Anzahl Einsaetze gesamt
- **F1.4**: Klick auf Agent-Karte oeffnet Detail-Ansicht (`/dashboard/agents/[agentId]`)
- **F1.5**: Gemeinsamer Aktivitaets-Feed unterhalb der Karten (optional, nice-to-have)

### F2: Agent-Profil/Detail-Seite (`/dashboard/agents/[agentId]`)

- **F2.1 Faehigkeiten & Zustaendigkeiten**:
  - Was dieser Agent kann (Freitext-Beschreibung)
  - Welche Tools er nutzt (z.B. `extract_insights`, `evaluate_use_cases`)
  - Was er als Input braucht und als Output liefert
  - Abhaengigkeiten: Von wem er Input bekommt, an wen er Output liefert
  - Modell-Info (Claude Sonnet 4.5, Token-Budget)

- **F2.2 Aktivitaets-Statistiken**:
  - Anzahl Einsaetze gesamt
  - Durchschnittliche Dauer pro Einsatz
  - Letzte Aktivitaet (Datum + Projekt)
  - Einsaetze pro Projekt (Aufschluesselung)

- **F2.3 Aufgaben-Historie**:
  - Chronologischer Log aller Aktionen
  - Pro Eintrag: Datum, Projekt/Client, Ergebnis-Zusammenfassung, Dauer
  - Ausloesender Berater wird immer angezeigt
  - Pagination fuer Performance bei vielen Eintraegen

- **F2.4 Transparenz-Ebene: Entscheidungen**:
  - Entscheidungen des Koordinators sichtbar (welcher Agent aufgerufen, warum)
  - Ergebnisse und Zusammenfassungen
  - **NICHT** sichtbar: Rohe Extended-Thinking-Blocks
  - Quality-Check-Ergebnisse (bestanden/fehlgeschlagen) sichtbar

### F3: Projektspezifische Agent-Ansicht (innerhalb Client-Projekt)

- **F3.1**: Kompakte Darstellung: Welche Agents waren in diesem Projekt aktiv
- **F3.2**: Pro Agent: Wann zuletzt aktiv, Kernmetriken (Dauer, Ergebnis-Summary)
- **F3.3**: Link zur vollen Agent-Detail-Seite fuer mehr Informationen
- **F3.4**: Eingebettet in bestehende Client-Projekt-Seite (Tab oder Section)

### F4: Berater-Zuordnung im Aktivitaets-Log

- **F4.1**: Jede Pipeline-Ausfuehrung wird einem Berater zugeordnet
- **F4.2**: Im Aktivitaets-Log ist sichtbar, welcher Berater die Aktion ausgeloest hat
- **F4.3**: Filterbar nach Berater (wenn mehrere existieren)
- **F4.4**: Berater-Name/Avatar neben jedem Log-Eintrag

---

## Nicht-funktionale Anforderungen

- **NF1**: Dark Atelier Theme konsistent (#0A0A0F Background)
- **NF2**: Nur historische Daten — kein Live-Streaming noetig
- **NF3**: Agent-Persoenlichkeiten fest vordefiniert (nicht konfigurierbar)
- **NF4**: Mobile-responsive (Desktop-first)
- **NF5**: Performant bei vielen Log-Eintraegen (Pagination/Virtualisierung)
- **NF6**: Dual-Theme-kompatibel (Light + Dark)

---

## User Stories

| #   | Als...  | moechte ich...                                             | damit...                                                    |
|-----|---------|------------------------------------------------------------|------------------------------------------------------------|
| US1 | Berater | eine Uebersicht meines Agent-Teams sehen                   | ich weiss, wer mir zur Verfuegung steht                     |
| US2 | Berater | die Faehigkeiten eines Agents im Detail sehen              | ich verstehe, was er kann und wann er eingesetzt wird       |
| US3 | Berater | sehen, was ein Agent in der Vergangenheit gemacht hat      | ich Vertrauen in seine Arbeit aufbauen kann                 |
| US4 | Berater | sehen, welcher Berater eine Analyse ausgeloest hat         | Team-Transparenz bei Zusammenarbeit gewaehrleistet ist      |
| US5 | Berater | innerhalb eines Projekts sehen, welche Agents aktiv waren  | ich den Beitrag der Agents zu diesem Projekt verstehe       |
| US6 | Berater | Agent-Statistiken sehen (Einsaetze, Dauer)                 | ich die Leistung und Nutzung einschaetzen kann              |

---

## Datenquellen

| Requirement               | Quelle                                    | Status                          |
|---------------------------|-------------------------------------------|---------------------------------|
| Agent-Definitionen        | Hardcoded Config (Name, Rolle, Tools)     | **Neu zu erstellen**            |
| Aktivitaets-Log           | `activity_log` Tabelle (Supabase)         | Vorhanden                       |
| Berater-Zuordnung         | `berater` Tabelle + `pipelines.berater_id`| Vorhanden (FK pruefen)          |
| Einsatz-Statistiken       | Aggregation aus `activity_log`            | SQL-Query noetig                |
| Projekt-Zuordnung         | `activity_log.pipeline_id` → `pipelines.client_id` | Vorhanden              |

### Vorhandene Datenstruktur (activity_log)

```
activity_log:
  - id (uuid)
  - pipeline_id (uuid, FK → pipelines)
  - timestamp (timestamptz)
  - agent (text) — 'coordinator' | 'extractor' | 'generator' | 'evaluator' | 'ranker' | 'synthesizer'
  - type (text) — 'thinking' | 'decision' | 'tool_call' | 'tool_result' | 'checkpoint' | 'error'
  - content (text) — Human-readable summary
  - reasoning (text, nullable) — Extended thinking / decision text
  - data (jsonb, nullable) — Tool input/output
  - duration_ms (int, nullable) — Execution time
```

### Noetige Queries (Beispiele)

```sql
-- Agent-Einsatz-Statistiken
SELECT
  agent,
  COUNT(*) as total_actions,
  COUNT(DISTINCT pipeline_id) as total_pipelines,
  AVG(duration_ms) as avg_duration_ms,
  MAX(timestamp) as last_activity
FROM activity_log
WHERE type IN ('tool_call', 'tool_result')
GROUP BY agent;

-- Einsaetze pro Projekt pro Agent
SELECT
  al.agent,
  p.client_id,
  c.name as client_name,
  COUNT(*) as actions,
  MIN(al.timestamp) as first_activity,
  MAX(al.timestamp) as last_activity
FROM activity_log al
JOIN pipelines p ON al.pipeline_id = p.id
JOIN clients c ON p.client_id = c.id
GROUP BY al.agent, p.client_id, c.name;
```

---

## Navigationskonzept

```
/dashboard
  ├── /dashboard/agents              ← Globale Team-Uebersicht (NEU)
  │     └── /dashboard/agents/[id]   ← Agent-Detail-Seite (NEU)
  ├── /dashboard/projects            ← Projekt-Liste (vorhanden)
  └── /clients/[id]                  ← Client-Detail (vorhanden)
        └── (Agent-Section)          ← Kompakte Agent-Ansicht pro Projekt (NEU)
```

---

## Layout-Konzept: Team Board mit subtiler Hierarchie

```
┌─────────────────────────────────────────────────────────────────┐
│  Mein Agent-Team                                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────────────────────────┐                    │
│  │  ★ ORION — Team Lead                    │  ← groessere Karte │
│  │  Teamleitung & Orchestrierung           │                    │
│  │  🟢 Letzte Aktivitaet: vor 2h           │                    │
│  │  42 Einsaetze · 3 Projekte              │                    │
│  └─────────────────────────────────────────┘                    │
│                                                                  │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐            │
│  │ SCOUT        │ │ SPARK        │ │ PRISM        │            │
│  │ Erkenntnis-  │ │ Use-Case-    │ │ Bewertung &  │            │
│  │ Analyse      │ │ Entwicklung  │ │ Scoring      │            │
│  │              │ │              │ │              │            │
│  │ 38 Einsaetze │ │ 35 Einsaetze│ │ 30 Einsaetze│            │
│  └──────────────┘ └──────────────┘ └──────────────┘            │
│                                                                  │
│  ┌──────────────┐ ┌──────────────┐                              │
│  │ COMPASS      │ │ ATLAS        │                              │
│  │ Priorisierung│ │ Strategische │                              │
│  │ & Ranking    │ │ Synthese     │                              │
│  │              │ │              │                              │
│  │ 28 Einsaetze │ │ 25 Einsaetze│                              │
│  └──────────────┘ └──────────────┘                              │
│                                                                  │
│  ──── Letzte Aktivitaeten ────────────────────────────────────  │
│  SCOUT analysierte Firma B · Berater: Max M. · vor 2h          │
│  ORION startete Pipeline fuer Firma B · Berater: Max M. · vor 2h│
│  SPARK generierte 12 Use Cases fuer Firma A · vor 1d           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Akzeptanzkriterien

- [ ] `/dashboard/agents` zeigt alle 6 Agents als Team Board
- [ ] ORION ist als Team Lead visuell hervorgehoben
- [ ] Jede Agent-Karte zeigt Name, Avatar, Rolle, Einsatzzahl, letzte Aktivitaet
- [ ] Klick auf Agent oeffnet Detail-Seite mit Faehigkeiten, Statistiken, Historie
- [ ] Aufgaben-Historie zeigt ausloesenden Berater
- [ ] Projektspezifische kompakte Agent-Ansicht in Client-Seite
- [ ] Filtering nach Berater moeglich
- [ ] Dark Theme konsistent
- [ ] Pagination bei vielen Log-Eintraegen

---

## Abgrenzung (Out of Scope)

- Keine Live-Ansicht laufender Pipelines (nur historisch)
- Keine Konfiguration der Agent-Persoenlichkeiten durch Berater
- Keine Extended-Thinking-Blocks sichtbar (nur Entscheidungs-Ebene)
- Keine Qualitaetsmetriken (request_rerun Rate etc.) — ggf. spaeter

---

## Implementierungs-Hinweise

### Neues Config-File noetig

```typescript
// src/lib/agents/agent-profiles.ts

export const AGENT_PROFILES = {
  coordinator: {
    name: 'ORION',
    role: 'Teamleitung & Orchestrierung',
    description: '...',
    tools: ['extract_insights', 'generate_use_cases', 'request_rerun', 'notify_user'],
    inputDescription: 'Transkript + optionaler Checkpoint',
    outputDescription: 'Orchestrierungs-Entscheidungen, Qualitaetschecks',
    badges: ['Planung', 'Qualitaetskontrolle', 'Delegation'],
    isTeamLead: true,
  },
  // ... weitere Agents
};
```

### Supabase-Queries

- Aggregation aus bestehender `activity_log` Tabelle
- Keine neuen Tabellen noetig
- FK-Check: `pipelines.berater_id` → `berater.id` verifizieren

---

*Erstellt: 2026-02-13*
*Naechster Schritt: /sc:design fuer Architektur und Komponenten-Design*
