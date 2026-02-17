# Requirements: Finding-Facetten (Erkennungs-Metadaten)

> **Status**: DRAFT — Brainstorm-Ergebnis 2026-02-17
> **Ausloeser**: Berater moechte bei mehreren Interviews sofort erkennen, welche Abteilung betroffen ist — nicht nur wer es gesagt hat
> **Scope**: Ausgangslage-Tab + Uebersichts-Tab

---

## Problem Statement

Der Berater fuehrt Interviews mit verschiedenen Abteilungen. Die bestehende Ausgangslage zeigt Findings gruppiert nach **Dimensionen** (Strategie, Prozesse, Daten, etc.), aber es fehlt die Antwort auf:

- **"Welche Abteilung betrifft diese Erkenntnis?"** (nicht: wer hat es gesagt)
- **"Welcher Geschaeftsprozess ist betroffen?"**
- **"Auf welcher Stakeholder-Ebene ist das relevant?"**
- **"Aus wie vielen Quellen wird das bestaetigt?"**

Beispiel: Hr. Weber (Finanzen) sagt "Die Produktion liefert falsche Stueckzahlen" — Speaker-Abteilung = Finanzen, **betroffene Abteilung = Produktion + Finanzen**.

---

## Konzept: 4 Finding-Facetten

Jedes Finding erhaelt zusaetzliche Metadaten ("Facetten"), die SCOUT automatisch beim Extrahieren mitliefert:

### Facette 1: Betroffene Abteilung(en) — `affected_departments`

| Eigenschaft | Wert |
|------------|------|
| Typ | `string[]` (Array, 0-n Eintraege) |
| Quelle | SCOUT erkennt dynamisch aus Interview-Kontext |
| Beispiele | `["Finanzen", "IT"]`, `["Marketing"]`, `["Unternehmensweit"]` |
| Sonderfaelle | Abteilungsuebergreifend → `["Unternehmensweit"]`; 3+ Abteilungen → "Querschnittsthema"-Badge |
| Editierbar | Spaeter (v1 = read-only) |

**Wichtig**: "Betroffene Abteilung" ≠ "Speaker-Abteilung". Ein CEO (Geschaeftsfuehrung) kann ueber Probleme in der Produktion sprechen. SCOUT muss den INHALT des Findings analysieren, nicht den Sprecher.

### Facette 2: Betroffene Prozesse — `affected_processes`

| Eigenschaft | Wert |
|------------|------|
| Typ | `string[]` (Array, 0-n Eintraege) |
| Quelle | SCOUT erkennt dynamisch |
| Beispiele | `["Monatsabschluss"]`, `["Auftragserfassung", "Rechnungspruefung"]`, `[]` |
| Leer erlaubt | Ja — nicht jedes Finding bezieht sich auf einen konkreten Prozess |

### Facette 3: Stakeholder-Ebene — `stakeholder_level`

| Eigenschaft | Wert |
|------------|------|
| Typ | `'operativ' \| 'management' \| 'c-level' \| 'querschnitt'` |
| Quelle | SCOUT kategorisiert basierend auf Inhalt |
| Bedeutung | Auf welcher Ebene ist das Finding relevant? |
| Beispiel | "40h/Woche manuelle Dateneingabe" → `operativ`; "Digitalisierungsstrategie fehlt" → `c-level` |

### Facette 4: Quellen-Abdeckung — `source_count` (berechnet)

| Eigenschaft | Wert |
|------------|------|
| Typ | `number` (berechnet, kein LLM noetig) |
| Berechnung | Anzahl unique `source_id`s in den Citations eines Findings |
| Anzeige | "Bestaetigt aus 3 Quellen" Badge |
| Mehrwert | Findings die aus mehreren Interviews bestaetigt werden = hoehere Relevanz |

---

## Functional Requirements

### FR-1: SCOUT Extraction erweitern

SCOUT liefert pro Finding zusaetzlich:
- `affected_departments: string[]`
- `affected_processes: string[]`
- `stakeholder_level: 'operativ' | 'management' | 'c-level' | 'querschnitt'`

Die Quellen-Abdeckung (`source_count`) wird NICHT von SCOUT geliefert, sondern berechnet.

### FR-2: Datenbank-Schema erweitern

Die `ausgangslage_findings` Tabelle erhaelt neue Spalten:
- `affected_departments text[]`
- `affected_processes text[]`
- `stakeholder_level text`

### FR-3: Filter-Leiste im Ausgangslage-Tab

- Horizontal scrollbare Filter-Chips ueber den Dimensionen
- Dynamisch generiert aus den tatsaechlich erkannten Abteilungen aller Findings
- Klick auf Chip = zeigt NUR Findings die diese Abteilung betreffen (ueber alle Dimensionen)
- "Alle" Chip immer sichtbar (reset)
- Mehrfach-Filter moeglich? → Spaeter entscheiden, v1 = Einzel-Filter

### FR-4: Facetten-Badges an Findings

Jedes Finding zeigt neben den bestehenden Badges (severity, confidence, status) auch:
- **Abteilungs-Badges**: Farbige kleine Tags (z.B. `IT` `Marketing`)
- **Prozess-Badge**: Wenn vorhanden (z.B. `Monatsabschluss`)
- **Quellen-Badge**: "3 Quellen" (nur wenn > 1)
- **Stakeholder-Indikator**: Dezent, z.B. kleines Icon oder Label

