# Requirements: Strategische Einordnung & ATLAS Agent — v3 FINAL

> **Status**: APPROVED (2026-02-18, Business Panel Consensus 7/7)
> **Version**: v3 final (nach 3 Iterationsrunden mit Business Panel)
> **Scope**: ATLAS Agent + Gesamtbild-Datenmodell + UI-Struktur + VEGA-Integration
> **Abhaengigkeiten**: IA v3 (APPROVED), Agent Architecture v3 (APPROVED)
> **Erweitert**: `MULTI-AGENT-ARCHITECTURE-v3.md` (4 → 5 Agents)

---

## Motivation

### Das Problem

Der aktuelle Beratungsprozess hat eine **intellektuelle Luecke** zwischen Verstehen und Gestalten:

```
Erkenntnisse (30+ Findings)  ──── ?????? ────  Strategie (Handlungsfelder + Massnahmen)
```

Ohne strategische Einordnung produziert das System eine **Liste guter Ideen** statt einer **kohaerenten Strategie**.
Die Handlungsfelder sind nicht begruendet — es fehlt die Antwort auf "Warum gerade DIESE Felder?"

### Die Loesung

Eine **strategische Einordnungsschicht** (Gesamtbild) zwischen Erkenntnisse und Strategie, umgesetzt durch
den Agenten **ATLAS** (der Synthesizer).

```
SCOUT (Analyst)          ATLAS (Synthesizer)        SPARK (Ideengeber)
Findings per Dimension → Strategische Einordnung →  Massnahmen per Feld
                         + VEGA Research-Daten       PRISM (Bewerter)
                         = Gesamtbild                Bewertung & Ranking
```

### Referenz: Business Panel Konsens

Die Gesamtbild-Struktur wurde in 3 Runden mit einem Business Panel aus 7 Experten-Frameworks validiert:
- **Rumelt** (Good Strategy): Diagnose als IST-SOLL-Gap, nicht nur Zustandsbeschreibung
- **Collins** (Good to Great): Staerken-Perspektive neben Defiziten, vollstaendiges Bild
- **Porter** (Competitive Strategy): Externe Marktperspektive zwingend erforderlich
- **Meadows** (Systems Thinking): Feedback-Loops statt nur linearer Kausalketten
- **Doumont** (Structured Communication): 5-Abschnitt-Struktur, erzaehlbar in 5 Minuten
- **Christensen** (Disruption Theory): Aspiration/Ziel als Referenzpunkt fuer Herausforderungen
- **Taleb** (Antifragility): Risiken differenziert betrachten

---

## Kern-Designentscheidungen

### E1: Ergebnisse vs. Zwischenschritte

**Prinzip**: Nur ERGEBNISSE werden als eigene Entitaeten gespeichert und prominent angezeigt.
Zwischenschritte (wie ATLAS dorthin kam) werden als aufklappbare Metadaten an den Ergebnissen gespeichert.

**Lackmus-Test** pro Element — 3 Fragen:
1. Referenziert der Strategie-Tab dieses Element?
2. Zeigt der Berater es dem Kunden?
3. Braucht SPARK es als Input?

Wenn mindestens 2x JA → ERGEBNIS. Sonst → Zwischenschritt/Metadaten.

### E2: Kein SWOT

Staerken/Schwaechen und Chancen/Risiken werden NICHT als 4 separate Sektionen dargestellt (das waere SWOT).
Stattdessen:
- **Ausgangslage (intern)** = Staerken + Schwaechen gemischt, mit Markierung
- **Markt & Umfeld (extern)** = Chancen + Risiken gemischt, mit Markierung

### E3: Kernherausforderungen als IST-SOLL-Gap

