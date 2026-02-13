# Design: Results Panel v2 — Beratungsprozess-Tabs

## Status: APPROVED CONCEPT — awaiting implementation planning

## Kontext

Das bestehende Results Panel (v1) hat 8 Sidebar-Tabs mit erheblicher Redundanz:
- Pain Points, Prozesse, Opportunities als separate Tabs UND innerhalb Synthesis-Themes
- Key Findings in Uebersicht UND in Zusammenhaenge
- Top 5 als eigener Tab UND als Preview in Uebersicht
- Uebersicht dupliziert Inhalte aus 4 anderen Tabs

Ergebnis: Der Berater springt zwischen Tabs, sieht dieselben Daten mehrfach, verliert den Ueberblick.

## Design-Prinzipien

1. **Jedes Datenelement existiert an genau einem Ort** — keine Duplikation zwischen Tabs
2. **Tabs bilden den Beratungsprozess ab** — nicht die AI-Pipeline-Stages
3. **Sidebar bleibt** — bewaehrtes Pattern, direkter Zugriff, kein Drill-Down noetig
4. **Tabs wachsen organisch** — leere Tabs erscheinen ausgegraut, nicht versteckt
5. **Cross-Links verbinden Tabs** — Pain Point Badge in Use Case klickt zu Erkenntnisse-Tab

---

## Tab-Struktur (7 Tabs)

```
Sidebar:
  ──────────────
  Uebersicht        ← Berater-Cockpit
  ──────────────
  Erkenntnisse      ← Was wissen wir? (Themes + PP + Procs + Opps)
  Anwendungsfaelle   ← Was empfehlen wir? (Top 5 + alle)
  Loesungen         ← Wie sieht das konkret aus? (nach WS2)
  Roadmap           ← Wann und wie umsetzen? (nach WS3)
  ──────────────
  Artefakte         ← Was geben wir dem Kunden? (Exports)
  Quellen           ← Woher wissen wir das? (Transkripte, Docs)
```

Visuelle Gruppierung durch subtile Trennlinien:
- Gruppe 1: Uebersicht (immer oben, Einstiegspunkt)
- Gruppe 2: Inhalts-Tabs (analytische Arbeit)
- Gruppe 3: Utility-Tabs (Input/Output)

### Wann erscheinen Tabs?

| Tab | Sichtbar ab | Ausgegraut wenn |
|-----|-------------|-----------------|
| Uebersicht | Immer | Nie |
| Erkenntnisse | Immer | Keine Extraktion vorhanden |
| Anwendungsfaelle | Immer | Keine Use Cases generiert |
| Loesungen | Immer (ausgegraut) | Keine Loesungsdaten (kommt in WS2) |
| Roadmap | Immer (ausgegraut) | Keine Roadmap-Daten (kommt in WS3) |
| Artefakte | Immer (ausgegraut) | Keine exportierbaren Artefakte |
| Quellen | Immer | Keine Quellen vorhanden |

Prinzip: Alle 7 Tabs sind IMMER sichtbar, damit der Berater den Gesamtprozess sieht.
Tabs ohne Daten sind ausgegraut mit einem Einzeiler-Hinweis (z.B. "Wird in WS2 erarbeitet").

---

## Tab 1: Uebersicht

**Beantwortet:** "Wo stehen wir insgesamt mit diesem Kunden?"
**Charakter:** Visuelles Dashboard zum Scannen, NICHT zum Lesen.

### Wireframe

```
+--------------------------------------------------------------+
|                                                              |
|  Beratungsfortschritt                                        |
|  Interviews * -- WS1 o -- WS2 o -- WS3 o -- Abschluss o    |
|                                                              |
|  -- Unternehmen -----------------------------------------    |
|  Manufacturing . 12.000 MA . Muenchen                        |
|  Strategische Prioritaeten: Digitalisierung, Kosten-         |
|  reduktion, Kundenerlebnis                                   |
|                                                              |
|  -- Erkenntnisse ----------------------------------------    |
|  +------------------+ +-------------+ +-------------+        |
|  | ## Fertigung     | | ## Kunden-  | | ## Supply   |        |
|  | 5 PP . 2 Proc    | | service     | | Chain       |        |
|  | Prioritaet 1     | | 3 PP . 1 P  | | 2 PP . 1 P  |        |
|  +------------------+ +-------------+ +-------------+        |
|                                                              |
|  -- Empfehlungen ----------------------------------------    |
|  +------------------+ +-------------+ +-------------+        |
|  | #1 Predictive    | | #2 Service  | | #3 Supply   |        |
|  | Maintenance      | | Bot         | | Dashboard   |        |
|  | -40% Ausfaelle    | | -60% Tickets| | Echtzeit    |        |
|  +------------------+ +-------------+ +-------------+        |
|                                                              |
|  -- Naechster Schritt -----------------------------------    |
|  WS1 am 18.02 -- Top 5 Use Cases priorisieren               |
|  Offen: Fragebogen ausstehend                                |
|                                                              |
+--------------------------------------------------------------+
```

### Regeln

- **Erkenntnisse-Karten**: Zeigen NUR Theme-Name, Prioritaet, Anzahl PP/Procs. KEIN Text-Absatz.
  Klick fuehrt zum Erkenntnisse-Tab (nicht Expand).
