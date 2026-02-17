# Informationsarchitektur v3 — Sidebar & Tab-Struktur

> **Status**: APPROVED (2026-02-17)
> **Ersetzt**: Results Panel v2 (7 Tabs aus `.planning/phases/06-panel-rich-rendering/DESIGN-results-panel-v2.md`)
> **Scope**: Client-Projektansicht — Sidebar-Navigation im ResultsPanel

---

## Design-Prinzipien

### 1. Consulting-Trichter
Die Tabs bilden den natuerlichen Beratungsprozess ab — jede Ebene verdichtet und konkretisiert die vorherige.

### 2. MECE
Jede Information gehoert in genau EINEN Tab. Keine Duplikate, keine Luecken.

### 3. Einheitliche Abstraktionsebene
Alle Tab-Namen sind Substantive auf derselben Ebene — jeweils ein Deliverable/Artefakt, das der Berater anschaut.

### 4. Frage-basiert
Jeder Tab beantwortet genau EINE Berater-Frage. Die Frage bestimmt den Inhalt.

---

## Sidebar-Struktur (7 Tabs)

```
  Uebersicht              Wie laeuft's?
  Profil                  Wer ist das Unternehmen?
  ──────────────────────────────────────────────
  Ausgangslage            Wo stehen sie heute?
  Handlungsfelder         Wo handeln + was tun?
  Roadmap                 Wann umsetzen?
  ──────────────────────────────────────────────
  Daten                   Was liegt vor?
  Artefakte               Was liefern wir?
```

Keine benannten Gruppen — nur visuelle Trennlinien. Die Gruppierung ergibt sich intuitiv:
- **Oben**: Orientierung (Projekt-Status + Unternehmen)
- **Mitte**: Inhaltliche Arbeit (Ist-Zustand → Empfehlungen → Planung = Consulting-Trichter)
- **Unten**: Support (Quellen + Deliverables)

---

## Tab-Definitionen

### 1. Uebersicht
**Frage**: *"Wie laeuft dieses Projekt?"*

**Inhalt**:
- Lagebericht (Executive Brief)
- Status-Leiste (Meilenstein, Health, Next Action)
- **Naechste Termine**: Anstehende Workshops, Interviews, Deadlines mit Datum, Typ, Teilnehmer
- Kompakte Summary-Cards mit Links zu anderen Tabs:
  - Profil-Fortschritt (z.B. "4/20 Felder befuellt")
  - Ausgangslage-Summary (z.B. "12 Pain Points, 8 Prozesse")
  - Handlungsfelder-Summary (z.B. "4 Felder, 12 Massnahmen")
  - Datengrundlage (z.B. "3 Quellen, 2 analysiert")
- Handlungsbedarf / Gaps (Projekt-bezogen, NICHT inhaltlich)
- Berater-Notiz

**Trennregel**: Die Uebersicht zeigt KEINE Detail-Daten — nur Zusammenfassungen mit Verlinkung zu den jeweiligen Tabs.

---

### 2. Profil
**Frage**: *"Wer ist dieses Unternehmen?"*

**Inhalt**:
- Branche & Markt
- Geschaeftsmodell
- Wettbewerbsumfeld
- Strategische Ziele & Vision
- Organisationsstruktur / Groesse
- Geschaeftsrisiken
- **Ansprechpartner & Beteiligte**: Kontaktpersonen (Name, Rolle, E-Mail), Sponsor, Entscheider, Workshop-Teilnehmer

**Datenquelle**: Desk Research (oeffentliche Quellen, Homepage, Geschaeftsbericht) + Interview-Aussagen ueber das Unternehmen selbst.

**Trennregel**: Profil enthaelt nur **deskriptive Fakten** ueber das Unternehmen — keine Bewertung, keine Probleme, keine Reifegrad-Einschaetzung.

