# Informationsarchitektur v3 — Sidebar & Tab-Struktur

> **Status**: REVISED (2026-02-18) — Brainstorming-Update
> **Ersetzt**: IA v3 APPROVED (2026-02-17), Results Panel v2
> **Scope**: Client-Projektansicht — Sidebar-Navigation im ResultsPanel

---

## Design-Prinzipien

### 1. Aktivitaets-getrieben
Jeder Tab ist das ERGEBNIS einer Kernaktivitaet im Beratungsprozess.

### 2. Consulting-Trichter
Die Tabs bilden den natuerlichen Verdichtungsprozess ab — jede Ebene verdichtet die vorherige.

### 3. MECE
Jede Information gehoert in genau EINEN Tab. Keine Duplikate, keine Luecken.

### 4. Einheitliche Abstraktionsebene
Alle Tab-Namen sind Substantive auf derselben Ebene — jeweils ein Deliverable, das der Berater anschaut.

### 5. Frage-basiert
Jeder Tab beantwortet genau EINE Berater-Frage. Die Frage bestimmt den Inhalt.

---

## Kernaktivitaeten → Tabs

```
Aktivitaet           Tab              Leitfrage                        Charakter         Agent
────────────────────────────────────────────────────────────────────────────────────────────────
Recherchieren    →   Profil           Wer ist das Unternehmen?         deskriptiv        VEGA
Analysieren      →   Erkenntnisse     Was haben wir herausgefunden?    bewertend         SCOUT
Einordnen        →   Gesamtbild       Was bedeutet das strategisch?    synthetisierend   ATLAS
Gestalten        →   Strategie        Was empfehlen wir?               empfehlend        SPARK
(Bewerten)       →   (in Strategie integriert als Scores/Rankings)                       PRISM
Planen           →   Roadmap          Wie setzen wir's um?             planend           (TBD)
```

"Bewerten" ist keine eigene Phase/Tab — Bewertungen sind Eigenschaften der Massnahmen innerhalb der Strategie.

---

## Sidebar-Struktur (8 Tabs)

```
  Uebersicht              Wie laeuft's?
  Profil                  Wer ist das Unternehmen?
  ──────────────────────────────────────────────
  Erkenntnisse            Was haben wir herausgefunden?
  Gesamtbild              Was bedeutet das strategisch?
  Strategie               Was empfehlen wir?
  Roadmap                 Wie setzen wir's um?
  ──────────────────────────────────────────────
  Daten                   Was liegt vor?
  Artefakte               Was liefern wir?
```

Keine benannten Gruppen — nur visuelle Trennlinien. Die Gruppierung ergibt sich intuitiv:
- **Oben**: Orientierung (Projekt-Status + Unternehmen)
- **Mitte**: Inhaltliche Arbeit (Erkenntnisse → Gesamtbild → Strategie → Roadmap = Consulting-Trichter)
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
  - Erkenntnisse-Summary (z.B. "12 Pain Points, 8 Prozesse, 5 Opportunities")
  - Gesamtbild-Summary (z.B. "Kernherausforderung identifiziert, 4 Muster")
  - Strategie-Summary (z.B. "3 Handlungsfelder, 9 Massnahmen")
  - Datengrundlage (z.B. "3 Quellen, 2 analysiert")
- Handlungsbedarf / Gaps (Projekt-bezogen, NICHT inhaltlich)
- Berater-Notiz

**Trennregel**: Die Uebersicht zeigt KEINE Detail-Daten — nur Zusammenfassungen mit Verlinkung zu den jeweiligen Tabs.

---

### 2. Profil
**Frage**: *"Wer ist dieses Unternehmen?"*
**Kernaktivitaet**: Recherchieren (VEGA)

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

---

### 3. Erkenntnisse
**Frage**: *"Was haben wir herausgefunden?"*
**Kernaktivitaet**: Analysieren (SCOUT + SENTINEL)

**Inhalt**:
- **Pain Points** (aus Extraction): Titel, Beschreibung, Severity, Zitate
- **Prozesse & Ineffizienzen** (aus Extraction): Prozess-Maps, Schritte, Schwachstellen
- **Opportunities** (aus Extraction): Potenziale, Impact, verknuepfte Pain Points
- **IT-Landschaft & Daten**: Systeme, APIs, Datensilos, Cloud-Status
- **AI-Reifegrad**: Bestehende AI, Data Team, Datenqualitaet, Veraenderungsbereitschaft
- **Erwartungen & No-Gos**: Eigene AI-Ideen, Quick Wins, Tabu-Bereiche