- **Empfehlungen-Karten**: Zeigen NUR Use-Case-Titel und Key-Benefit. KEIN Score, KEIN Problem-Block.
  Klick fuehrt zum Anwendungsfaelle-Tab.
- **Naechster Schritt**: EIN konkreter Call-to-Action. Aus Milestone-Daten abgeleitet.
- **Beratungsfortschritt**: Kompakter Stepper mit Milestone-Status aus client_milestones.
- **Unternehmen**: Max 2 Zeilen. Ggf. aus Client-Datenbank + Onboarding-Ergebnissen.
- **KEINE Details**: Keine Expand-Buttons, keine Severity-Badges, keine Beschreibungen.
  Die Uebersicht IST NICHT die alte "Uebersicht" die alles dupliziert hat.
  Sie ist ein visuelles Cockpit mit Karten die als Einstieg in andere Tabs dienen.

### Datenquellen

- Beratungsfortschritt: `client_milestones` Tabelle
- Unternehmen: `clients` Tabelle (ggf. erweitert um Groesse, Standort, Prioritaeten)
- Erkenntnisse-Karten: `synthesis.themes` (oder Extraction-Counts als Fallback)
- Empfehlungen-Karten: `ranking.rankedUseCases.filter(isTopFive).slice(0, 3)`
- Naechster Schritt: Abgeleitet aus Milestone-Status + offene Items

---

## Tab 2: Erkenntnisse

**Beantwortet:** "Was wissen wir ueber diesen Kunden?"
**Charakter:** Die vollstaendige Diagnose. Themes als primaere Struktur.

### Zwei Modi

**Modus A: Vor der Synthese** (nur Extraktion vorhanden)
Flache Darstellung: Zusammenfassung + Pain Points + Prozesse + Opportunities als Sektionen.

**Modus B: Nach der Synthese** (Themes vorhanden)
Theme-zentrische Darstellung: Executive Brief + Key Findings + Strategische Themes (expandierbar).

### Wireframe Modus B (primaer)

```
+--------------------------------------------------------------+
|                                                              |
|  Executive Brief                                             |
|  "Siemens steht vor drei zentralen Herausforderungen..."     |
|                                                              |
|  Zentrale Erkenntnisse                                       |
|  1. Manuelle Prozesse kosten 15% Produktivitaet              |
|  2. Kundenservice hat keine Self-Service-Option              |
|  3. Lieferketten-Daten existieren, werden nicht genutzt      |
|                                                              |
|  -- Strategische Themen ---------------------------------    |
|                                                              |
|  +- [P1] Digitalisierung der Fertigung ------------ v ---+  |
|  |  "Manuelle QC und Stillstaende belasten Produktion"    |  |
|  |                                                        |  |
|  |  Pain Points              Prozesse                     |  |
|  |  ! Manuelle QC [high]     # Fertigungslinie            |  |
|  |    15% Ausschuss            Schritt 3 betroffen        |  |
|  |    Quelle: Interview 1      Quelle: Interview 1       |  |
|  |    -- Dr. Mueller           -- Dr. Mueller             |  |
|  |  ! Stillstaende [high]    # Qualitaetssicherung        |  |
|  |    12h/Monat                komplett betroffen          |  |
|  |    Quelle: Fragebogen                                  |  |
|  |                                                        |  |
|  |  Opportunities                                         |  |
|  |  * Computer Vision [high impact]                       |  |
|  |    Quelle: Interview 1 -- Dr. Mueller                  |  |
|  |                                                        |  |
|  |  So-What: Ohne Automatisierung verliert Siemens 2M/J   |  |
|  |  Empfehlung: Pilotprojekt CV-Kontrolle in Linie 3      |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- [P2] Kundenservice-Transformation ------------ > ---+   |
|  |  3 Pain Points . 1 Prozess . 2 Opportunities          |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- [P2] Supply Chain Visibility --------------- > -----+   |
|  |  2 Pain Points . 1 Prozess . 1 Opportunity             |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  -- Verbindungskarte (8) ----------------------- > -----    |
|                                                              |
+--------------------------------------------------------------+
```

### Wireframe Modus A (Fallback, vor Synthese)

```
+--------------------------------------------------------------+
|                                                              |
|  Zusammenfassung                                             |
|  "Im Interview wurde deutlich, dass Siemens vor allem..."    |
|                                                              |
|  -- Pain Points (5) ------------------------------------    |
|                                                              |
|  +- Manuelle Qualitaetskontrolle ------------- [high] --+   |
|  |  Visuelle Inspektion verursacht 15% Ausschuss         |  |
|  |  "Wir pruefen jedes Teil per Hand..."                 |  |
|  |  Quelle: Interview 1 -- Dr. Mueller                   |  |
|  +-------------------------------------------------------+  |
|  +- Ungeplante Stillstandzeiten --------------- [high] --+   |
|  |  ...                                                   |  |
|  +-------------------------------------------------------+  |
|  ...                                                         |
|                                                              |
|  -- Prozesse (3) ---------------------------------------    |
|  ...                                                         |
|                                                              |
|  -- Opportunities (2) ----------------------------------    |
|  ...                                                         |
|                                                              |
+--------------------------------------------------------------+
```

### Regeln

- **Erstes Theme auto-aufgeklappt**, Rest zugeklappt
- **Quellen-Herkunft an jedem Element**: Jeder Pain Point, Prozess, jede Opportunity zeigt
  die Quelle (Interview 1, Fragebogen, etc.) und ggf. den Gespraechspartner
