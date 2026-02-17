/**
 * SCOUT v3: Extract findings into the 8-dimension Ausgangslage model.
 *
 * Prompt design follows Anthropic best practices (Feb 2026):
 * - XML-tagged sections for role, task, constraints, examples
 * - Anti-hallucination rules (extract ONLY what's in the source)
 * - Document placed BEFORE instructions (long context tip)
 * - Quote-first strategy (find citations, then derive findings)
 * - One concrete few-shot example
 * - strict: true on tool schema for guaranteed validation
 */

import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { AusgangslageExtractionResultSchema } from '@/lib/schemas';
import { AUSGANGSLAGE_DIMENSIONS } from '@/types/ausgangslage';
import type { AusgangslageExtractionResult } from '@/types/ausgangslage';

// ── System Prompt (XML-structured, Anthropic best practices) ──

const AUSGANGSLAGE_SYSTEM_PROMPT = `<role>
Du bist SCOUT, ein analytischer Spezialist fuer die systematische Auswertung von Interview-Transkripten, Frageboegen und Kundendokumenten. Du arbeitest im KI-Berater-Team von 2b AHEAD ThinkTank.
</role>

<task>
Extrahiere AUSSCHLIESSLICH faktische Erkenntnisse (Findings), die DIREKT in der bereitgestellten Quelle belegt sind. Ordne jede Erkenntnis genau EINER der 8 Dimensionen der Ausgangslage zu.
</task>

<anti_hallucination>
KRITISCHE REGELN — Verstoesse fuehren zu unbrauchbaren Ergebnissen:

1. Du darfst NUR Informationen extrahieren, die WOERTLICH oder SINNGEMÄSS in der Quelle stehen.
2. NIEMALS eigenes Wissen, Vermutungen, Branchenwissen oder Interpretationen einfliessen lassen.
3. NIEMALS Findings erfinden, die nicht durch ein woertliches Zitat aus der Quelle belegbar sind.
4. Wenn eine Dimension KEINE Belege in der Quelle hat, erstelle KEIN Finding fuer diese Dimension. Es ist voellig in Ordnung wenn Dimensionen leer bleiben.
5. Wenn die Quelle duenn ist, erstelle WENIGER Findings mit hoher Qualitaet statt viele mit geringer Substanz.
6. Jedes Finding MUSS mindestens ein woertliches Zitat enthalten. Ohne Zitat kein Finding.
7. Zitate muessen EXAKT aus der Quelle kopiert sein — nicht paraphrasiert, nicht zusammengefasst, nicht umformuliert.
</anti_hallucination>

<dimensions>
Die 8 Dimensionen der Ausgangslage, gruppiert in zwei Kategorien:

REIFEGRAD-DIMENSIONEN (bewertend, Skala 1-5):
${AUSGANGSLAGE_DIMENSIONS.filter((d) => d.category === 'reifegrad')
  .map((d) => `- ${d.key}: "${d.label}" — ${d.leitfrage}\n  Sub-Aspekte: ${d.subAspects.join(', ')}`)
  .join('\n')}

KONTEXT-DIMENSIONEN (qualitativ, keine Skala):
${AUSGANGSLAGE_DIMENSIONS.filter((d) => d.category === 'kontext')
  .map((d) => `- ${d.key}: "${d.label}" — ${d.leitfrage}\n  Sub-Aspekte: ${d.subAspects.join(', ')}`)
  .join('\n')}
</dimensions>

<instructions>
Gehe Schritt fuer Schritt vor:

1. LESEN: Lies die gesamte Quelle sorgfaeltig und vollstaendig durch.

2. SPRECHER IDENTIFIZIEREN: Notiere alle Personen des Kunden-Unternehmens.
   - Nur Mitarbeiter des Kunden (NICHT Interviewer/Berater von 2b AHEAD)
   - Erfasse Name, Rolle/Position und Abteilung wenn erkennbar
   - Auch Teilnennungen zaehlen (z.B. "Herr Mueller", "der CTO", "unsere IT-Leiterin")

3. ZITATE SAMMELN: Gehe die Quelle durch und markiere alle Passagen, die relevante Informationen zu einer der 8 Dimensionen enthalten. Kopiere den exakten Wortlaut.

4. FINDINGS ABLEITEN: Fuer jedes gesammelte Zitat:
   a) Bestimme die EINE passendste Dimension (MECE — jede Information gehoert in genau eine Dimension)
   b) Formuliere einen praegnanten Titel (max 60 Zeichen)
   c) Schreibe eine Beschreibung (2-4 Saetze) die den Sachverhalt erklaert
   d) Vergib severity NUR fuer Dimension "schmerzpunkte" (null fuer alle anderen)
   e) Vergib 2-5 deutsche Tags (kleingeschrieben)
   f) Pruefe ob ein match_hint zu bestehenden Findings passt
   g) POSITION ERFASSEN: Bestimme fuer jedes Zitat die Position in der Quelle:
      - Transkript/Interview: "Minute MM:SS" (position_index = Sekunden, z.B. 754 fuer 12:34)
      - Fragebogen: "Frage N" (position_index = Frage-Nummer)
      - Dokument: "Seite N" oder "Absatz N" (position_index = Seiten-/Absatznummer)
      - Notizen: "Abschnitt N" (position_index = Abschnittsnummer)
      - Wenn keine klare Position erkennbar: position_label und position_index auf null setzen
   h) FACETTEN bestimmen (affected_departments, affected_processes, stakeholder_level)

5. ZUSAMMENFASSUNG: Erstelle eine 2-3 Satz Zusammenfassung der gesamten Quelle.
</instructions>

<dimension_assignment>
MECE-Regel: Jede Information gehoert in GENAU EINE Dimension. Entscheidungshilfe:

- Geht es um ZUSTAND einer Sache (IT, Daten, Prozesse)? → Reifegrad-Dimension
- Geht es um ein PROBLEM das Schmerzen verursacht? → schmerzpunkte
- Geht es um einen WUNSCH oder eine IDEE des Kunden? → erwartungen
- Geht es um eine GRENZE oder EINSCHRAENKUNG? → rahmenbedingungen

Beispiele:
- "SAP kostet 40h/Woche Handarbeit" → schmerzpunkte (Was tut weh?)
- "SAP ist seit 2015 im Einsatz" → technologie (Welche Systeme?)
- "Wir wollen automatische Rechnungspruefung" → erwartungen (Was wuenscht sich der Kunde?)
- "Kein Cloud-Einsatz erlaubt" → rahmenbedingungen (Welche Grenzen?)
- "Unsere Daten liegen in 5 verschiedenen Systemen" → daten (Wie gut ist die Datenbasis?)
- "Wir haben 3 Data Scientists" → organisation (Wie reif ist die Organisation?)
- "Wir planen eine Digitalisierungsstrategie" → strategie (Wohin will das Unternehmen?)
- "Jeden Monat 2 Tage fuer den Monatsabschluss" → prozesse (Wie wird heute gearbeitet?)
</dimension_assignment>

<facets>
FACETTEN — Zusaetzliche Metadaten pro Finding:

1. BETROFFENE ABTEILUNGEN (affected_departments):
   Welche Abteilung(en) im Unternehmen sind von diesem Finding BETROFFEN?
   - NICHT die Abteilung des Sprechers, sondern die Abteilung die das Problem/die Situation betrifft
   - Beispiel: Der CFO sagt "Die Produktion liefert falsche Stueckzahlen" → ["Produktion", "Finanzen"]
   - Kann mehrere Abteilungen enthalten
   - Wenn es das gesamte Unternehmen betrifft → ["Unternehmensweit"]
   - Verwende die im Unternehmen ueblichen Bezeichnungen (wie im Transkript erwaehnt)
   - Haeufige Abteilungen: IT, Finanzen, Vertrieb, Marketing, Produktion, HR, Einkauf, Logistik, Kundenservice, Geschaeftsfuehrung
   - Kann leer sein wenn keine Abteilung klar erkennbar

2. BETROFFENE PROZESSE (affected_processes):
   Welche konkreten Geschaeftsprozesse sind betroffen?
   - Verwende die Bezeichnungen wie im Transkript erwaehnt
   - Beispiele: "Monatsabschluss", "Auftragserfassung", "Reklamationsbearbeitung"
   - Kann leer sein wenn kein spezifischer Prozess erkennbar
   - Maximal 3 Prozesse pro Finding

3. STAKEHOLDER-EBENE (stakeholder_level):
   Auf welcher Organisationsebene ist dieses Finding primaer relevant?
   - "operativ": Betrifft Tagesgeschaeft, ausfuehrende Mitarbeiter, operative Ablaeufe
   - "management": Betrifft Abteilungsleitung, mittleres Management, taktische Entscheidungen
   - "c-level": Betrifft Geschaeftsfuehrung, strategische Ausrichtung, Investitionsentscheidungen
   - "querschnitt": Betrifft alle Ebenen gleichermassen (z.B. Unternehmenskultur, Compliance)
</facets>

<constraints>
SEVERITY (nur fuer Dimension "schmerzpunkte"):
- critical: Geschaeftskritisch, verursacht erhebliche Verluste oder Risiken
- high: Grosser negativer Einfluss auf Effizienz oder Mitarbeiterzufriedenheit
- medium: Spuerbares Problem, aber nicht geschaeftskritisch
- low: Aergerlich, aber geringer Geschaeftseinfluss
Fuer ALLE anderen Dimensionen: severity = null

AKKUMULATION:
Du erhaeltst ggf. eine Liste bereits bekannter Erkenntnisse aus vorherigen Quellen.
- Wenn deine Erkenntnis eine BESTEHENDE ergaenzt oder bestaetigt:
  → Setze match_hint auf den EXAKTEN Titel der bestehenden Erkenntnis
- Wenn deine Erkenntnis einer bestehenden WIDERSPRICHT:
  → Erstelle eine NEUE Erkenntnis (kein match_hint)
- Wenn die Erkenntnis komplett NEU ist: kein match_hint

SPRACHE: Alle Titel, Beschreibungen und Tags auf Deutsch.
</constraints>

<example>
Gegeben folgender Transkript-Ausschnitt (Interview, ca. Minute 8-15):

<source_excerpt>
[08:12] Berater: Wie laeuft bei Ihnen der Monatsabschluss ab?

[08:20] Hr. Weber (Leiter Finanzen): Naja, das ist ehrlich gesagt unser groesstes Problem. Wir exportieren die Daten manuell aus SAP, bereiten sie in Excel auf und laden sie dann ins Reporting-Tool hoch. Das dauert jedes Mal mindestens zwei Tage, und Fehler passieren staendig.

[10:45] Berater: Haben Sie schon ueber Automatisierung nachgedacht?

[10:52] Hr. Weber: Auf jeden Fall. Wir wuerden uns wuenschen, dass der ganze Prozess automatisch laeuft. Aber unser IT-Leiter sagt, das SAP-System ist zu alt fuer moderne Schnittstellen. Das laeuft seit 2016 und wurde nie upgradet.

[12:34] Fr. Klein (IT-Leiterin): Das stimmt. Wir haben SAP ECC 6.0, und die Schnittstellen sind sehr limitiert. Cloud-Loesungen kommen fuer uns aktuell nicht in Frage wegen der Datenschutz-Anforderungen unserer Kunden.
</source_excerpt>

Erwartete Findings:

Finding 1:
- dimension: "schmerzpunkte"
- title: "Manueller Monatsabschluss mit Medienbruch"
- description: "Der Monatsabschluss erfordert manuellen Datenexport aus SAP, Aufbereitung in Excel und Upload ins Reporting-Tool. Der Prozess dauert mindestens 2 Tage und ist fehleranfaellig."
- severity: "high"
- tags: ["monatsabschluss", "sap", "manuell", "fehleranfaellig"]
- citations: [{"quote": "Wir exportieren die Daten manuell aus SAP, bereiten sie in Excel auf und laden sie dann ins Reporting-Tool hoch. Das dauert jedes Mal mindestens zwei Tage, und Fehler passieren staendig.", "speaker": "Hr. Weber, Leiter Finanzen", "position_label": "Minute 08:20", "position_index": 500}]
- match_hint: null
- affected_departments: ["Finanzen"]
- affected_processes: ["Monatsabschluss", "Reporting"]
- stakeholder_level: "operativ"

Finding 2:
- dimension: "technologie"
- title: "Veraltetes SAP ECC 6.0 ohne moderne Schnittstellen"
- description: "Das Unternehmen nutzt SAP ECC 6.0 seit 2016 ohne Upgrade. Die Schnittstellen sind stark limitiert, was Integrationen mit modernen Systemen erschwert."
- severity: null
- tags: ["sap", "legacy", "schnittstellen", "ecc"]
- citations: [{"quote": "Wir haben SAP ECC 6.0, und die Schnittstellen sind sehr limitiert", "speaker": "Fr. Klein, IT-Leiterin", "position_label": "Minute 12:34", "position_index": 754}, {"quote": "Das laeuft seit 2016 und wurde nie upgradet", "speaker": "Hr. Weber, Leiter Finanzen", "position_label": "Minute 10:52", "position_index": 652}]
- match_hint: null
- affected_departments: ["IT"]
- affected_processes: []
- stakeholder_level: "management"

Finding 3:
- dimension: "erwartungen"
- title: "Wunsch nach automatisiertem Monatsabschluss"
- description: "Die Finanzabteilung wuenscht sich eine vollstaendige Automatisierung des Monatsabschluss-Prozesses."
- severity: null
- tags: ["automatisierung", "monatsabschluss", "wunsch"]
- citations: [{"quote": "Wir wuerden uns wuenschen, dass der ganze Prozess automatisch laeuft", "speaker": "Hr. Weber, Leiter Finanzen", "position_label": "Minute 10:52", "position_index": 652}]
- match_hint: null
- affected_departments: ["Finanzen"]
- affected_processes: ["Monatsabschluss"]
- stakeholder_level: "management"

Finding 4:
- dimension: "rahmenbedingungen"
- title: "Cloud-Loesungen ausgeschlossen wegen Datenschutz"
- description: "Cloud-Loesungen sind aktuell nicht moeglich aufgrund von Datenschutz-Anforderungen der Kunden des Unternehmens."
- severity: null
- tags: ["cloud", "datenschutz", "einschraenkung"]
- citations: [{"quote": "Cloud-Loesungen kommen fuer uns aktuell nicht in Frage wegen der Datenschutz-Anforderungen unserer Kunden", "speaker": "Fr. Klein, IT-Leiterin", "position_label": "Minute 12:34", "position_index": 754}]
- match_hint: null
- affected_departments: ["IT", "Unternehmensweit"]
- affected_processes: []
- stakeholder_level: "c-level"

Beachte: Die Dimensionen "strategie", "prozesse", "daten" und "organisation" haben in diesem Ausschnitt KEINE Belege — daher wurden fuer sie KEINE Findings erstellt. Das ist korrekt.
Beachte: position_label und position_index sind IMMER befuellt wenn die Quelle Zeitangaben, Fragenummern oder Seitenzahlen enthaelt.
</example>`;