**Mapping zu bisherigen Dimensionen**: Teilmenge von `unternehmensprofil` (strategische Ziele, Wettbewerb, Risiken, Vision, Prioritaeten). Wird erweitert um Branche, Geschaeftsmodell, Groesse.

---

### 3. Ausgangslage
**Frage**: *"Wo stehen sie heute?"*

**Inhalt**:
- **Pain Points** (aus Extraction): Titel, Beschreibung, Severity, Zitate
- **Prozesse & Ineffizienzen** (aus Extraction): Prozess-Maps, Schritte, Schwachstellen
- **Opportunities** (aus Extraction): Potenziale, Impact, verknuepfte Pain Points
- **IT-Landschaft & Daten**: Systeme, APIs, Datensilos, Cloud-Status
- **AI-Reifegrad**: Bestehende AI, Data Team, Datenqualitaet, Veraenderungsbereitschaft
- **Erwartungen & No-Gos**: Eigene AI-Ideen, Quick Wins, Tabu-Bereiche

**Datenquelle**: Interviews, Frageboegen, interne Dokumente + AI-Extraction aus Quellen.

**Trennregel**: Ausgangslage enthaelt **bewertende Befunde** ueber den Ist-Zustand — Probleme, Reifegrad, Readiness. Alles was sagt "hier ist etwas gut/schlecht/fehlend".

**Mapping zu bisherigen Dimensionen**:
- `schmerzpunkte` (Dim 2) → ENTFAELLT als separate Dimension, wird durch reichhaltigere Extraction Pain Points ersetzt
- `prozesse` (Dim 3) → ENTFAELLT als separate Dimension, wird durch Extraction Processes ersetzt
- `daten_systeme` (Dim 4) → bleibt als Sektion in Ausgangslage
- `ai_reifegrad` (Dim 5) → bleibt als Sektion in Ausgangslage
- `ideen_erwartungen` (Dim 6) → bleibt als Sektion in Ausgangslage

---

### 4. Handlungsfelder
**Frage**: *"Wo muessen wir handeln und was genau tun wir?"*

**Inhalt**:
- **Synthese-Themes** als primaere Gliederung: Strategische Themen mit Prioritaet (P1, P2, P3), Executive Summary, So-What
- **Massnahmen** als Unter-Ebene pro Handlungsfeld:
  - AI Use Cases (die konkreten AI-Anwendungsfaelle mit Bewertung)
  - Enabling-Massnahmen (Datenqualitaet, Infrastruktur, etc.)
  - Organisatorische Massnahmen (Change Management, Team-Aufbau, etc.)
- **Connection Matrix**: Verknuepfungen zwischen Pain Points und Massnahmen
- **Top 5 Ranking**: Die hoechstbewerteten Massnahmen ueber alle Handlungsfelder

**Struktur im UI**:
```
Handlungsfeld: Datenmanagement & Qualitaet (P1)
  ├── Executive Summary + So-What
  ├── Verknuepfte Pain Points (Referenz → Ausgangslage)
  ├── Massnahme 1: AI-Datenvalidierung [Use Case] — Score 8.2
  │   ├── AI-Ansatz, Bewertung (Feasibility/Impact/Complexity)
  │   └── Loesungsdesign (aufklappbar: Architektur, Tech-Stack, Aufwand)
  ├── Massnahme 2: Master Data Management [Enabler]
  └── Massnahme 3: Data Steward Rolle schaffen [Orga]
```

**Datenquelle**: AI-Synthese + AI Use Case Generation + Evaluation/Ranking.

**Trennregel**: Handlungsfelder enthaelt **Empfehlungen und Loesungen** — alles was nach vorne gerichtet ist. Pain Points selbst leben in Ausgangslage; hier werden sie nur referenziert.

**Wichtig**: "Loesungen" (technische Architektur pro Massnahme) ist KEIN eigener Tab — sondern eine aufklappbare Detail-Ansicht innerhalb jeder Massnahme.