Kernherausforderungen benennen nicht nur den Ist-Zustand ("Daten fragmentiert"), sondern den
**Gap zwischen Ambition und Realitaet** ("Fragmentierte Datenlandschaft verhindert das Ziel der
datengetriebenen Organisation bis 2028").

### E4: Kausalketten = aufklappbare Begruendungen

Kausalketten sind keine eigenstaendige Sektion, sondern aufklappbare Begruendungen an:
- Kernherausforderungen (warum ist das eine Herausforderung?)
- Spannungsfeldern (warum blockiert das?)
- Hebelpunkten (warum ist das ein Hebel?)

### E5: Opportunity Clusters → Strategie-Tab

Opportunity Clusters (Handlungsfelder) gehoeren in den **Strategie-Tab**, nicht ins Gesamtbild.
Gesamtbild = Analyse (Was ist los?). Strategie = Empfehlung (Was tun?).
ATLAS generiert sie weiterhin, aber sie werden im Strategie-Tab angezeigt und gespeichert.

### E6: VEGA-Research vollstaendig an ATLAS uebergeben

ATLAS bekommt alle 7 VEGA-Research-Dimensionen (nicht nur die Summary):
- companyProfile, industryAnalysis, competitiveLandscape
- technologyDigitalization, regulatoryEnvironment
- strategicChallenges, aiReadinessPotential

---

## Gesamtbild-Struktur (5 Abschnitte)

### Uebersicht der Abschnitte

```
Abschnitt            Frage                        Charakter
─────────────────────────────────────────────────────────────────
ZUSAMMENFASSUNG      Was ist die Geschichte?       narrativ
IST-ZUSTAND          Wo stehen wir?               bewertend
DYNAMIK              Was blockiert?                analytisch
HANDLUNGSOPTIONEN    Wo ansetzen?                  richtungsweisend
LUECKEN              Was wissen wir nicht?         transparent
```

### 1. ZUSAMMENFASSUNG — Narratives Lagebild

| Aspekt | Detail |
|--------|--------|
| **Was** | 3-5 Absaetze Fliesstext (Executive Briefing) |
| **Quellen** | Verwebt Profil + Erkenntnisse + VEGA-Research + strategische Ziele |
| **Stil** | Wie ein Senior-Partner einem Kollegen briefed |
| **Nutzen** | Kann 1:1 in Workshop-Deck uebernommen werden |
| **Downstream** | Kurzversion wird im Uebersicht-Tab referenziert |

**Inhalt des Narrativs**:
- Absatz 1: Wer ist das Unternehmen und was will es? (Profil + Ziele)
- Absatz 2: Was zeigen die Befunde? (Kernherausforderungen + Staerken)
- Absatz 3: Wie steht das Unternehmen im Marktkontext? (VEGA-Research)
- Absatz 4: Welche Spannungen blockieren Fortschritt? (Spannungsfelder)
- Absatz 5: Wo liegen die groessten Hebel? (Hebelpunkte, narrativ eingebettet)

### 2. IST-ZUSTAND — Wo stehen wir?

#### 2a. Kernherausforderungen (1-3)

**Plural**: Es gibt selten EINE einzige Herausforderung — typisch sind 1-3, die zusammen das Bild ergeben.

**Format pro Herausforderung**:
- Statement als IST-SOLL-Gap: "X verhindert das Ziel Y"
- Elaboration: 2-3 Absaetze warum das eine Kernherausforderung ist
- Belege: Finding-IDs
- Aufklappbar: Kausalkette(n) die diese Herausforderung begruenden

**Traceability**: Jede Kernherausforderung begruendet downstream:
Kernherausforderung → Spannungsfelder → Hebelpunkte → (spaeter) Handlungsfelder in Strategie

**Downstream-Nutzung**:
- Uebersicht-Tab: Prominent angezeigt
- Strategie-Tab: Jedes Handlungsfeld referenziert welche Kernherausforderung(en) es adressiert
- SPARK: Bekommt Kernherausforderungen als Kontext fuer Massnahmen-Generierung

#### 2b. Ausgangslage intern (Staerken + Schwaechen gemischt)

**Kein SWOT**: Staerken und Schwaechen werden in EINER Sektion gemischt dargestellt, mit Markierung.

**Format**:
- 3-5 Staerken (markiert mit Staerke-Indikator)
- 3-5 Schwaechen (markiert mit Schwaeche-Indikator)
- Jeder Punkt belegt durch Finding-IDs
- Jeder Punkt ist spezifisch fuer KI-Transformation (nicht generisch)

**Beispiele**:
- Staerke: "Hohe Veraenderungsbereitschaft (Organisation Level 4)" — belegt durch Findings #X, #Y
- Schwaeche: "Kein zentrales Data Team, Daten-Governance nicht existent" — belegt durch Findings #Z

**Downstream-Nutzung**:
- SPARK: Staerken = Was ist verfuegbar/machbar. Schwaechen = Was muss gefixt werden.
- Berater: Positive Eroeffnung gegenueber Kunde moeglich ("Sie bringen bereits mit: ...")

#### 2c. Reifegradprofil (5 Dimensionen x Level 1-5)

**Was**: Aggregierte Bewertung ueber die 5 Reifegrad-Dimensionen aus den Erkenntnissen.

**Format pro Dimension**:
- Dimension (strategie, prozesse, daten, technologie, organisation)
- Level 1-5 (gemaess bestehender REIFEGRAD_SCALE: Einstieg → Aufbau → Etabliert → Integriert → Transformativ)
- Kurzbegruendung: 1 Satz warum dieses Level
- Optional: Branchenbenchmark aus VEGA-Research (z.B. "Branchenschnitt: Level 3")

**Herleitung der Levels (Offener Punkt 1 — geloest)**:
ATLAS leitet die Levels aus den Findings AB — nicht willkuerlich, sondern nach klaren Regeln:
- Schritt 1: Findings pro Dimension zaehlen und nach Severity/Confidence gewichten
- Schritt 2: Bestehende `DimensionSummary` pruefen (dort gibt es bereits ein `reifegrad`-Feld, falls SCOUT es gesetzt hat)
- Schritt 3: Falls kein DimensionSummary-Level vorhanden, leitet ATLAS selbst ab anhand der REIFEGRAD_SCALE-Definitionen
- Schritt 4: VEGA-Research als Benchmark einbeziehen (z.B. `aiReadinessPotential.maturityLevel`)
- Schritt 5: Bei weniger als 3 Findings fuer eine Dimension → Confidence "low", Level mit Vorbehalt

**Downstream-Nutzung**:
- SPARK: Level bestimmt Komplexitaet der Empfehlungen (bei Daten Level 1 → keine ML-Pipelines empfehlen)
- UI: Spider/Radar-Visualisierung oder Balkendiagramm
- Berater: Sofort visuell greifbar fuer Kunden

#### 2d. Markt & Umfeld (Chancen + Risiken gemischt, extern)

**Hier fliesst VEGA-Research vollstaendig ein.** Das war der groesste Mangel der v1-Struktur.

**Quellen** (VEGA-Dimensionen → Markt & Umfeld):

| VEGA-Dimension | Was ATLAS daraus macht |
|---|---|
| `industryAnalysis` | Markttrends, Wachstumstreiber → Chancen |
| `competitiveLandscape` | Wettbewerber, Marktposition → Chancen + Risiken |
| `regulatoryEnvironment` | Regulierung, Compliance → Risiken + Rahmenbedingungen |
| `strategicChallenges` | Disruption-Risiken → Risiken |
| `aiReadinessPotential` | Branchen-KI-Benchmarks → Chancen + Reifegradprofil-Benchmark |
| `technologyDigitalization` | Branchen-Digitalisierung → Benchmark |
| `companyProfile` | Groesse, Umsatz → Kontext |

**Format**:
- 2-4 Chancen (markiert mit Chance-Indikator)
- 2-4 Risiken (markiert mit Risiko-Indikator)
- Jeder Punkt referenziert VEGA-Dimension als Quelle
- Jeder Punkt ist spezifisch fuer KI-Kontext

**Beispiele**:
- Chance: "Branche im Umbruch — Early Mover Advantage moeglich" (Quelle: VEGA industryAnalysis)
- Risiko: "Wettbewerber X investiert massiv in Data Platform" (Quelle: VEGA competitiveLandscape)
- Risiko: "EU AI Act koennte Use Cases im Kerngeschaeft einschraenken" (Quelle: VEGA regulatoryEnvironment)

### 3. DYNAMIK — Was blockiert?

#### Strategische Spannungsfelder (2-4)

**Was**: Die fundamentalen Dilemmata, die aufgeloest werden muessen, damit Fortschritt moeglich ist.

**Format pro Spannungsfeld**:
- Titel als Gegensatzpaar: "X ↔ Y"
- Beschreibung: Was diese Spannung bedeutet (2-3 Saetze)
- Warum blockierend: Was passiert, wenn die Spannung nicht aufgeloest wird
- Aufklappbar: Kausalkette/Loop die diese Spannung begruendet
- Belege: Finding-IDs
- Referenz: Welche Kernherausforderung(en) diese Spannung verschaerft

**Unterschied zu "Patterns" (v1)**:
- v1: 3-7 Patterns verschiedener Typen (Korrelation, Spannung, Widerspruch, Verstaerkend)
- v3: 2-4 FUNDAMENTALE Spannungen — nur die die wirklich blockieren
- Fokussierter, weniger aber wichtiger

### 4. HANDLUNGSOPTIONEN — Wo ansetzen?

#### Strategische Hebelpunkte (3-6)

**Was**: Interventionspunkte mit Multiplikator-Wirkung — wo EIN Eingriff MEHRERE Probleme loest.

**Format pro Hebelpunkt**:
- Titel: Klarer Name der Intervention
- Beschreibung: Warum dies ein Hebelpunkt ist (2-3 Saetze)
- Multiplikator-Effekt: Welche Kettenreaktion ausgeloest wird
- Machbarkeit: hoch / mittel / niedrig
- Adressiert: Welche Kernherausforderung(en) — **Traceability!** (Offener Punkt 2 — geloest)
- Loest: Anzahl und IDs der adressierten Findings
- Aufklappbar: Begruendungskette (Kausalkette oder Loop)

**Traceability-Kette (Offener Punkt 2 — geloest)**:
```
Kernherausforderung 1 ←── begruendet durch ──→ Spannungsfeld A
     ↓                                              ↓
Hebelpunkt X ────── adressiert ──────→ Kernherausforderung 1
     ↓
(spaeter) Handlungsfeld im Strategie-Tab
```

Jeder Hebelpunkt hat ein Feld `addresses_challenge_indices: number[]` (Index in Kernherausforderungen-Array),
das die Verbindung nach oben herstellt. Jedes Handlungsfeld im Strategie-Tab referenziert spaeter
welche Hebelpunkte es umsetzt.

### 5. LUECKEN & UNSICHERHEITEN — Was wissen wir nicht?

**Erweitert gegenueber v1**: Nicht nur "Datenluecken", sondern Luecken ueber ALLE Dimensionen.

**3 Luecken-Typen**:

| Luecken-Typ | Dimensionen | Beispiel |
|-------------|-------------|---------|
| **Erkenntnisse-Luecken** | 8 Ausgangslage-Dimensionen | "Technologie: nur 2 Findings, keine IT-Interviews" |
| **Profil-Luecken** | 7 VEGA-Research-Dimensionen | "Wettbewerb: keine direkten Vergleichsdaten" |
| **Perspektiven-Luecken** | Stakeholder-Ebenen | "Nur Management befragt, operative Ebene fehlt" |

**Format pro Luecke**:
- Dimension/Perspektive die betroffen ist
- Was konkret fehlt
- Empfehlung wie die Luecke geschlossen werden kann
- Status: offen / geschlossen

**Downstream-Nutzung**:
- SPARK: Weiss, was NICHT zu empfehlen ist (mangels Datenbasis)
- Berater: Sieht sofort, welche naechsten Schritte noetig sind (Interview mit IT, Fragebogen X)
- Confidence-Berechnung: Mehr Luecken → niedrigere Confidence

---

## Kausalketten als aufklappbare Begruendungen

Kausalketten sind **Reasoning-Artefakte** — sie zeigen WIE ATLAS zu den Ergebnissen kam.

### Speicherung

Kausalketten werden als **JSONB** auf den Elementen gespeichert, die sie begruenden:

```typescript
interface ReasoningChain {
  steps: string[];        // ["Fehlende Datenstrategie", "Datensilos", "Manuelle Abgleiche", "40h/Woche"]
  is_loop: boolean;       // true = letzter Schritt fuehrt zurueck zum ersten
  loop_type?: 'vicious' | 'virtuous';  // Teufelskreis oder Aufwaertsspirale
  affected_finding_ids: string[];
  impact_scope: 'einzelbereich' | 'abteilungsuebergreifend' | 'unternehmensweit';
}
```

### Anzeige in der UI

- **Standardansicht**: Ergebnis-Card zeigt nur Titel + Beschreibung
- **Aufgeklappt**: Kausalkette wird als Pfeilkette sichtbar
- **Loop-Markierung**: Wenn `is_loop = true`, wird die Kette als Kreis dargestellt
  - Linear: `A → B → C → D`
  - Teufelskreis: `A → B → C → D ↩ A`
  - Aufwaertsspirale: `A → B → C → D ↻ A`

### Keine eigene DB-Tabelle

Gegenueber v1 (eigene `causal_chains`-Tabelle) werden Kausalketten jetzt als JSONB-Array
auf den referenzierenden Elementen gespeichert:
- `strategic_overviews.core_challenges[].reasoning_chains` (JSONB)
- `strategic_tensions.reasoning_chains` (JSONB)
- `leverage_points.reasoning_chains` (JSONB)

---

## Opportunity Clusters → Strategie-Tab (Offener Punkt 3 — geloest)

### Entscheidung

ATLAS generiert Opportunity Clusters weiterhin als Teil seines Outputs (sie entstehen natuerlich
aus der Synthese von Hebelpunkten + Mustern). ABER:

- **Gespeichert**: In einer Tabelle `opportunity_clusters` die dem **Strategie-Tab** zugeordnet ist
- **Angezeigt**: Im Strategie-Tab als Handlungsfeld-Huellen (noch ohne Massnahmen)
- **NICHT angezeigt**: Im Gesamtbild-Tab

### Warum ATLAS und nicht SPARK?

ATLAS generiert die Clusters, weil:
1. Die Cluster-Bildung ist SYNTHESE (Hebelpunkte + Muster gruppieren) — das ist ATLAS-Arbeit
2. SPARK generiert spaeter MASSNAHMEN INNERHALB der Cluster — das ist SPARK-Arbeit
3. Die Cluster bilden die Bruecke: Gesamtbild-Output → Strategie-Input

### Ablauf

```
ATLAS laeuft → produziert Gesamtbild + Opportunity Clusters
                        ↓                        ↓
                Gesamtbild-Tab             Strategie-Tab
                (5 Abschnitte)         (Handlungsfeld-Huellen)
                                               ↓
                                    SPARK laeuft → Massnahmen pro Feld
                                               ↓
                                    PRISM laeuft → Bewertungen
```

---

## Agent: ATLAS (Strategische Synthese)

### Identitaet

| Aspekt | Detail |
|--------|--------|
| **Agent-ID** | `strategist` |
| **Name** | ATLAS |
| **Rolle** | Strategische Synthese & Einordnung |
| **Avatar-Konzept** | Weltkarte / Netzwerk (wie in Agent Transparency definiert) |
| **Faehigkeits-Badges** | `Strategische Einordnung` `Mustererkennung` `Hebelpunkte` `Synthese` |
| **Modell** | Claude Sonnet 4.5 (Forced Tool Use, kein Extended Thinking — API-Constraint) |

### Input — ERWEITERT gegenueber v1

ATLAS benoetigt als Eingabe:

1. **Alle Findings** der Erkenntnisse (aus `findings`-Tabelle)
   - Inkl. Dimension, Severity, Confidence, Tags, Citations
   - Inkl. Dimension Summaries (falls vorhanden, inkl. bestehender Reifegrad-Levels)
2. **VEGA-Research — VOLLSTAENDIG** (alle 7 Dimensionen, nicht nur Summary)
   - `companyProfile`: Groesse, Umsatz, Gruendung → Kontext
   - `industryAnalysis`: Markttrends, Wachstumstreiber → Chancen
   - `competitiveLandscape`: Wettbewerber, Marktposition → Chancen + Risiken
   - `technologyDigitalization`: Branchen-Digitalisierung → Benchmark
   - `regulatoryEnvironment`: Regulierung, Compliance → Risiken
   - `strategicChallenges`: Disruption-Risiken → Risiken + Kernherausforderungen
   - `aiReadinessPotential`: KI-Benchmarks → Reifegradprofil-Benchmark + Chancen
3. **Client-Profil**
   - Name, Branche, Strategische Ziele (fuer IST-SOLL-Gap-Formulierung)
4. **Quellen-Uebersicht**
   - Welche Quellen analysiert, welche Perspektiven (Stakeholder-Levels) vertreten

### Denkleistung (was ATLAS tut — Reasoning-Schritte)

ATLAS arbeitet intern in diesen Schritten (werden NICHT als eigene Outputs gespeichert):

1. **Cross-dimensionale Mustererkennung**: Findings aus verschiedenen Dimensionen verbinden
2. **Spannungs- und Widerspruchsanalyse**: Wo will die Organisation X, tut aber Y?
3. **Ursache-Wirkungs-Analyse**: Was ist Symptom, was ist Ursache? Loops erkennen.
4. **Staerken-Identifikation**: Was funktioniert bereits? Was kann genutzt werden?
5. **Marktkontext-Integration**: VEGA-Daten auf interne Befunde beziehen
6. **Reifegrad-Ableitung**: Level 1-5 pro Dimension bestimmen
7. **Hebelpunkt-Identifikation**: Wo hat EIN Eingriff den groessten Multiplikator-Effekt?
8. **Opportunity Clustering**: Verwandte Hebelpunkte + Befunde zu Handlungsfeldern gruppieren
9. **Narrativ-Synthese**: Alles zu einer kohaerenten Geschichte verweben

### Output: AtlasOverviewResult v3

```typescript
interface AtlasOverviewResultV3 {
  // ── 1. ZUSAMMENFASSUNG ──
  narrative: string;  // 3-5 Absaetze Fliesstext

  // ── 2. IST-ZUSTAND ──
  core_challenges: {
    statement: string;           // IST-SOLL-Gap in einem Satz
    elaboration: string;         // 2-3 Absaetze
    supporting_finding_ids: string[];
    reasoning_chains: ReasoningChain[];  // Aufklappbare Begruendung
  }[];  // 1-3 Kernherausforderungen

  internal_assessment: {
    title: string;
    description: string;
    type: 'strength' | 'weakness';
    finding_ids: string[];
  }[];  // 3-5 Staerken + 3-5 Schwaechen gemischt

  maturity_profile: {
    dimension: 'strategie' | 'prozesse' | 'daten' | 'technologie' | 'organisation';
    level: 1 | 2 | 3 | 4 | 5;
    rationale: string;           // 1 Satz Begruendung
    benchmark?: string;          // Optional: Branchenschnitt aus VEGA
    finding_ids: string[];       // Belege
  }[];  // Genau 5 (eine pro Reifegrad-Dimension)

  market_context: {
    title: string;
    description: string;
    type: 'opportunity' | 'risk';
    vega_dimension: string;      // Welche VEGA-Dimension die Quelle ist
  }[];  // 2-4 Chancen + 2-4 Risiken gemischt

  // ── 3. DYNAMIK ──
  strategic_tensions: {
    title: string;               // Gegensatzpaar: "X ↔ Y"
    description: string;         // Was diese Spannung bedeutet
    why_blocking: string;        // Was passiert wenn nicht aufgeloest
    addresses_challenge_indices: number[];  // Welche Kernherausforderung(en)
    finding_ids: string[];
    reasoning_chains: ReasoningChain[];
  }[];  // 2-4 fundamentale Spannungen

  // ── 4. HANDLUNGSOPTIONEN ──
  leverage_points: {
    title: string;
    description: string;
    multiplier_effect: string;
    feasibility: 'hoch' | 'mittel' | 'niedrig';
    addresses_challenge_indices: number[];  // Traceability nach oben
    addresses_finding_ids: string[];
    reasoning_chains: ReasoningChain[];
  }[];  // 3-6 Hebelpunkte

  // ── 5. LUECKEN ──
  knowledge_gaps: {
    gap_type: 'erkenntnisse' | 'profil' | 'perspektive';
    dimension: string;           // Erkenntnisse-Dim, VEGA-Dim, oder Stakeholder-Level
    gap_description: string;
    recommendation: string;      // Wie schliessen?
  }[];

  // ── META ──
  confidence: 'high' | 'medium' | 'low';
  methodology_note: string;

  // ── FUER STRATEGIE-TAB (nicht im Gesamtbild angezeigt) ──
  opportunity_clusters: {
    title: string;
    executive_summary: string;
    so_what: string;
    priority: 'P1' | 'P2' | 'P3';
    related_leverage_point_indices: number[];
    related_finding_ids: string[];
    suggested_measure_types: ('ai_use_case' | 'enabler' | 'organisational')[];
  }[];  // 3-6 Handlungsfelder
}

interface ReasoningChain {
  steps: string[];               // Sequenzielle Schritte
  is_loop: boolean;              // Fuehrt zurueck zum Anfang?
  loop_type?: 'vicious' | 'virtuous';
  affected_finding_ids: string[];
  impact_scope: 'einzelbereich' | 'abteilungsuebergreifend' | 'unternehmensweit';
}
```

---

## Datenmodell v3

### Ueberblick — weniger Tabellen, fokussierter

v1 hatte 6 Tabellen. v3 hat **4 Tabellen** (Ergebnisse) + JSONB fuer Reasoning:

```
clients (1) ─── (1) strategic_overviews ──── (N) strategic_tensions
                         │                    (N) leverage_points
                         │                    (N) knowledge_gaps
                         │
                         └── JSONB: narrative, core_challenges[], internal_assessment[],
                                    maturity_profile[], market_context[], methodology_note

                         └── (N) opportunity_clusters  → gehoert zum Strategie-Tab
```

**Entfernt gegenueber v1**:
- `diagnostic_patterns` → aufgegangen in `strategic_tensions` (fokussierter)
- `causal_chains` → aufgegangen in JSONB `reasoning_chains` auf den Ergebnis-Entitaeten

### Tabelle: `strategic_overviews` (Haupttabelle)

```sql
CREATE TABLE strategic_overviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,

  -- 1. Zusammenfassung
  narrative TEXT NOT NULL,

  -- 2. Ist-Zustand (als JSONB — flexible Struktur)
  core_challenges JSONB NOT NULL DEFAULT '[]',
  -- Array of: { statement, elaboration, supporting_finding_ids[], reasoning_chains[] }

  internal_assessment JSONB NOT NULL DEFAULT '[]',
  -- Array of: { title, description, type: 'strength'|'weakness', finding_ids[] }

  maturity_profile JSONB NOT NULL DEFAULT '[]',
  -- Array of: { dimension, level, rationale, benchmark?, finding_ids[] }

  market_context JSONB NOT NULL DEFAULT '[]',
  -- Array of: { title, description, type: 'opportunity'|'risk', vega_dimension }

  -- Meta
  confidence TEXT NOT NULL DEFAULT 'medium'
    CHECK (confidence IN ('high', 'medium', 'low')),
  methodology_note TEXT,

  -- Agent tracking
  created_by TEXT NOT NULL DEFAULT 'agent:atlas',
  updated_by TEXT NOT NULL DEFAULT 'agent:atlas',
  version INT NOT NULL DEFAULT 1,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(client_id)  -- One active overview per client
);
```

### Tabelle: `strategic_tensions`

```sql
CREATE TABLE strategic_tensions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  overview_id UUID NOT NULL REFERENCES strategic_overviews(id) ON DELETE CASCADE,

  title TEXT NOT NULL,                   -- "Innovationswille ↔ Governance-Starre"
  description TEXT NOT NULL,
  why_blocking TEXT NOT NULL,
  addresses_challenge_indices INT[] NOT NULL DEFAULT '{}',
  finding_ids UUID[] NOT NULL DEFAULT '{}',
  reasoning_chains JSONB NOT NULL DEFAULT '[]',
  sort_order INT NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Tabelle: `leverage_points`

```sql
CREATE TABLE leverage_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  overview_id UUID NOT NULL REFERENCES strategic_overviews(id) ON DELETE CASCADE,

  title TEXT NOT NULL,
  description TEXT NOT NULL,
  multiplier_effect TEXT NOT NULL,
  feasibility TEXT NOT NULL CHECK (feasibility IN ('hoch', 'mittel', 'niedrig')),
  addresses_challenge_indices INT[] NOT NULL DEFAULT '{}',
  addresses_finding_ids UUID[] NOT NULL DEFAULT '{}',
  reasoning_chains JSONB NOT NULL DEFAULT '[]',
  sort_order INT NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Tabelle: `knowledge_gaps`

```sql
CREATE TABLE knowledge_gaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  overview_id UUID NOT NULL REFERENCES strategic_overviews(id) ON DELETE CASCADE,

  gap_type TEXT NOT NULL CHECK (gap_type IN ('erkenntnisse', 'profil', 'perspektive')),
  dimension TEXT NOT NULL,
  gap_description TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT false,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Tabelle: `opportunity_clusters` (Strategie-Tab, NICHT Gesamtbild)

```sql
CREATE TABLE opportunity_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  overview_id UUID NOT NULL REFERENCES strategic_overviews(id) ON DELETE CASCADE,

  title TEXT NOT NULL,
  executive_summary TEXT NOT NULL,
  so_what TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('P1', 'P2', 'P3')),
  related_leverage_point_ids UUID[] NOT NULL DEFAULT '{}',
  related_finding_ids UUID[] NOT NULL DEFAULT '{}',
  suggested_measure_types TEXT[] NOT NULL DEFAULT '{}',
  sort_order INT NOT NULL DEFAULT 0,

  -- Berater can edit
  consultant_note TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'merged')),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## UI-Integration