- **Berater-Notizen**: Jede Karte (Theme, Pain Point, Prozess, Opportunity) hat ein Notiz-Icon.
  Klick oeffnet Inline-Editor. Notizen werden in Supabase persistiert (consultant_notes Tabelle).
  Format: `{ element_type, element_id, note_text, created_at, updated_at }`
- **Cross-Links zu Anwendungsfaelle**: Wenn ein Pain Point in Use Cases referenziert wird,
  zeige am Ende der Pain-Point-Karte: "Adressiert durch: [UC #1 Predictive Maintenance]"
  Klick navigiert zum Anwendungsfaelle-Tab und scrollt zum Use Case.
- **Severity-Badges**: Farbcodiert (red=high, amber=medium, green=low)
- **Prioritaet-Badges**: Farbcodiert (red=P1, amber=P2, blue=P3)

### Datenquellen

- Modus A: `pipeline_results.extraction` (ExtractionResult)
- Modus B: `pipeline_results.synthesis` (StrategicSynthesis) + `pipeline_results.extraction`
- Quellen-Herkunft: `client_sources` Tabelle (source_id Referenz, noch zu implementieren)
- Berater-Notizen: `consultant_notes` Tabelle (neu)

---

## Tab 3: Anwendungsfaelle

**Beantwortet:** "Was empfehlen wir dem Kunden?"
**Charakter:** Use Cases mit klarer Hierarchie — Top 5 prominent, Rest kompakt.

### Wireframe

```
+--------------------------------------------------------------+
|                                                              |
|  -- Top 5 Empfehlungen ---------------------------------    |
|                                                              |
|  +- #1 Predictive Maintenance -------------- 9.2 -------+  |
|  |                                                        |  |
|  |  Problem                                               |  |
|  |  Manuelle QC verursacht 15% Ausschuss, 2M/Jahr         |  |
|  |                                                        |  |
|  |  Loesung: Computer Vision + Anomaly Detection           |  |
|  |  Nutzen: 40% weniger Ausfallzeiten                      |  |
|  |                                                        |  |
|  |  Feasibility ########.. 8   Impact #########. 9        |  |
|  |  Complexity: Medium . Time-to-Value: 3-6 Monate        |  |
|  |                                                        |  |
|  |  Basiert auf:                                          |  |
|  |  [! Manuelle QC] [# Fertigungslinie] [* Comp.Vision]  |  |
|  |                                                        |  |
|  |  Berater-Notiz: "Budget lt. Hr. Mueller genehmigt"     |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- #2 Intelligenter Service-Bot ------------ 8.8 -------+  |
|  |  ...                                                   |  |
|  +--------------------------------------------------------+  |
|  ... #3, #4, #5                                              |
|                                                              |
|  -- Weitere Use Cases (7) ------------------------------    |
|                                                              |
|  +- #6 Rechnungsverarbeitung -------------- 6.4 --------+  |
|  |  NLP-basierte Extraktion . [! Manuelle Buchung]        |  |
|  +--------------------------------------------------------+  |
|  +- #7 ... -------------------------------------------------+  |
|  ...                                                         |
|                                                              |
+--------------------------------------------------------------+
```

### Regeln

- **Zwei Zonen**: Top 5 als volle Karten (Problem, Loesung, Bewertungsbalken, Verknuepfungen).
  Weitere Use Cases als kompakte Einzeiler (Titel, Kurzbeschreibung, Score, Verknuepfungs-Badges).
- **Cross-Links zu Erkenntnisse**: Verknuepfungs-Badges [! Manuelle QC] sind klickbar und
  navigieren zum Erkenntnisse-Tab, dort zum entsprechenden Pain Point/Prozess/Opportunity.
- **Berater-Notizen**: Wie im Erkenntnisse-Tab — Notiz-Icon an jeder Use-Case-Karte.
- **Composite Score**: Angezeigt bei allen Use Cases (Top 5 prominent, Rest als Zahl).
- **Bewertungsbalken**: NUR bei Top 5. Feasibility + Impact als horizontale Balken.
  Complexity und Time-to-Value als Text-Badges.
- **"Neu"-Indikator**: Use Cases die seit dem letzten Besuch hinzugekommen sind, erhalten
  ein "NEU"-Badge (siehe Abschnitt "Neu-Indikatoren").
- **Amber-Hervorhebung**: Top 5 behalten die bestehende Amber-Border/Background-Stilistik.

### Datenquellen

- `pipeline_results.ranking.rankedUseCases` (alle, sortiert nach Rank)
- `pipeline_results.ranking.methodology` (fuer optionale Erklaerung der Scoring-Methodik)
- Berater-Notizen: `consultant_notes` mit element_type = 'use_case'

---

## Tab 4: Loesungen

**Beantwortet:** "Wie sieht die konkrete Umsetzung aus?"
**Charakter:** Detaillierte Loesungsarchitekturen fuer ausgewaehlte Use Cases (nach WS2).

### Wireframe (mit Daten)