**Datenquelle**: Interviews, Frageboegen, interne Dokumente + AI-Extraction aus Quellen.

**Trennregel**: Erkenntnisse enthaelt **bewertende Einzelbefunde** ueber den Ist-Zustand — Probleme, Reifegrad, Readiness. Alles was sagt "hier ist etwas gut/schlecht/fehlend". Jeder Befund steht fuer sich — KEINE Interpretation, KEINE Zusammenfuehrung (das passiert im Gesamtbild).

**Mapping zu bisherigen Dimensionen**:
- `schmerzpunkte` (Dim 2) → ENTFAELLT als separate Dimension, wird durch reichhaltigere Extraction Pain Points ersetzt
- `prozesse` (Dim 3) → ENTFAELLT als separate Dimension, wird durch Extraction Processes ersetzt
- `daten_systeme` (Dim 4) → bleibt als Sektion in Erkenntnisse
- `ai_reifegrad` (Dim 5) → bleibt als Sektion in Erkenntnisse
- `ideen_erwartungen` (Dim 6) → bleibt als Sektion in Erkenntnisse

---

### 4. Gesamtbild
**Frage**: *"Was bedeutet das alles strategisch?"*
**Kernaktivitaet**: Einordnen (ATLAS)

**Inhalt**:
- **Kernherausforderung**: EIN Satz der das zentrale Problem des Unternehmens auf den Punkt bringt, mit ausfuehrlicher Erklaerung und Belegen
- **Cross-dimensionale Muster**: Zusammenhaenge zwischen Befunden aus verschiedenen Dimensionen (Korrelationen, Spannungen, Widersprueche, sich verstaerkende Effekte)
- **Ursache-Wirkungs-Ketten**: Was ist Symptom, was ist Ursache? Wurzelursachen die zu mehreren Symptomen fuehren
- **Strategische Hebelpunkte**: Wo wuerde EIN Eingriff MEHRERE Probleme loesen? Multiplikator-Effekte
- **Datenluecken**: Was fehlt noch fuer eine bessere Einschaetzung? Empfehlungen zum Luecken-Schliessen

**Datenquelle**: ATLAS-Synthese ueber alle Erkenntnisse + Profil-Daten. Jede Aussage referenziert konkrete Finding-IDs.

**Trennregel**: Gesamtbild enthaelt die **strategische Interpretation** der Einzelbefunde — uebergreifende Zusammenhaenge, die kein einzelner Befund allein zeigt. Hier werden KEINE neuen Fakten erhoben und KEINE Empfehlungen gegeben (das passiert in Strategie).

**Vor Gesamtbild (ATLAS nicht gelaufen)**:
> "Noch kein strategisches Gesamtbild erstellt. Tipp: Analysieren Sie mindestens 2-3 Quellen, damit ATLAS eine fundierte Einordnung erstellen kann."

**Beziehung zu anderen Tabs**:
- INPUT: Liest alle Erkenntnisse + Profil
- OUTPUT: Kernherausforderung wird in Uebersicht referenziert, Hebelpunkte/Muster werden in Strategie referenziert

---

### 5. Strategie
**Frage**: *"Was empfehlen wir?"*
**Kernaktivitaet**: Gestalten (SPARK) + Bewerten (PRISM)

**Inhalt**:
- **Zielbild**: Wo soll das Unternehmen hin? Strategische Richtung abgeleitet aus Gesamtbild
- **Handlungsfelder** als primaere Gliederung: Strategische Themen mit Prioritaet (P1, P2, P3), Executive Summary, So-What
  - Jedes Handlungsfeld referenziert: Welche Muster/Hebelpunkte aus Gesamtbild es adressiert
  - **Massnahmen** als Unter-Ebene pro Handlungsfeld:
    - AI Use Cases (die konkreten AI-Anwendungsfaelle mit Bewertung)
    - Enabling-Massnahmen (Datenqualitaet, Infrastruktur, etc.)
    - Organisatorische Massnahmen (Change Management, Team-Aufbau, etc.)
  - **Bewertungen** pro Massnahme: Feasibility, Impact, Complexity Scores
  - **Loesungsdesign** (aufklappbar): Architektur, Tech-Stack, Aufwand
- **Connection Matrix**: Verknuepfungen zwischen Pain Points (aus Erkenntnisse) und Massnahmen
- **Top 5 Empfehlungen**: Die hoechstbewerteten Massnahmen ueber alle Handlungsfelder