### Gesamtbild-Tab (5 Abschnitte)

```
┌──────────────────────────────────────────────────────────┐
│  GESAMTBILD — Strategische Einordnung                    │
│                                                          │
│  ═══ ZUSAMMENFASSUNG ═══                                 │
│  [Narratives Lagebild: 3-5 Absaetze]                     │
│                                                          │
│  ═══ IST-ZUSTAND ═══                                     │
│  Kernherausforderungen (1-3 Cards, aufklappbar)          │
│  Ausgangslage intern (Staerken/Schwaechen gemischt)      │
│  Reifegradprofil (5 Balken/Radar mit Levels)             │
│  Markt & Umfeld (Chancen/Risiken gemischt)               │
│                                                          │
│  ═══ DYNAMIK ═══                                         │
│  Spannungsfelder (2-4 Cards, aufklappbar)                │
│                                                          │
│  ═══ HANDLUNGSOPTIONEN ═══                               │
│  Hebelpunkte (3-6 Cards, aufklappbar)                    │
│                                                          │
│  ═══ LUECKEN ═══                                         │
│  Wissenslcken nach Typ gegliedert                        │
│                                                          │
│  ─── Methodik (klein, collapsed) ───                     │
│  Methodology Note                                        │
└──────────────────────────────────────────────────────────┘
```