```
+--------------------------------------------------------------+
|                                                              |
|  Top 3 Loesungskonzepte                                      |
|                                                              |
|  +- Loesung 1: CV-basierte Qualitaetskontrolle ---------+  |
|  |                                                        |  |
|  |  Fuer: Predictive Maintenance (Use Case #1)            |  |
|  |                                                        |  |
|  |  Architektur                                           |  |
|  |  Kamera -> Edge Device -> ML-Modell -> Dashboard       |  |
|  |                                                        |  |
|  |  Technologie-Stack                                     |  |
|  |  [Azure CV] [TensorFlow] [IoT Hub] [Power BI]         |  |
|  |                                                        |  |
|  |  Aufwand: 4 Monate . Team: 3 Personen                  |  |
|  |  Kosten: ~120.000 EUR . ROI: 8 Monate                  |  |
|  |                                                        |  |
|  |  Risiken                                               |  |
|  |  - Bildqualitaet bei verschiedenen Lichtverhaeltnissen  |  |
|  |  - Integration in bestehende SPS                        |  |
|  |                                                        |  |
|  |  Quick Win                                              |  |
|  |  POC mit 1 Kamera an Linie 3, Ergebnisse in 4 Wochen  |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- Loesung 2: RAG-basierter Service-Bot ----------------+  |
|  |  ...                                                   |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- Loesung 3: Supply Chain Dashboard -------------------+  |
|  |  ...                                                   |  |
|  +--------------------------------------------------------+  |
|                                                              |
+--------------------------------------------------------------+
```

### Wireframe (ohne Daten — ausgegraut)

```
+--------------------------------------------------------------+
|                                                              |
|  Loesungen                                                   |
|                                                              |
|  Wird in Workshop 2 erarbeitet.                              |
|  Hier erscheinen konkrete Loesungsarchitekturen fuer die     |
|  ausgewaehlten Use Cases.                                    |
|                                                              |
+--------------------------------------------------------------+
```

### Regeln

- **Verknuepfung zu Use Cases**: Jede Loesung referenziert den Use Case ("Fuer: Use Case #1").
  Klickbar -> navigiert zum Anwendungsfaelle-Tab.
- **Loesungskarten-Struktur**: Architektur, Tech-Stack, Aufwand/Kosten, Risiken, Quick Win.
- **Berater-Notizen**: An jeder Loesungskarte.
- **Noch nicht implementiert**: Tab erscheint ausgegraut mit Hinweistext.
  Wird in spaeterer Phase (v2.1+) mit Loesungs-Spezialist befuellt.

### Datenquellen (Zukunft)

- Neue Tabelle: `solution_designs` (client_id, use_case_id, architecture, tech_stack, etc.)
- Wird durch einen neuen Spezialisten-Agent generiert

---

## Tab 5: Roadmap

**Beantwortet:** "Wann und wie setzen wir um?"
**Charakter:** Zeitlicher Umsetzungsplan mit Phasen und Meilensteinen (nach WS3).

### Wireframe (mit Daten)

```
+--------------------------------------------------------------+
|                                                              |
|  Umsetzungsplan 2026                                         |
|                                                              |
|  Q2 2026       Q3 2026       Q4 2026       Q1 2027          |
|  +--------+   +--------+   +--------+   +--------+          |
|  | Phase 1|   | Phase 2|   | Phase 3|   | Phase 4|          |
|  | POC QC |-->| Rollout|-->| Service|-->| Supply |          |
|  | Linie 3|   | QC alle|   | Bot    |   | Chain  |          |
|  +--------+   +--------+   +--------+   +--------+          |
|                                                              |
|  -- Phase 1: POC Qualitaetskontrolle -------------------    |
|                                                              |
|  Dauer: 8 Wochen . Start: April 2026                        |
|  Team: 1 ML Engineer, 1 Integration, 1 Fachexperte          |
|  Budget: 35.000 EUR                                          |
|                                                              |
|  Meilensteine:                                               |
|  [ ] Woche 2 -- Kamera-Setup + erste Bilder                 |
|  [ ] Woche 4 -- Modell v1 trainiert                          |
|  [ ] Woche 6 -- Integration in Linie 3                       |
|  [ ] Woche 8 -- Ergebnisauswertung + Go/No-Go               |
|                                                              |
|  Abhaengigkeiten:                                            |
|  - IT muss Netzwerkzugang an Linie 3 freigeben              |
|  - Fachbereich muss Testdaten bereitstellen                  |
|                                                              |
|  -- Phase 2: Rollout QC ----------------------- > ------    |
|  -- Phase 3: Service Bot ---------------------- > ------    |
|  -- Phase 4: Supply Chain --------------------- > ------    |
|                                                              |
+--------------------------------------------------------------+
```

### Wireframe (ohne Daten — ausgegraut)

```
+--------------------------------------------------------------+
|                                                              |
|  Roadmap                                                     |
|                                                              |
|  Wird in Workshop 3 erarbeitet.                              |
|  Hier erscheint der Umsetzungsplan mit Phasen,              |
|  Meilensteinen und Abhaengigkeiten.                          |
|                                                              |
+--------------------------------------------------------------+
```

### Regeln

- **Timeline-Visualisierung**: Horizontale Phasen-Bloecke mit Pfeilen.
- **Detail pro Phase**: Aufklappbar — Dauer, Team, Budget, Meilensteine, Abhaengigkeiten.
- **Verknuepfung zu Loesungen**: Jede Phase referenziert die zugehoerige Loesung.
- **Noch nicht implementiert**: Wird in spaeterer Phase mit Roadmap-Spezialist befuellt.