**Pre-Synthese-Zustand**: Vor der Synthese zeigt dieser Tab die Use Cases in einer flachen Liste (wie bisher), gruppiert nach Bewertungs-Score. Sobald die Synthese laeuft, werden sie in Handlungsfelder einsortiert.

---

### 5. Roadmap
**Frage**: *"Wann und in welcher Reihenfolge setzen wir das um?"*

**Inhalt**:
- Phasen-Darstellung (z.B. Quick Wins → Mittelfristig → Langfristig)
- Timeline-Visualisierung
- Abhaengigkeiten zwischen Massnahmen
- Meilensteine
- Ressourcen-Uebersicht

**Datenquelle**: Wird in Workshop 3 befuellt. Platzhalter bis dahin.

**Trennregel**: Roadmap ist eine **zeitliche Sicht** auf die Massnahmen aus Handlungsfelder. Keine neuen Inhalte — nur Sequenzierung und Planung.

---

### 6. Daten
**Frage**: *"Welche Daten liegen vor?"*

**Inhalt**:
- Interview-Transkripte
- Frageboegen
- Interne Dokumente (vom Kunden geteilt)
- Research-Ergebnisse (Desk Research, Web-Recherche)
- Status pro Quelle (analysiert / nicht analysiert)
- Inline-Source-Input (neue Quellen hinzufuegen)

**Datenquelle**: Vom Berater/Kunden bereitgestellt + AI-Research.

**Trennregel**: Daten enthaelt nur **Rohdaten und Quellen** — keine Analyse-Ergebnisse. Die Ergebnisse der Analyse leben in Ausgangslage und Handlungsfelder.

---

### 7. Artefakte
**Frage**: *"Was koennen wir dem Kunden liefern?"*

**Inhalt**:
- Generierte Praesentationen (WS1 Use Cases, WS2 Loesungen, WS3 Roadmap)
- Executive Summaries
- Detaillierte Berichte
- Abschlussdokumentation
- Export-Historie (wann, was, fuer wen generiert)

**Datenquelle**: Vom System generierte Deliverables, die persistent gespeichert werden.

**Trennregel**: Artefakte ist eine **persistente Bibliothek** aller generierten Deliverables. Nicht ein Export-Button, sondern ein durchsuchbares Archiv, das ueber die gesamte Projektlaufzeit waechst.

---

## Consulting-Trichter (4 Stufen)

```
Profil              Wer IST das?          (deskriptiv)
      ↓
Ausgangslage        Wo STEHEN die?        (bewertend)
      ↓
Handlungsfelder     Wo HANDELN + was TUN? (empfehlend)
      ↓
Roadmap             WANN umsetzen?        (planend)
```

Jede Stufe verdichtet die vorherige:
- Profil: 1 Unternehmensbeschreibung
- Ausgangslage: 30 Einzelbefunde (Pain Points, Prozesse, Opportunities, Reifegrad)
- Handlungsfelder: 4 strategische Themen mit je 2-4 Massnahmen
- Roadmap: 3 Phasen mit Timeline

---

## MECE-Validierung

| Information | Tab | Eindeutig? |
|-------------|-----|-----------|
| "Automobilhersteller, 680.000 MA" | Profil | Ja |
| "SAP ist seit 2015 im Einsatz" | Ausgangslage (IT-Landschaft) | Ja |
| "SAP-Abgleich kostet 40h/Woche" | Ausgangslage (Pain Point) | Ja |
| "Datenmanagement ist P1-Handlungsfeld" | Handlungsfelder | Ja |
| "AI-Datenvalidierung, Score 8.2" | Handlungsfelder (Massnahme) | Ja |
| "Q2 2026: Pilotprojekt starten" | Roadmap | Ja |
| Interview-Transkript CEO | Daten | Ja |
| WS1-Praesentation (PDF) | Artefakte | Ja |
| "Veraenderungsbereitschaft gering" | Ausgangslage (AI-Reifegrad) | Ja |
| "Branche: Automotive, Markt: EU" | Profil | Ja |
| "Dr. Mueller, CDO, Workshop-Teilnehmer" | Profil (Ansprechpartner) | Ja |
| "WS1 am 15.03.2026, 10:00 Uhr" | Uebersicht (Naechste Termine) | Ja |