### Uebersicht-Tab: Kernherausforderungen prominent

```
┌──────────────────────────────────────────────────────────┐
│  KERNHERAUSFORDERUNGEN                                   │
│                                                          │
│  1. "Fragmentierte Datenlandschaft verhindert das Ziel   │
│     der datengetriebenen Organisation bis 2028"          │
│  2. "Governance-Strukturen bremsen die vorhandene        │
│     Innovationskraft aus"                                │
│                                                          │
│  Confidence: Mittel | 66 Findings, 4 Quellen             │
│  → Zum Gesamtbild                                        │
└──────────────────────────────────────────────────────────┘
```

### Strategie-Tab: Opportunity Clusters als Handlungsfelder

Opportunity Clusters erscheinen im Strategie-Tab als Handlungsfeld-Huellen:
1. Nach ATLAS: Huellen mit Executive Summary + "Warum dieses Feld?"
2. Nach SPARK: Massnahmen innerhalb der Felder
3. Nach PRISM: Bewertungen und Rankings

---

## Funktionale Anforderungen

### F1: ATLAS Agent

- **F1.1**: ATLAS in `agent-registry.ts` registriert
- **F1.2**: Pipeline-Modus mit Forced Tool Use (kein Extended Thinking — API-Constraint)
- **F1.3**: Conversational-Modus fuer Diskussion mit Berater
- **F1.4**: ATLAS bekommt VOLLSTAENDIGE VEGA-Research-Daten (alle 7 Dimensionen)
- **F1.5**: ATLAS bekommt strategische Ziele aus Client-Profil (fuer IST-SOLL-Gap)
- **F1.6**: ATLAS bekommt bestehende DimensionSummary-Levels (fuer Reifegradprofil)