### Datenquellen (Zukunft)

- Neue Tabelle: `implementation_roadmap` (client_id, phases, milestones, dependencies, etc.)
- Wird durch einen neuen Spezialisten-Agent generiert

---

## Tab 6: Artefakte

**Beantwortet:** "Was koennen wir dem Kunden geben?"
**Charakter:** Exportierbare Deliverables, organisiert nach Workshop.

### Wireframe (mit Daten)

```
+--------------------------------------------------------------+
|                                                              |
|  -- WS1: Analyse ----------------------------------------   |
|                                                              |
|  +------------------+  +------------------+                  |
|  | Analysebericht   |  | Use Case         |                  |
|  | PDF . 12 Seiten  |  | Katalog          |                  |
|  | Erstellt 18.02   |  | PDF . 8 Seiten   |                  |
|  |                  |  | Erstellt 18.02   |                  |
|  | [Download]       |  | [Download]       |                  |
|  | [Teilen]         |  | [Teilen]         |                  |
|  +------------------+  +------------------+                  |
|                                                              |
|  -- WS2: Loesungen --------------------------------------   |
|                                                              |
|  +------------------+  +------------------+                  |
|  | Loesungskonzept  |  | Kosten-Nutzen    |                  |
|  | PDF . 15 Seiten  |  | Analyse          |                  |
|  | Erstellt 25.02   |  | XLSX . 3 Tabs    |                  |
|  |                  |  | Erstellt 25.02   |                  |
|  | [Download]       |  | [Download]       |                  |
|  | [Teilen]         |  | [Teilen]         |                  |
|  +------------------+  +------------------+                  |
|                                                              |
|  -- WS3: Roadmap ----------------------------------------   |
|                                                              |
|  +------------------+  +------------------+                  |
|  | Umsetzungsplan   |  | Executive        |                  |
|  | PDF . 20 Seiten  |  | Praesentation    |                  |
|  |                  |  | PPTX . 25 Slides |                  |
|  | [Download]       |  | [Download]       |                  |
|  | [Teilen]         |  | [Teilen]         |                  |
|  +------------------+  +------------------+                  |
|                                                              |
+--------------------------------------------------------------+
```

### Wireframe (ohne Daten — ausgegraut)

```
+--------------------------------------------------------------+
|                                                              |
|  Artefakte                                                   |
|                                                              |
|  Noch keine Artefakte vorhanden.                             |
|  Artefakte werden erstellt wenn Analyse-Ergebnisse           |
|  exportiert oder Praesentationen generiert werden.           |
|                                                              |
+--------------------------------------------------------------+
```

### Regeln

- **Organisiert nach Workshop**: WS1, WS2, WS3 als Sektionen.
- **Artefakt-Karten**: Typ-Icon, Titel, Format, Seitenanzahl, Erstelldatum.
- **Actions**: Download (lokal) + Teilen (Link generieren, spaeter).
- **Noch nicht implementiert**: Export/PDF-Generierung ist Zukunfts-Feature.
  Tab zeigt vorerst nur den Hinweistext.

### Datenquellen (Zukunft)

- Neue Tabelle: `client_artifacts` (client_id, milestone, type, file_url, metadata, etc.)

---

## Tab 7: Quellen

**Beantwortet:** "Woher wissen wir das alles?"
**Charakter:** Referenzmaterial — Transkripte, Frageboegen, hochgeladene Dokumente.

### Wireframe

```
+--------------------------------------------------------------+
|                                                              |
|  Quellen (4)                                                 |
|                                                              |
|  +- Interview 1 -- Dr. Mueller ------- [Transkript] ----+  |
|  |  2.340 Woerter . 45 Min . 12.02.2026                  |  |
|  |                                                        |  |
|  |  "Unser groesstes Problem ist die manuelle Qualitaets- |  |
|  |   kontrolle. Jedes Teil wird per Hand geprueft..."     |  |
|  |  ... 234 weitere Zeilen                                |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- Interview 2 -- Frau Schmidt ------ [Transkript] ----+  |
|  |  1.890 Woerter . 35 Min . 13.02.2026                  |  |
|  |  ...                                                   |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- Fragebogen ----------------------- [Fragebogen] -----+  |
|  |  ...                                                   |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  +- Unternehmenspraesentation --------- [Dokument] ------+  |
|  |  ...                                                   |  |
|  +--------------------------------------------------------+  |
|                                                              |
+--------------------------------------------------------------+
```

### Regeln

- **Klick klappt auf/zu**: Zeigt volle Quelle oder 6-Zeilen-Preview.
- **Typ-Badge**: Farbcodiert (Transkript=lila, Fragebogen=blau, Dokument=amber, Research=gruen).
- **Metadaten**: Wortanzahl, Zeilenanzahl, Erstelldatum.
- **Quellen-Referenz**: Wenn ein Pain Point auf diese Quelle verweist, zeige:
  "Referenziert in: 3 Pain Points, 1 Prozess" — klickbar zum Erkenntnisse-Tab.

### Datenquellen

- `client_sources` Tabelle (bestehend)

---

## Cross-Cutting Feature: Cross-Links

### Konzept

Elemente referenzieren sich gegenseitig ueber Tabs hinweg. Klick navigiert zum Ziel-Tab
und scrollt zum Element.

### Link-Typen

