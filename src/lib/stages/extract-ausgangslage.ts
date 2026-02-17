/**
 * SCOUT v2: Extract findings into the 8-dimension Ausgangslage model.
 * Receives existing findings as context so it can signal matches (accumulation).
 * Uses forced tool use to guarantee structured output.
 */

import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { AusgangslageExtractionResultSchema } from '@/lib/schemas';
import { AUSGANGSLAGE_DIMENSIONS } from '@/types/ausgangslage';
import type { AusgangslageExtractionResult } from '@/types/ausgangslage';

// ── System Prompt ───────────────────────────────────────

const AUSGANGSLAGE_SYSTEM_PROMPT = `Du bist SCOUT, ein Experte für die Analyse von Interview-Transkripten, Fragebögen und Kundendokumenten im KI-Berater-Team von 2b AHEAD ThinkTank.

Deine Aufgabe: Extrahiere faktische Erkenntnisse (Findings) aus der bereitgestellten Quelle und ordne jede Erkenntnis genau EINER der 8 Dimensionen der Ausgangslage zu.

## DIE 8 DIMENSIONEN

### Reifegrad-Dimensionen (bewertend)
${AUSGANGSLAGE_DIMENSIONS.filter((d) => d.category === 'reifegrad')
  .map((d) => `${d.label} — ${d.leitfrage}\n  Sub-Aspekte: ${d.subAspects.join(', ')}`)
  .join('\n')}

### Kontext-Dimensionen (qualitativ)
${AUSGANGSLAGE_DIMENSIONS.filter((d) => d.category === 'kontext')
  .map((d) => `${d.label} — ${d.leitfrage}\n  Sub-Aspekte: ${d.subAspects.join(', ')}`)
  .join('\n')}

## REGELN

1. **MECE**: Jede Erkenntnis gehoert in genau EINE Dimension. Keine Duplikate.
   - "SAP kostet 40h/Woche Handarbeit" → schmerzpunkte (Was tut weh?)
   - "SAP ist seit 2015 im Einsatz" → technologie (Welche Systeme?)
   - "Wir wollen automatische Rechnungspruefung" → erwartungen (Was wuenscht sich der Kunde?)
   - "Kein Cloud-Einsatz erlaubt" → rahmenbedingungen (Welche Grenzen?)

2. **ZITATE**: Jede Erkenntnis braucht mindestens ein woertliches Zitat aus der Quelle.
   - Extrahiere den genauen Wortlaut (nicht paraphrasieren)
   - Identifiziere den Sprecher wenn moeglich (Name, Rolle)
   - Notiere die Position wenn erkennbar (Minute, Zeitstempel, Frage-Nr., Absatz)

3. **AKKUMULATION**: Du erhaeltst eine Liste bereits bekannter Erkenntnisse.
   - Wenn deine Erkenntnis eine BESTEHENDE ergänzt oder bestätigt:
     → Setze match_hint auf den exakten Titel der bestehenden Erkenntnis
     → SCOUT fügt dann die neuen Zitate an die bestehende Erkenntnis an
   - Wenn deine Erkenntnis einer bestehenden WIDERSPRICHT:
     → Erstelle eine NEUE Erkenntnis (kein match_hint)
     → Die Widerspruchs-Erkennung erfolgt später automatisch
   - Wenn die Erkenntnis komplett NEU ist: kein match_hint

4. **SEVERITY**: Nur für Dimension "schmerzpunkte" vergeben.
   - critical: Geschaeftskritisch, verursacht erhebliche Verluste
   - high: Großer Einfluss auf Effizienz oder Mitarbeiterzufriedenheit
   - medium: Spuerbares Problem, aber nicht geschaeftskritisch
   - low: Aergerlich, aber geringer Geschaeftseinfluss
   Für alle anderen Dimensionen: severity = null

5. **TAGS**: 2-5 Schlagwoerter pro Erkenntnis (deutsch, kleingeschrieben).

6. **GRUENDLICHKEIT**: Extrahiere ALLE relevanten Informationen. Lieber zu viele Findings als zu wenige.

7. **SPRECHER-ERKENNUNG**: Identifiziere alle Personen des Kunden-Unternehmens im Transkript.
   - Nur Mitarbeiter des Kunden (NICHT Interviewer/Berater von 2b AHEAD)
   - Erfasse Name, Rolle/Position und Abteilung wenn erkennbar
   - Auch wenn nur der Vorname oder eine Rolle erwaehnt wird (z.B. "Herr Mueller", "der CTO")

8. **SPRACHE**: Antworte auf Deutsch.`;