### F2: Gesamtbild-Erstellung

- **F2.1**: ATLAS produziert alle 5 Abschnitte des Gesamtbilds
- **F2.2**: Narratives Lagebild integriert Profil + Erkenntnisse + VEGA-Research
- **F2.3**: Kernherausforderungen als IST-SOLL-Gap formuliert
- **F2.4**: Ausgangslage intern: Staerken UND Schwaechen, belegt durch Findings
- **F2.5**: Reifegradprofil: 5 Dimensionen x Level 1-5, mit Begruendung und optionalem Benchmark
- **F2.6**: Markt & Umfeld: Chancen und Risiken aus VEGA-Research
- **F2.7**: Spannungsfelder: 2-4 fundamentale Dilemmata mit Blockade-Erklaerung
- **F2.8**: Hebelpunkte: 3-6 Interventionen mit Multiplikator-Effekt und Traceability
- **F2.9**: Luecken: 3 Typen (Erkenntnisse, Profil, Perspektiven)
- **F2.10**: Opportunity Clusters: 3-6, gespeichert fuer Strategie-Tab

### F3: Kausalketten als Reasoning

- **F3.1**: Kausalketten werden als JSONB auf Kernherausforderungen, Spannungsfeldern und Hebelpunkten gespeichert
- **F3.2**: Kausalketten koennen linear ODER Loop sein (`is_loop` Flag)
- **F3.3**: Loop-Typ: `vicious` (Teufelskreis) oder `virtuous` (Aufwaertsspirale)
- **F3.4**: UI zeigt Kausalketten aufklappbar mit visueller Loop-Markierung