| Von | Nach | Darstellung |
|-----|------|-------------|
| Anwendungsfaelle -> Erkenntnisse | Badge [! Pain Point Name] klickbar | Farbiger Badge |
| Erkenntnisse -> Anwendungsfaelle | "Adressiert durch: UC #1, UC #4" am Ende der Karte | Text-Link |
| Loesungen -> Anwendungsfaelle | "Fuer: Use Case #1" oben in der Karte | Text-Link |
| Roadmap -> Loesungen | Phase referenziert Loesungs-Karte | Text-Link |
| Quellen -> Erkenntnisse | "Referenziert in: 3 PP, 1 Proc" | Text-Link |
| Uebersicht -> Alle Tabs | Karten-Klick navigiert zum jeweiligen Tab | Karten-Navigation |

### Implementierung

- `setActiveSection(targetTab)` + `scrollIntoView(elementId)` nach Tab-Wechsel
- Element-IDs: `pp-{index}`, `proc-{index}`, `uc-{id}`, `theme-{index}`, `source-{id}`
- Optional: URL-Hash fuer Deep-Links (`/clients/[id]#erkenntnisse/pp-2`)

---

## Cross-Cutting Feature: "Neu seit letztem Besuch"-Indikatoren

### Konzept

Der Berater sieht sofort, was sich seit seinem letzten Besuch geaendert hat.

### Implementierung

**Tab-Level**: Badge mit Anzahl neuer Elemente am Sidebar-Tab.
```
Erkenntnisse (3 neu)
Anwendungsfaelle (2 neu)
```

**Element-Level**: "NEU"-Badge an einzelnen Karten die seit dem letzten Besuch hinzukamen.
```
+- Lieferverzoegerungen ---- NEU ---------- [med] --+
|  ...                                               |
+----------------------------------------------------+
```

### Tracking

- `last_viewed_at` Timestamp pro Tab pro Client (neue Tabelle oder Client-Metadata)
- Bei Tab-Oeffnung: Vergleiche `element.created_at > last_viewed_at`
- Bei Tab-Verlassen: Update `last_viewed_at = NOW()`
- Alternativ (einfacher): `last_viewed_at` pro Client gesamt (nicht pro Tab).
  Alle Elemente neuer als dieser Timestamp bekommen "NEU"-Badge.

### Datenquelle

- Option A: Feld `last_viewed_at` in `clients` Tabelle (einfach, pro Client)
- Option B: Neue Tabelle `client_view_tracking` mit `{ client_id, tab, last_viewed_at }` (pro Tab)
- Empfehlung: Start mit Option A, spaeter auf B erweitern wenn noetig.

---

## Cross-Cutting Feature: Berater-Notizen

### Konzept

Der Berater kann an jedem Element (Pain Point, Use Case, Theme, Loesung) eigene Notizen
hinterlegen. Notizen sind NUR fuer den Berater sichtbar, nicht fuer den Kunden.

### UI-Pattern

```
+- #1 Predictive Maintenance -------------------------+
|  ...                                                 |
|                                                      |
|  [Notiz-Icon] Berater-Notiz:                        |
|  "Budget lt. Hr. Mueller bereits genehmigt.          |
|   Termin mit IT-Leiter am 20.02 fuer POC-Planung."  |
|  Hinzugefuegt: 18.02.2026                            |
+------------------------------------------------------+
```

- **Notiz-Icon**: Kleines Stift-Icon rechts oben an jeder Karte. Klick oeffnet Inline-Editor.
- **Inline-Editor**: Textarea die sich oeffnet, Auto-Save nach 2s Inaktivitaet.
- **Anzeige**: Wenn Notiz vorhanden, wird sie direkt unter dem Element-Content angezeigt
  (nicht versteckt hinter einem Expand).
- **Kein Notiz vorhanden**: Icon ist ausgegraut, kein Platz reserviert.

### Datenmodell

```sql
CREATE TABLE consultant_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  element_type TEXT NOT NULL,    -- 'pain_point', 'process', 'opportunity', 'theme', 'use_case', 'solution'
  element_index INT NOT NULL,    -- Index/Position des Elements (oder UUID wenn verfuegbar)
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_consultant_notes_client ON consultant_notes(client_id);
CREATE INDEX idx_consultant_notes_element ON consultant_notes(client_id, element_type, element_index);
```

### API

- `GET /api/clients/[id]/notes` — Alle Notizen fuer einen Client
- `PUT /api/clients/[id]/notes` — Notiz erstellen/aktualisieren (Upsert auf client_id + element_type + element_index)
- `DELETE /api/clients/[id]/notes/[noteId]` — Notiz loeschen

---

## Cross-Cutting Feature: Quellen-Herkunft

### Konzept

Jeder Pain Point, Prozess und jede Opportunity zeigt, aus welcher Quelle sie stammt.

### Darstellung

```
! Manuelle Qualitaetskontrolle [high]
Visuelle Inspektion verursacht 15% Ausschuss
"Wir pruefen jedes Teil per Hand..."
Quelle: Interview 1 -- Dr. Mueller          <- Quellen-Referenz
```

### Implementierung

Aktuell enthaelt `ExtractionResult` keine Source-Referenz. Aenderungen:

1. **Extractor-Prompt anpassen**: Spezialist soll pro Pain Point/Prozess/Opportunity angeben,
   aus welchem Abschnitt des Transkripts die Information stammt.