// ── Tool Schema ─────────────────────────────────────────

const EXTRACT_AUSGANGSLAGE_TOOL = {
  name: 'extract_ausgangslage',
  description: 'Extract structured findings from a source into the 8-dimension Ausgangslage model',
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
              description: 'Short, descriptive title (max 60 chars). Example: "Manueller SAP-Datenabgleich"',
            },
            description: {
              type: 'string',
              description: 'Detailed description of the finding (2-4 sentences)',
            },
            severity: {
              type: ['string', 'null'],
              enum: ['critical', 'high', 'medium', 'low', null],
              description: 'Only for schmerzpunkte dimension. null for all others.',
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
              description: '2-5 German keywords, lowercase',
            },
            citations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  quote: { type: 'string', description: 'Exact quote from the source' },
                  speaker: { type: ['string', 'null'], description: 'Speaker name/role if identifiable' },
                  position_label: {
                    type: ['string', 'null'],
                    description: 'Position in source: "Minute 12:34", "Frage 5", "Absatz 3", etc.',
                  },
                  position_index: {
                    type: ['number', 'null'],
                    description: 'Sortable position: seconds for audio, line number for text',
                  },
                },
                required: ['quote', 'speaker', 'position_label', 'position_index'],
                additionalProperties: false,
              },
              minItems: 1,
              description: 'At least one citation per finding',
            },
            match_hint: {
              type: ['string', 'null'],
              description: 'If this finding extends/confirms an existing one, put its exact title here. null for new findings.',
            },
          },
          required: ['dimension', 'title', 'description', 'severity', 'tags', 'citations', 'match_hint'],
          additionalProperties: false,
        },
        minItems: 1,
        description: 'All extracted findings from the source',
      },
      source_summary: {
        type: 'string',
        description: 'Brief 2-3 sentence summary of this specific source',
      },
      identified_speakers: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Full name of the speaker (e.g. "Dr. Thomas Müller")' },
            role: { type: ['string', 'null'], description: 'Job title/role if mentioned (e.g. "CTO", "Leiter IT", "Geschäftsführer")' },
            department: { type: ['string', 'null'], description: 'Department if mentioned (e.g. "IT", "Vertrieb", "Produktion")' },
          },
          required: ['name', 'role', 'department'],
          additionalProperties: false,
        },
        description: 'All identifiable speakers/persons from the source. Only include people clearly associated with the client organization (not interviewers/consultants).',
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
  // Build context block for existing findings
  let contextBlock = '';
  if (existingFindings.length > 0) {
    contextBlock = `\n\nBEREITS BEKANNTE ERKENNTNISSE (aus vorherigen Quellen):
${existingFindings
  .map((f) => `- [${f.dimension}] "${f.title}" (${f.citation_count} Quelle${f.citation_count !== 1 ? 'n' : ''}, ${f.status})`)
  .join('\n')}

Wenn du eine Erkenntnis findest die eine bestehende ERGAENZT oder BESTAETIGT, setze match_hint auf den exakten Titel.`;
  }

  const userMessage = `Analysiere die folgende Quelle und extrahiere alle relevanten Erkenntnisse in das Ausgangslage-Modell.

QUELLE: ${sourceName} (Typ: ${sourceType})
${contextBlock}

--- BEGINN DER QUELLE ---
${sourceContent}
--- ENDE DER QUELLE ---`;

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