### F4: Gesamtbild-Aktualisierung

- **F4.1**: Wenn neue Findings hinzukommen, kann ATLAS das Gesamtbild aktualisieren
- **F4.2**: ATLAS erhaelt das bisherige Gesamtbild als Kontext
- **F4.3**: Versionsnummer wird inkrementiert
- **F4.4**: UI zeigt "Gesamtbild aktualisiert — basierend auf X neuen Findings"

### F5: Berater-Interaktion

- **F5.1**: Berater kann Kernherausforderungen im Chat schaerfen
- **F5.2**: Berater kann Opportunity Clusters im Strategie-Tab editieren
- **F5.3**: Berater kann `consultant_note` an Clusters anfuegen
- **F5.4**: Aenderungen werden als `updated_by: 'berater'` gespeichert

### F6: UI-Anzeige

- **F6.1**: Gesamtbild-Tab zeigt alle 5 Abschnitte
- **F6.2**: Uebersicht-Tab zeigt Kernherausforderungen prominent
- **F6.3**: Strategie-Tab zeigt Opportunity Clusters als Handlungsfelder
- **F6.4**: Kausalketten aufklappbar mit Loop-Visualisierung
- **F6.5**: Reifegradprofil als Balken oder Radar visualisiert
- **F6.6**: Vor Gesamtbild: Platzhalter mit Empfehlung
- **F6.7**: Dark Atelier Theme konsistent