2. **Types erweitern**: `PainPoint`, `Process`, `Opportunity` bekommen optionales Feld `sourceRef`:
   ```typescript
   sourceRef?: {
     sourceName: string;    // "Interview 1 -- Dr. Mueller"
     sourceId?: string;     // UUID der client_sources Zeile (wenn zuordenbar)
   }
   ```
3. **UI**: Wenn `sourceRef` vorhanden, wird es als letzte Zeile der Karte angezeigt.
   Wenn die `sourceId` vorhanden ist, ist der Text klickbar und navigiert zum Quellen-Tab.

### Prioritaet

Medium — erfordert Prompt-Anpassung UND Type-Erweiterung. Kann in einer spaeterer Iteration
kommen, nachdem die Tab-Struktur steht.

---

## Uebersicht als visuelles Dashboard

### Konzept

Die Uebersicht nutzt **Karten statt Listen** fuer die Erkenntnisse und Empfehlungen.
So ist der Inhalt in 2-3 Sekunden visuell erfassbar statt gelesen werden zu muessen.

### Layout-Pattern

```
Erkenntnisse (Karten-Grid, max 3 Spalten):
+------------------+ +-------------+ +-------------+
| ## Fertigung     | | ## Kunden-  | | ## Supply   |
| 5 PP . 2 Proc   | | service     | | Chain       |
| Prioritaet 1     | | 3 PP . 1 P  | | 2 PP . 1 P  |
+------------------+ +-------------+ +-------------+

Empfehlungen (Karten-Grid, max 3 Spalten):
+------------------+ +-------------+ +-------------+
| #1 Predictive    | | #2 Service  | | #3 Supply   |
| Maintenance      | | Bot         | | Dashboard   |
| -40% Ausfaelle    | | -60% Tickets| | Echtzeit    |
+------------------+ +-------------+ +-------------+
```

### Regeln

- **Max 3 Karten pro Reihe**: Responsive — auf schmalem Bildschirm 2 oder 1 Spalte.
- **Karten sind klickbar**: Navigieren zum entsprechenden Tab.
- **Farb-Coding Erkenntnisse**: Prioritaet bestimmt die obere Border-Farbe
  (P1=rot, P2=amber, P3=blau).
- **Kein Text-Absatz**: Nur Titel + Key-Metrik + Prioritaet/Benefit.
  Wer mehr will, klickt in den Tab.

---

## Implementierungs-Reihenfolge

### Phase A: Tab-Struktur + Erkenntnisse + Anwendungsfaelle (jetzt umsetzbar)

1. Sidebar von 8 auf 7 Tabs umbauen (neue Benennung + Gruppierung)
2. Uebersicht-Tab neu implementieren (Karten-Dashboard)
3. Erkenntnisse-Tab: Bestehende Synthesis + Extraction Sections konsolidieren
4. Anwendungsfaelle-Tab: Bestehende UseCaseCard + Top 5 zusammenfuehren
5. Quellen-Tab: Bestehend, minimal anpassen
6. Loesungen/Roadmap/Artefakte: Ausgegraut mit Platzhalter-Text

### Phase B: Cross-Links (nach Tab-Struktur)

7. Element-IDs vergeben
8. Cross-Link Navigation implementieren (Tab-Wechsel + Scroll)
9. Verknuepfungs-Badges klickbar machen

### Phase C: Berater-Notizen + Neu-Indikatoren (iterativ)

10. consultant_notes Tabelle + API
11. Notiz-UI an Karten
12. last_viewed_at Tracking + NEU-Badges

### Phase D: Quellen-Herkunft (erfordert Prompt-Aenderung)

13. Types erweitern (sourceRef)
14. Extractor-Prompt anpassen
15. Quellen-Referenz in UI anzeigen

---

## Abgrenzung zum alten Design

| Altes Panel (8 Sidebar-Tabs) | Neues Panel (7 Sidebar-Tabs) |
|-------------------------------|-------------------------------|
| Uebersicht dupliziert alles | Uebersicht ist Karten-Dashboard + Vision-Absatz, dupliziert NICHTS |
| PP, Procs, Opps als 3 separate Tabs | Innerhalb Erkenntnisse-Tab (Handlungsfelder oder Flat) |
| Zusammenhaenge als eigener Tab | IST der Erkenntnisse-Tab |
| "Strategische Themen" als Bezeichnung | "Handlungsfelder" — aktiv statt beobachtend |
| Kein roter Faden zwischen Tabs | Handlungsfeld-Badges verbinden Erkenntnisse ↔ Anwendungsfaelle |
| Top 5 als eigener Tab | Prominenter Bereich im Anwendungsfaelle-Tab |
| Keine Cross-Links | Klickbare Verknuepfungen zwischen allen Tabs |
| Keine Berater-Notizen | Notizen an jedem Element |
| Keine Aenderungs-Tracking | "Neu"-Badges an Tabs und Elementen |
| Keine Quellen-Herkunft | Source-Referenz an jedem Insight |
| Keine Artefakte/Export | Dedizierter Artefakte-Tab |
| Kein Loesungs-/Roadmap-Tab | Vorbereitet fuer WS2/WS3 |

---

## Ergaenzung: Roter Faden durch Handlungsfelder (aus Brainstorm 2026-02-12)

### Kontext