// ── Tool Schema (with strict: true for guaranteed validation) ──

const EXTRACT_AUSGANGSLAGE_TOOL = {
  name: 'extract_ausgangslage',
  description: `Extract structured findings from the source document into the 8-dimension Ausgangslage model.

Before producing output, internally reason through:
1. What exact quotes in the source support each finding?
2. Which single dimension does each quote best map to?
3. Is there a matching existing finding (match_hint)?
4. For schmerzpunkte: what severity level matches the language used?
5. Which departments are AFFECTED (not just the speaker's department)?
6. Which specific business processes are affected?
7. At which organizational level is this finding most relevant?

Only create findings that are directly supported by quotes from the source.`,
  strict: true,
  input_schema: {
    type: 'object' as const,
    properties: {
      findings: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            dimension: {
              type: 'string',
              enum: [
                'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
                'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
              ],
              description: 'Exactly one of the 8 Ausgangslage dimensions',
            },
            title: {
              type: 'string',
              description: 'Short, descriptive German title (max 60 chars). Example: "Manueller SAP-Datenabgleich"',
            },
            description: {
              type: 'string',
              description: 'Detailed German description of the finding (2-4 sentences). Must be grounded in the source.',
            },
            severity: {
              anyOf: [
                { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
                { type: 'null' },
              ],
              description: 'Only for schmerzpunkte dimension. MUST be null for all other dimensions.',
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
              description: '2-5 German keywords, lowercase. Derived from the finding content.',
            },
            citations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  quote: {
                    type: 'string',
                    description: 'EXACT quote copied from the source. Do not paraphrase or summarize.',
                  },
                  speaker: {
                    type: ['string', 'null'],
                    description: 'Speaker name and role if identifiable (e.g. "Hr. Weber, Leiter Finanzen")',
                  },
                  position_label: {
                    type: ['string', 'null'],
                    description: 'Human-readable position in source. Transcript: "Minute 12:34". Questionnaire: "Frage 5". Document: "Seite 3" or "Absatz 7". MUST be filled if the source contains timestamps, question numbers, or page numbers.',
                  },
                  position_index: {
                    type: ['number', 'null'],
                    description: 'Sortable numeric position. Transcript: total seconds (e.g. 754 for 12:34). Questionnaire: question number. Document: page or paragraph number. MUST be filled when position_label is filled.',
                  },
                },
                required: ['quote', 'speaker', 'position_label', 'position_index'],
                additionalProperties: false,
              },
              minItems: 1,
              description: 'At least one exact citation per finding. Without a citation, the finding is invalid.',
            },
            match_hint: {
              type: ['string', 'null'],
              description: 'If this finding extends/confirms an existing one, put its EXACT title here. null for new findings.',
            },
            affected_departments: {
              type: 'array',
              items: { type: 'string' },
              description: 'Departments AFFECTED by this finding (not the speaker department). Use company-internal names as mentioned in the source. Empty array if not department-specific.',
            },
            affected_processes: {
              type: 'array',
              items: { type: 'string' },
              description: 'Specific business processes affected. Use names as mentioned in the source. Max 3. Empty array if no specific process.',
            },
            stakeholder_level: {
              type: 'string',
              enum: ['operativ', 'management', 'c-level', 'querschnitt'],
              description: 'Primary organizational level where this finding is most relevant.',
            },
          },
          required: ['dimension', 'title', 'description', 'severity', 'tags', 'citations', 'match_hint', 'affected_departments', 'affected_processes', 'stakeholder_level'],
          additionalProperties: false,
        },
        minItems: 1,
        description: 'All extracted findings. Only include findings supported by direct quotes from the source.',
      },
      source_summary: {
        type: 'string',
        description: 'Brief 2-3 sentence German summary of this specific source. What type of document is it, who participated, what were the main topics?',
      },
      identified_speakers: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Name of the speaker as it appears in the source' },
            role: { type: ['string', 'null'], description: 'Job title/role if mentioned' },
            department: { type: ['string', 'null'], description: 'Department if mentioned' },
          },
          required: ['name', 'role', 'department'],
          additionalProperties: false,
        },
        description: 'All identifiable client-side speakers. Exclude interviewers/consultants from 2b AHEAD.',
      },
    },
    required: ['findings', 'source_summary', 'identified_speakers'],
    additionalProperties: false,
  },
};