### F7: ORION-Integration

- **F7.1**: ORION erkennt wann ein Gesamtbild sinnvoll ist
- **F7.2**: `run_strategic_overview` Tool verfuegbar wenn genug Findings
- **F7.3**: ORION schlaegt Gesamtbild proaktiv vor nach SCOUT-Analyse mehrerer Quellen
- **F7.4**: ORION kann Berater fragen ob Gesamtbild aktualisiert werden soll

---

## Nicht-funktionale Anforderungen

- **NF1**: Gesamtbild-Erstellung dauert max. 90 Sekunden
- **NF2**: Tabellen haben keine RLS (Auth deferred)
- **NF3**: Finding-Referenzen sind UUID-Arrays (keine Join-Tabellen)
- **NF4**: Dark Atelier Theme konsistent
- **NF5**: JSONB fuer flexible Strukturen (core_challenges, internal_assessment, etc.)

---

## User Stories

| # | Als... | moechte ich... | damit... |
|---|--------|---------------|----------|
| US1 | Berater | ein narratives Lagebild sehen das die Geschichte erzaehlt | ich in 3 Minuten den Kunden briefen kann |
| US2 | Berater | 1-3 Kernherausforderungen als IST-SOLL-Gap sehen | ich sofort verstehe was das Unternehmen blockiert |
| US3 | Berater | Staerken UND Schwaechen nebeneinander sehen | ich ein vollstaendiges Bild habe, nicht nur Defizite |
| US4 | Berater | ein Reifegradprofil mit 5 Dimensionen sehen | ich auf einen Blick die Staerke/Schwaeche-Verteilung erkenne |
| US5 | Berater | Chancen und Risiken aus dem Marktkontext sehen | die Einordnung nicht nur intern, sondern auch extern fundiert ist |
| US6 | Berater | 2-4 strategische Spannungsfelder identifiziert bekommen | ich weiss welche Dilemmata aufgeloest werden muessen |
| US7 | Berater | strategische Hebelpunkte mit Multiplikator-Effekt sehen | ich weiss wo eine Massnahme den groessten Effekt hat |
| US8 | Berater | Kausalketten aufklappen koennen | ich die Herleitung nachvollziehen kann wenn ich tiefer einsteige |
| US9 | Berater | Wissenslucken nach Typ gegliedert sehen | ich gezielt fehlende Quellen beschaffen kann |
| US10 | Berater | mit ATLAS im Chat die Einordnung diskutieren | mein Expertenwissen einfliessen kann |