In einer Brainstorm-Session wurde die Frage diskutiert, ob ein zusaetzlicher "Zielbild"- oder
"Strategie"-Tab noetig ist, um den strategischen roten Faden zwischen Erkenntnissen und
Anwendungsfaellen herzustellen.

**Ergebnis:** Kein neuer Tab noetig. Der rote Faden entsteht durch drei kleine Aenderungen
an den bestehenden Tabs. Ein eigener Zielbild-Tab wuerde Inhalte aus Erkenntnisse und
Anwendungsfaelle nur umformulieren und gegen das Prinzip "Jedes Datenelement an genau einem Ort"
verstossen. Unser Bottom-Up-Ansatz (Interviews → Erkenntnisse → Use Cases) bedeutet,
dass das "Zielbild" sich implizit aus den Use Cases ergibt — es braucht keinen eigenen Raum.

### Aenderung 1: "Strategische Themen" → "Handlungsfelder" (Erkenntnisse-Tab)

**Was:** Umbenennung in allen Labels und Ueberschriften.

- "Strategische Themen" → "Handlungsfelder"
- "Strategisches Thema" → "Handlungsfeld" (Singular)

**Warum:** "Thema" klingt beobachtend/akademisch. "Handlungsfeld" ist aktiv und impliziert
"hier muessen wir handeln." Die Synthese gruppiert Pain Points und Prozesse nicht thematisch —
sie identifiziert Bereiche in denen gehandelt werden muss. Das sind Handlungsfelder, keine Themen.

**Betroffene Stellen:**
- Erkenntnisse-Tab: Section-Header "Strategische Themen" → "Handlungsfelder"
- Uebersicht-Tab: Erkenntnisse-Karten zeigen Handlungsfeld-Namen
- `StrategicTheme` Type: Ggf. umbenennen zu `ActionField` / `Handlungsfeld` (optional, intern)
- Synthese-Prompt: "strategische Themen" → "Handlungsfelder" in der Prompt-Formulierung

### Aenderung 2: Vision-Absatz in Uebersicht-Tab

**Was:** Ein kurzer narrativer Absatz zwischen Beratungsfortschritt und Erkenntnisse-Karten.

**Wireframe:**
```
+--------------------------------------------------------------+
|  Beratungsfortschritt                                        |
|  Interviews * -- WS1 o -- WS2 o -- WS3 o -- Abschluss o    |
|                                                              |
|  -- Vision -------------------------------------------------|
|  "Basierend auf unserer Analyse empfehlen wir Siemens,      |
|   drei Handlungsfelder mit KI zu transformieren:             |
|   Fertigung automatisieren, Kundenservice entlasten,         |
|   Lieferkette transparenter machen."                         |
|                                                              |
|  -- Erkenntnisse -------------------------------------------|
|  [Karten wie gehabt]                                        |
+--------------------------------------------------------------+
```

**Datenquelle:** `synthesis.executiveBrief` (bereits vorhanden) oder ein neues Feld
`synthesis.visionStatement` das die Synthese zusaetzlich generiert.

**Empfehlung:** Zunachst `executiveBrief` wiederverwenden. Wenn sich zeigt, dass der
Executive Brief zu diagnostisch ist (zu viel "was ist"), kann spaeter ein separates
Vision-Feld ergaenzt werden das staerker zukunftsgerichtet formuliert ("was wird moeglich").

### Aenderung 3: Handlungsfeld-Badge an Use Cases (Anwendungsfaelle-Tab)

**Was:** Jeder Use Case zeigt ein Badge mit dem zugehoerigen Handlungsfeld.

**Wireframe:**
```
+- #1 Predictive Maintenance -------------- 9.2 -------+
|                                                        |
|  [Handlungsfeld: Intelligente Fertigung →]            |
|                                                        |
|  Problem                                               |
|  Manuelle QC verursacht 15% Ausschuss                  |
|  ...                                                   |
+--------------------------------------------------------+
```

**Badge-Design:** `bg-violet-500/10 text-violet-400 border-violet-500/30` —
eigene Farbe (violett) um Handlungsfeld-Badges von Pain-Point-Badges (rot),
Prozess-Badges (blau) und Opportunity-Badges (gruen) zu unterscheiden.

**Klickbar:** Navigiert zum Erkenntnisse-Tab und scrollt zum entsprechenden Handlungsfeld.

**Zuordnung:** Basiert auf der bestehenden Synthese — ein Use Case gehoert zum Handlungsfeld,
dessen Pain Points / Prozesse er adressiert. Die Zuordnung kann ueber die `sourcePainPoints`
und `sourceProcesses` des Use Cases zu den Theme-PainPoints der Synthese gemappt werden.

### Zusammenfassung

Der rote Faden durch das Panel entsteht durch konsequente Benennung:

```
Erkenntnisse:       Handlungsfeld "Fertigung" → 5 PP, 2 Proc, 1 Opp
Uebersicht:         Vision-Absatz referenziert die Handlungsfelder
Anwendungsfaelle:   UC #1 → Badge [Handlungsfeld: Fertigung]
```

Ohne zusaetzlichen Tab, ohne zusaetzlichen Pipeline-Schritt, ohne Komplexitaet.

---

*Design erstellt: 2026-02-12*
*Basiert auf UX-Review-Session mit iterativem Feedback*
*Ergaenzt: 2026-02-12 — Brainstorm "Roter Faden / Zielbild / Handlungsfelder"*