**Struktur im UI**:
```
Strategie
├── Zielbild (2-3 Saetze strategische Richtung)
│   └── Abgeleitet aus: Kernherausforderung + Hebelpunkte (→ Gesamtbild)
│
├── Handlungsfeld: Datenmanagement & Qualitaet [P1]
│   ├── Executive Summary + So-What
│   ├── Warum dieses Feld? (→ Muster/Hebelpunkte aus Gesamtbild)
│   ├── Massnahme 1: AI-Datenvalidierung [Use Case] — Score 8.2
│   │   ├── AI-Ansatz, Bewertung (Feasibility/Impact/Complexity)
│   │   └── Loesungsdesign (aufklappbar: Architektur, Tech-Stack, Aufwand)
│   ├── Massnahme 2: Master Data Management [Enabler]
│   └── Massnahme 3: Data Steward Rolle schaffen [Orga]
│
├── Handlungsfeld: Prozessautomatisierung [P2]
│   └── ...
│
└── Top 5 Empfehlungen (Ranking ueber alle Felder)
```

**Datenquelle**: ATLAS Opportunity Clusters (→ Handlungsfelder) + SPARK (→ Massnahmen) + PRISM (→ Bewertungen).

**Trennregel**: Strategie enthaelt alles was **nach vorne gerichtet** ist — Zielbild, Empfehlungen, Loesungen. Pain Points leben in Erkenntnisse, strategische Interpretation lebt im Gesamtbild; hier werden sie nur referenziert.

**Pre-Synthese-Zustand** (progressiv):
1. Vor ATLAS: Tab zeigt "Noch keine Strategie — erst Gesamtbild erstellen"
2. Nach ATLAS: Handlungsfeld-Huellen erscheinen (aus Opportunity Clusters), noch ohne Massnahmen
3. Nach SPARK: Massnahmen erscheinen in den passenden Handlungsfeldern
4. Nach PRISM: Massnahmen erhalten Bewertungen und Rankings

---

### 6. Roadmap
**Frage**: *"Wie und wann setzen wir das um?"*
**Kernaktivitaet**: Planen (TBD)

**Inhalt**:
- Phasen-Darstellung (z.B. Quick Wins → Mittelfristig → Langfristig)
- Timeline-Visualisierung
- Abhaengigkeiten zwischen Massnahmen
- Meilensteine
- Ressourcen-Uebersicht

**Datenquelle**: Wird in Workshop 3 befuellt. Platzhalter bis dahin.

**Trennregel**: Roadmap ist eine **zeitliche Sicht** auf die Massnahmen aus Strategie. Keine neuen Inhalte — nur Sequenzierung und Planung.

---

### 7. Daten
**Frage**: *"Welche Daten liegen vor?"*

**Inhalt**:
- Interview-Transkripte
- Frageboegen
- Interne Dokumente (vom Kunden geteilt)
- Research-Ergebnisse (Desk Research, Web-Recherche)
- Status pro Quelle (analysiert / nicht analysiert)
- Inline-Source-Input (neue Quellen hinzufuegen)

**Datenquelle**: Vom Berater/Kunden bereitgestellt + AI-Research.

**Trennregel**: Daten enthaelt nur **Rohdaten und Quellen** — keine Analyse-Ergebnisse. Die Ergebnisse der Analyse leben in Erkenntnisse und Strategie.

---

### 8. Artefakte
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

## Consulting-Trichter (5 Stufen)

```
Profil              Wer IST das?                (deskriptiv)         ← VEGA
      ↓
Erkenntnisse        Was haben wir HERAUSGEFUNDEN? (bewertend)        ← SCOUT + SENTINEL
      ↓
Gesamtbild          Was BEDEUTET das strategisch? (synthetisierend)  ← ATLAS
      ↓
Strategie           Was EMPFEHLEN wir?            (empfehlend)       ← SPARK + PRISM
      ↓
Roadmap             Wie SETZEN wir's um?          (planend)          ← TBD
```

Jede Stufe verdichtet die vorherige:
- **Profil**: 1 Unternehmensbeschreibung (Fakten)
- **Erkenntnisse**: 30+ Einzelbefunde (Pain Points, Prozesse, Opportunities, Reifegrad)
- **Gesamtbild**: 1 Kernherausforderung, 3-7 Muster, 2-5 Kausalketten, 3-6 Hebelpunkte
- **Strategie**: 1 Zielbild, 3-6 Handlungsfelder mit je 2-4 Massnahmen, Top 5 Ranking
- **Roadmap**: 3 Phasen mit Timeline und Meilensteinen

---

## MECE-Validierung