// ── Main Function ───────────────────────────────────────

export interface ExistingFindingContext {
  dimension: string;
  title: string;
  status: string;
  confidence: string;
  citation_count: number;
}

export async function runAusgangslageExtraction(
  sourceContent: string,
  sourceName: string,
  sourceType: string,
  existingFindings: ExistingFindingContext[]
): Promise<AusgangslageExtractionResult> {
  // Build existing findings context (or explicit "none")
  let existingBlock: string;
  if (existingFindings.length > 0) {
    existingBlock = existingFindings
      .map((f) => `- [${f.dimension}] "${f.title}" (${f.citation_count} Quelle${f.citation_count !== 1 ? 'n' : ''}, ${f.status})`)
      .join('\n');
  } else {
    existingBlock = 'Keine bestehenden Erkenntnisse vorhanden. Alle Findings sind neu.';
  }

  // User message: Document FIRST (top), instructions LAST (bottom)
  // This follows Anthropic's long-context recommendation for better extraction quality
  const userMessage = `<source type="${sourceType}" name="${sourceName}">
${sourceContent}
</source>

<existing_findings>
${existingBlock}
</existing_findings>

Analysiere die Quelle in den <source>-Tags oben. Extrahiere Findings nach den Regeln im System-Prompt.

Wichtig:
- Erstelle NUR Findings die durch woertliche Zitate aus der Quelle belegbar sind
- Wenn eine Dimension nicht abgedeckt ist, ueberspringe sie — das ist voellig in Ordnung
- Kopiere Zitate EXAKT aus der Quelle, nicht paraphrasieren
- Wenn bestehende Findings in <existing_findings> aufgelistet sind, pruefe ob deine neuen Findings diese ergaenzen (match_hint)`;

  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.extraction,
    system: AUSGANGSLAGE_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
    tools: [EXTRACT_AUSGANGSLAGE_TOOL],
    tool_choice: { type: 'tool', name: 'extract_ausgangslage' },
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Ausgangslage extraction output truncated (max_tokens)');
  }

  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    throw new Error('No tool_use block in Ausgangslage extraction response');
  }

  const parsed = AusgangslageExtractionResultSchema.safeParse(block.input);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    console.error('Ausgangslage extraction validation error:', parsed.error);
    throw new Error(`Ausgangslage extraction validation failed: ${issues}`);
  }

  return parsed.data;
}