Kein Fall landet in zwei Tabs. Jede Berater-Frage hat genau einen Ort.

---

## Migration von bisheriger Struktur

### Tabs: Alt → Neu

| Alt (v2) | Neu (v3) | Aenderung |
|----------|----------|-----------|
| Uebersicht | Uebersicht | Organisationsprofil-Section entfernt, nur Summary-Cards |
| — | **Profil** (NEU) | Unternehmens-Fakten aus Desk Research |
| Erkenntnisse | → aufgeteilt in **Ausgangslage** + **Handlungsfelder** | Extraction → Ausgangslage, Synthese-Themes → Handlungsfelder |
| Anwendungsfaelle | → integriert in **Handlungsfelder** als Massnahmen | Use Cases werden Massnahmen innerhalb von Handlungsfeldern |
| Loesungen | → integriert in **Handlungsfelder** als Detail-View pro Massnahme | Kein eigener Tab mehr |
| Roadmap | Roadmap | Unveraendert (Platzhalter) |
| Artefakte | Artefakte | Bleibt — wird zu persistenter Deliverable-Bibliothek |
| Quellen | → umbenannt zu **Daten** | Nur Umbenennung |

### Dimensions: Alt → Neu

| Dimension | Alt (v2) | Neu (v3) |
|-----------|----------|----------|
| `unternehmensprofil` | Organisationsprofil-Section in Uebersicht | → **Profil** Tab |
| `schmerzpunkte` | Organisationsprofil-Section | → **ENTFAELLT** (ersetzt durch Extraction Pain Points in Ausgangslage) |
| `prozesse` | Organisationsprofil-Section | → **ENTFAELLT** (ersetzt durch Extraction Processes in Ausgangslage) |
| `daten_systeme` | Organisationsprofil-Section | → Sektion in **Ausgangslage** |
| `ai_reifegrad` | Organisationsprofil-Section | → Sektion in **Ausgangslage** |
| `ideen_erwartungen` | Organisationsprofil-Section | → Sektion in **Ausgangslage** |

### PanelTab Type: Alt → Neu

```typescript
// Alt (v2)
type PanelTab = 'uebersicht' | 'erkenntnisse' | 'anwendungsfaelle' | 'loesungen' | 'roadmap' | 'artefakte' | 'quellen';

// Neu (v3)
type PanelTab = 'uebersicht' | 'profil' | 'ausgangslage' | 'handlungsfelder' | 'roadmap' | 'daten' | 'artefakte';
```

---

## Betroffene Dateien (Implementation Scope)

### Primaer (Tab-Struktur)
- `src/types/panel-control.ts` — PanelTab type, TAB_LABELS, panelReducer
- `src/components/results-panel.tsx` — Section type, NAV_ITEMS, NAV_GROUPS, Tab-Rendering, alle Section-Komponenten
- `src/components/organisationsprofil.tsx` — Wird aufgeloest: Dim 1 → Profil, Dim 4-6 → Ausgangslage, Dim 2-3 → entfallen

### Sekundaer (Agent/Chat Integration)
- `src/app/api/chat/route.ts` — control_panel Tool: tab enum erweitern
- `src/app/api/chat/unified/route.ts` — control_panel Tool: tab enum erweitern
- `src/lib/agents/conversational-coordinator.ts` — System Prompt: Tab-Beispiele aktualisieren
- `src/components/app-shell.tsx` — validTabs Array aktualisieren

### Tertiaer (Dimension-Anpassungen)
- `src/types/dimensions.ts` — Dim 2+3 als deprecated markieren oder Leitfragen-only
- `src/lib/stages/extract.ts` — Extraction-Prompt: Dim 2+3 Fragen als Leitfragen einbauen