---

## Akzeptanzkriterien

- [ ] ATLAS produziert alle 5 Abschnitte des Gesamtbilds
- [ ] Narratives Lagebild integriert Profil + Erkenntnisse + VEGA-Research
- [ ] Kernherausforderungen als IST-SOLL-Gap (nicht nur Zustandsbeschreibung)
- [ ] Staerken UND Schwaechen in einer Sektion
- [ ] Reifegradprofil mit 5 Dimensionen x Level 1-5
- [ ] Markt & Umfeld aus VEGA-Research (nicht nur Summary)
- [ ] Spannungsfelder als fundamentale Dilemmata (nicht nur Pattern-Liste)
- [ ] Hebelpunkte mit Traceability zu Kernherausforderungen
- [ ] Kausalketten aufklappbar mit Loop-Markierung
- [ ] Wissenslucken: 3 Typen (Erkenntnisse + Profil + Perspektiven)
- [ ] Opportunity Clusters im Strategie-Tab (nicht Gesamtbild)
- [ ] ATLAS bekommt vollstaendige VEGA-Research-Daten
- [ ] Gesamtbild in Uebersicht-Tab referenziert
- [ ] Dark Atelier Theme konsistent

---

## Abgrenzung (Out of Scope)

- SPARK (Massnahmen-Generierung) — separates Requirement wenn ATLAS steht
- PRISM (Bewertung) — separates Requirement wenn SPARK steht
- Roadmap-Generierung — separates Requirement (Workshop 3)
- Pipeline-Modi (Step-by-Step, Automatisch, Begleitet) — separates Feature
- Berater-Auth und RLS — weiterhin deferred
- Live-Streaming der Gesamtbild-Erstellung (wird als Ganzes geliefert)
- Automatische Re-Analyse bei jedem neuen Finding (nur auf Anfrage)

---

## Implementierungs-Reihenfolge (Empfehlung)

### Phase A: Datenmodell + ATLAS Output v3
1. DB-Migration: 4 Tabellen (strategic_overviews, strategic_tensions, leverage_points, knowledge_gaps) + opportunity_clusters
2. TypeScript-Types aktualisieren (AtlasOverviewResultV3, ReasoningChain)
3. ATLAS System-Prompt + Tool-Schema aktualisieren (v3 Struktur)
4. ATLAS Input erweitern: Vollstaendige VEGA-Research-Daten + DimensionSummaries + Client-Ziele

### Phase B: ATLAS Execution + Persistence
5. `runStrategicOverview` aktualisieren (v3 Output)
6. `saveStrategicOverview` aktualisieren (v3 DB-Schema)
7. API-Route aktualisieren (`/api/clients/[id]/strategic-overview`)
8. ORION-Tool `run_strategic_overview` aktualisieren

### Phase C: UI — Gesamtbild-Tab
9. Gesamtbild-Section komplett neu (5 Abschnitte)
10. Aufklappbare Kausalketten-Komponente
11. Reifegradprofil-Visualisierung (Balken oder Radar)
12. Staerken/Schwaechen gemischte Darstellung

### Phase D: UI — Tab-Integration
13. Uebersicht-Tab: Kernherausforderungen-Card
14. Strategie-Tab: Opportunity Clusters als Handlungsfeld-Huellen
15. Luecken-Anzeige mit Empfehlungen

---

*Erstellt: 2026-02-18*
*Aktualisiert: 2026-02-18 (v3 final nach Business Panel)*
*Naechster Schritt: Implementation Phase A (Datenmodell + Types)*