### FR-5: Mini-Statistik im Uebersichts-Tab

Auf dem Dashboard/Uebersichts-Tab eine kompakte Darstellung:
- Top betroffene Abteilungen mit Finding-Anzahl (z.B. "IT: 12, Finanzen: 8, Marketing: 5")
- Darstellungsform: Horizontal bar oder einfache Liste (Design-Entscheidung spaeter)

### FR-6: Quellen-Abdeckung berechnen

- Pro Finding: Zaehle unique `source_id` Werte aus den Citations
- Findings mit hoher Quellen-Abdeckung (3+) erhalten visuellen Indikator

---

## Non-Functional Requirements

### NFR-1: Konsistenz der Abteilungsnamen

SCOUT erkennt Abteilungen dynamisch — das kann zu Inkonsistenzen fuehren ("IT" vs "IT-Abteilung" vs "Informationstechnologie"). Akzeptabler Trade-off fuer v1. Spaeter: Berater kann normalisieren/zusammenfuehren (Editierbarkeit).

### NFR-2: Keine zusaetzliche Latenz

Die 3 neuen Facetten werden im selben SCOUT-Aufruf mitextrahiert (kein separater LLM-Call). Quellen-Abdeckung wird berechnet (kein LLM noetig).

### NFR-3: Rueckwaertskompatibilitaet

Bestehende Findings ohne Facetten zeigen leere Badges. Kein Breaking Change fuer existierende Daten.

---

## Out of Scope (v1)

- ❌ Luecken-Erkennung ("Welche Abteilungen fehlen noch?") → Spaeter
- ❌ Editierbarkeit der Facetten durch Berater → Spaeter
- ❌ Separate "Abteilungs-Ansicht" (eigene Gruppierung) → Nicht geplant, Filter reicht
- ❌ Vordefinierte Abteilungslisten pro Client → Spaeter, v1 = dynamisch

---

## User Stories

### US-1: Abteilungs-Erkennung auf einen Blick
> Als Berater moechte ich bei jedem Finding sofort sehen, welche Abteilung(en) betroffen sind, damit ich nach einem zweiten Interview schnell erkennen kann, was neu dazugekommen ist.

**Akzeptanzkriterien:**
- Jedes Finding zeigt farbige Abteilungs-Badges
- Abteilungsuebergreifende Findings zeigen "Querschnittsthema" oder die betroffenen Abteilungen

### US-2: Nach Abteilung filtern
> Als Berater moechte ich die Findings nach Abteilung filtern koennen, damit ich schnell alle Erkenntnisse sehe, die z.B. nur die IT betreffen.

**Akzeptanzkriterien:**
- Filter-Leiste ueber den Dimensionen mit dynamischen Abteilungs-Chips
- Klick filtert alle Dimensions-Accordions (zeigt nur passende Findings)
- "Alle" resettet den Filter

### US-3: Betroffene Prozesse erkennen
> Als Berater moechte ich sehen, welche Geschaeftsprozesse von einem Finding betroffen sind, damit ich Prozess-uebergreifende Muster erkennen kann.

**Akzeptanzkriterien:**
- Findings zeigen Prozess-Badges wenn vorhanden
- Leere Prozesse sind ok (nicht jedes Finding hat einen Prozessbezug)

### US-4: Stakeholder-Relevanz einschaetzen
> Als Berater moechte ich wissen, auf welcher Ebene ein Finding relevant ist (operativ/management/c-level), damit ich meine Workshop-Praesentationen zielgruppengerecht aufbauen kann.

**Akzeptanzkriterien:**
- Jedes Finding zeigt einen Stakeholder-Level-Indikator
- Vier Stufen: operativ, management, c-level, querschnitt

### US-5: Quellen-Abdeckung sehen
> Als Berater moechte ich sehen, aus wie vielen verschiedenen Quellen ein Finding bestaetigt wird, damit ich die Zuverlaessigkeit einschaetzen kann.

**Akzeptanzkriterien:**
- Badge "X Quellen" an Findings mit Citations aus mehreren Sources
- Nur sichtbar wenn source_count > 1

### US-6: Abteilungs-Statistik im Ueberblick
> Als Berater moechte ich auf der Uebersicht sehen, welche Abteilungen am meisten betroffen sind, damit ich die Schwerpunkte auf einen Blick erfasse.

**Akzeptanzkriterien:**
- Mini-Statistik im Uebersichts-Tab
- Zeigt Abteilungen sortiert nach Finding-Anzahl

---

## Open Questions

1. **Farb-Schema fuer Abteilungs-Badges**: Sollen Abteilungen feste Farben bekommen oder reicht ein einheitlicher Stil?
2. **Filter-Kombination**: Soll man Abteilung + Dimension kombiniert filtern koennen?
3. **Prozess-Erkennung Qualitaet**: Wie gut wird SCOUT Prozesse erkennen? Braucht eventuell Beispiele im Prompt.

---

## Next Steps

1. `/sc:design` — Technisches Design (Schema, SCOUT-Prompt, UI-Komponenten)
2. Implementation (inkrementell):
   a. Schema-Migration + ExtractedFinding-Typ erweitern
   b. SCOUT-Prompt anpassen (Facetten extrahieren)
   c. Facetten-Badges an Findings
   d. Filter-Leiste
   e. Uebersichts-Statistik