| Information | Tab | Eindeutig? |
|-------------|-----|-----------|
| "Automobilhersteller, 680.000 MA" | Profil | Ja |
| "SAP ist seit 2015 im Einsatz" | Erkenntnisse (IT-Landschaft) | Ja |
| "SAP-Abgleich kostet 40h/Woche" | Erkenntnisse (Pain Point) | Ja |
| "Fragmentierte Daten + starre Governance = Blockade" | Gesamtbild (Muster) | Ja |
| "Fehlende Datenstrategie → Silos → manuelle Abgleiche" | Gesamtbild (Kausalkette) | Ja |
| "Data Mesh loest 5 Findings gleichzeitig" | Gesamtbild (Hebelpunkt) | Ja |
| "Datenmanagement ist P1-Handlungsfeld" | Strategie (Handlungsfeld) | Ja |
| "AI-Datenvalidierung, Score 8.2" | Strategie (Massnahme) | Ja |
| "Zielbild: Datengetriebene Organisation bis 2028" | Strategie (Zielbild) | Ja |
| "Q2 2026: Pilotprojekt starten" | Roadmap | Ja |
| Interview-Transkript CEO | Daten | Ja |
| WS1-Praesentation (PDF) | Artefakte | Ja |
| "Veraenderungsbereitschaft gering" | Erkenntnisse (AI-Reifegrad) | Ja |
| "Branche: Automotive, Markt: EU" | Profil | Ja |
| "Dr. Mueller, CDO, Workshop-Teilnehmer" | Profil (Ansprechpartner) | Ja |
| "WS1 am 15.03.2026, 10:00 Uhr" | Uebersicht (Naechste Termine) | Ja |

Kein Fall landet in zwei Tabs. Jede Berater-Frage hat genau einen Ort.

---

## Migration von bisheriger Struktur

### Tabs: v2 → v3 (vorherige IA) → v3 (aktuell)

| v2 | v3 vorherig | v3 aktuell | Aenderung |
|----|-------------|-----------|-----------|
| Uebersicht | Uebersicht | **Uebersicht** | Summary-Cards aktualisiert |
| — | Profil (NEU) | **Profil** | Unveraendert |
| Erkenntnisse | Ausgangslage | **Erkenntnisse** | Rename: Ausgangslage → Erkenntnisse (beschreibt Output besser) |
| — | — | **Gesamtbild** (NEU) | ATLAS-Synthese: Kernherausforderung, Muster, Kausalketten, Hebelpunkte |
| Anwendungsfaelle | Handlungsfelder | **Strategie** | Erweitert: Zielbild + Handlungsfelder + Massnahmen + Bewertungen + Top 5 |
| Loesungen | (in Handlungsfelder) | (in Strategie) | Aufklappbar innerhalb jeder Massnahme |
| Roadmap | Roadmap | **Roadmap** | Unveraendert (Platzhalter) |
| Quellen | Daten | **Daten** | Unveraendert |
| Artefakte | Artefakte | **Artefakte** | Unveraendert |

### PanelTab Type

```typescript
// v2
type PanelTab = 'uebersicht' | 'erkenntnisse' | 'anwendungsfaelle' | 'loesungen' | 'roadmap' | 'artefakte' | 'quellen';

// v3 vorherig (2026-02-17)
type PanelTab = 'uebersicht' | 'profil' | 'ausgangslage' | 'handlungsfelder' | 'roadmap' | 'daten' | 'artefakte';

// v3 aktuell (2026-02-18)
type PanelTab = 'übersicht' | 'profil' | 'erkenntnisse' | 'gesamtbild' | 'strategie' | 'roadmap' | 'daten' | 'artefakte';
```

---

## Betroffene Dateien (Implementation Scope)

### Primaer (Tab-Struktur)
- `src/types/panel-control.ts` — PanelTab type, TAB_LABELS, panelReducer
- `src/components/results-panel.tsx` — Section type, NAV_ITEMS, Tab-Rendering, alle Section-Komponenten
- `src/components/ausgangslage-findings.tsx` — Rename zu erkenntnisse-findings oder aehnlich
- `src/components/handlungsfelder-section.tsx` — Rename/Erweitern zu strategie-section

### Sekundaer (Agent/Chat Integration)
- `src/app/api/chat/unified/route.ts` — control_panel Tool: tab enum aktualisieren
- `src/lib/agents/conversational-coordinator.ts` — System Prompt: Tab-Beispiele aktualisieren
- `src/components/app-shell.tsx` — validTabs Array aktualisieren

### Tertiaer (Neue Komponenten)
- Gesamtbild-Section (NEU): Kernherausforderung, Muster, Kausalketten, Hebelpunkte
- Strategie-Section Header (NEU): Zielbild + Top 5 Empfehlungen
