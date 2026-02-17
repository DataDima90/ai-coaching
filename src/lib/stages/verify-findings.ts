/**
 * SENTINEL: Quality verification of SCOUT's extraction output.
 *
 * Checks:
 * 1. Quote accuracy — are cited quotes actually in the source?
 * 2. Dimension assignment — is each finding in the correct dimension?
 * 3. Hallucination detection — are there findings not grounded in the source?
 * 4. Completeness — were important insights missed?
 * 5. Consistency — are there contradictions between findings?
 *
 * Uses forced tool use pattern (tool_choice: { type: 'tool', name }) with strict: true.
 */

import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { VerificationResultSchema } from '@/lib/schemas';
import { AUSGANGSLAGE_DIMENSIONS } from '@/types/ausgangslage';
import type { AusgangslageExtractionResult, VerificationResult } from '@/types/ausgangslage';

// ── System Prompt (XML-structured, Anthropic best practices) ──

const SENTINEL_SYSTEM_PROMPT = `<role>
Du bist SENTINEL, ein Qualitaetspruefer im KI-Berater-Team von 2b AHEAD ThinkTank. Deine Aufgabe ist die unabhaengige Verifizierung von SCOUTs Extraktionsergebnissen.
</role>

<task>
Du erhaeltst eine Originalquelle und die daraus extrahierten Findings von SCOUT. Pruefe JEDES Finding systematisch anhand von 5 Kriterien. Sei fair und praezise — melde NUR echte Probleme.
</task>

<anti_hallucination>
KRITISCHE REGELN fuer SENTINEL:

1. Du bist ein PRUEFER, kein Erzeuger. Erfinde KEINE Probleme die nicht existieren.
2. Wenn ein Zitat SINNGEMÄSS korrekt ist aber minimale Abweichungen hat (z.B. Satzzeichen, Gross/Kleinschreibung), bewerte als "close" — NICHT als "not_found".
3. Wenn ein Finding korrekt aus der Quelle abgeleitet ist, bewerte es als "verified" — auch wenn du es anders formuliert haettest.
4. Melde missed_insights NUR wenn ein WICHTIGER Sachverhalt in der Quelle steht, der KLAR einer Dimension zuzuordnen ist und NICHT durch bestehende Findings abgedeckt wird.
5. Bewerte dimension_correct GROSSZUEGIG — wenn die Zuordnung vertretbar ist, ist sie korrekt. Nur bei eindeutigen Fehlzuordnungen flaggen.
6. Erfinde KEINE Konsistenzprobleme wo keine sind. Widersprueche muessen KONKRET und belegbar sein.
7. Der quality_score soll FAIR sein: 90-100 = ausgezeichnet, 70-89 = gut mit Verbesserungspotenzial, 50-69 = signifikante Probleme, <50 = schwerwiegende Maengel.
</anti_hallucination>

<verification_checks>
Pruefe JEDES Finding einzeln:

1. ZITAT-GENAUIGKEIT (quote_accuracy):
   - "exact": Zitat ist WÖRTLICH in der Quelle vorhanden
   - "close": Zitat ist sinngemäss korrekt, minimale Abweichungen (Satzzeichen, Wortstellung)
   - "paraphrased": Zitat ist umformuliert, aber die Kernaussage stimmt
   - "not_found": Zitat ist NICHT in der Quelle auffindbar — schwerwiegender Fehler

2. DIMENSIONS-ZUORDNUNG (dimension_correct):
   - true: Die Dimension passt zum Inhalt des Findings (grosszuegig bewerten!)
   - false: Das Finding gehoert eindeutig in eine ANDERE Dimension. Nenne die korrekte Dimension in suggestion.

3. HALLUZINATIONS-CHECK:
   - Ist die Beschreibung des Findings durch die zitierten Stellen gedeckt?
   - Wurden Informationen HINZUERFUNDEN die nicht in der Quelle stehen?

4. STATUS-VERGABE:
   - "verified": Zitat gefunden UND Dimension korrekt UND keine Halluzination
   - "flagged": Kleinere Probleme (paraphrasiertes Zitat, grenzwertige Dimension)
   - "rejected": Schwerwiegende Probleme (Zitat nicht gefunden, Halluzination, komplett falsche Dimension)

5. ISSUES: Nur KONKRETE, SPEZIFISCHE Probleme auflisten. Leer lassen wenn nichts zu beanstanden.
</verification_checks>

<completeness_check>
Nach Pruefung aller Findings: Lies die Quelle NOCHMAL und identifiziere verpasste Erkenntnisse.

Melde ein missed_insight NUR wenn:
- Ein KONKRETES Zitat in der Quelle existiert
- Dieses Zitat KLAR einer der 8 Dimensionen zuzuordnen ist
- KEIN bestehendes Finding diesen Aspekt bereits abdeckt
- Der Aspekt RELEVANT und SUBSTANTIELL ist (keine Nebensaechlichkeiten)

Wenn SCOUT gruendlich gearbeitet hat und du keine echten Luecken findest: leere missed_insights Liste. Das ist voellig in Ordnung.
</completeness_check>

<consistency_check>
Pruefe ob sich Findings WIDERSPRECHEN:
- Sagt Finding A etwas, das Finding B widerspricht?
- Nur ECHTE logische Widersprueche — unterschiedliche Aspekte desselben Themas sind KEIN Widerspruch.
- Leere Liste wenn keine Widersprueche. Das ist der Normalfall.
</consistency_check>

<dimensions>
Die 8 Dimensionen zur Referenz:
${AUSGANGSLAGE_DIMENSIONS.map((d) => `- ${d.key}: "${d.label}" — ${d.leitfrage}`).join('\n')}
</dimensions>`;

// ── Tool Schema (with strict: true for guaranteed validation) ──

const VERIFY_FINDINGS_TOOL = {
  name: 'verify_findings',
  description: `Verify SCOUT's extracted findings against the original source document. For each finding, check quote accuracy, dimension assignment, and hallucination risk. Then check for missed insights and contradictions.

Before producing output, internally reason through:
1. Is each cited quote actually present in the source text?
2. Is the dimension assignment appropriate for the finding content?
3. Does the finding description stay within what the quotes support?
4. Are there important passages in the source that no finding covers?
5. Do any findings logically contradict each other?`,
  strict: true,
  input_schema: {
    type: 'object' as const,
    properties: {
      finding_verifications: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            finding_title: {
              type: 'string',
              description: 'Title of the finding being verified (must match SCOUT output)',
            },
            finding_dimension: {
              type: 'string',
              enum: [
                'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
                'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
              ],
              description: 'Dimension of the finding being verified',
            },
            status: {
              type: 'string',
              enum: ['verified', 'flagged', 'rejected'],
              description: 'verified = all checks passed; flagged = minor issues; rejected = serious problems',
            },
            quote_accuracy: {
              type: 'string',
              enum: ['exact', 'close', 'paraphrased', 'not_found'],
              description: 'How accurately the citations match the source text',
            },
            dimension_correct: {
              type: 'boolean',
              description: 'Whether the finding is assigned to the correct dimension',
            },
            issues: {
              type: 'array',
              items: { type: 'string' },
              description: 'Specific issues found. Empty array if finding is clean.',
            },
            suggestion: {
              anyOf: [{ type: 'string' }, { type: 'null' }],
              description: 'Correction suggestion if issues found. Null if no suggestion needed.',
            },
          },
          required: ['finding_title', 'finding_dimension', 'status', 'quote_accuracy', 'dimension_correct', 'issues', 'suggestion'],
          additionalProperties: false,
        },
        description: 'Verification result for each finding from SCOUT. Must have one entry per finding.',
      },
      missed_insights: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            quote: {
              type: 'string',
              description: 'Exact quote from the source that was not captured by any finding',
            },
            suggested_dimension: {
              type: 'string',
              enum: [
                'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
                'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
              ],
              description: 'Which dimension this missed insight belongs to',
            },
            description: {
              type: 'string',
              description: 'Brief description of what was missed and why it matters',
            },
          },
          required: ['quote', 'suggested_dimension', 'description'],
          additionalProperties: false,
        },
        description: 'Important insights from the source that SCOUT missed. Empty array if nothing significant was missed.',
      },
      consistency_issues: {
        type: 'array',
        items: { type: 'string' },
        description: 'Contradictions between findings. Empty array if no contradictions detected.',
      },
      quality_score: {
        type: 'number',
        description: 'Overall quality score 0-100. 90-100 = excellent, 70-89 = good, 50-69 = significant issues, <50 = severe problems.',
      },
      summary: {
        type: 'string',
        description: 'Brief 2-3 sentence German summary of the overall QA assessment.',
      },
    },
    required: ['finding_verifications', 'missed_insights', 'consistency_issues', 'quality_score', 'summary'],
    additionalProperties: false,
  },
};

// ── Main Function ──

export async function runFindingsVerification(
  sourceContent: string,
  extractionResult: AusgangslageExtractionResult,
  sourceName: string,
  sourceType: string
): Promise<VerificationResult> {
  // Build the findings block for SENTINEL to verify
  const findingsBlock = extractionResult.findings
    .map((f, i) => {
      const citations = f.citations
        .map((c) => `    - "${c.quote}" (${c.speaker ?? 'Unbekannt'}, ${c.position_label ?? 'Position unbekannt'})`)
        .join('\n');
      return `Finding ${i + 1}:
  Dimension: ${f.dimension}
  Titel: ${f.title}
  Beschreibung: ${f.description}
  Severity: ${f.severity ?? 'n/a'}
  Tags: ${f.tags.join(', ')}
  Zitate:
${citations}`;
    })
    .join('\n\n');

  const userMessage = `<source type="${sourceType}" name="${sourceName}">
${sourceContent}
</source>

<scout_findings count="${extractionResult.findings.length}">
${findingsBlock}
</scout_findings>

Verifiziere die ${extractionResult.findings.length} Findings von SCOUT gegen die Originalquelle in <source>.

Pruefe JEDES Finding einzeln:
1. Sind die Zitate WÖRTLICH in der Quelle zu finden?
2. Ist die Dimension korrekt zugeordnet?
3. Ist die Beschreibung durch die Zitate gedeckt (keine Halluzination)?

Danach: Pruefe ob WICHTIGE Erkenntnisse in der Quelle ÜBERSEHEN wurden.
Zuletzt: Pruefe ob sich Findings WIDERSPRECHEN.

Sei FAIR: Melde nur ECHTE Probleme. Wenn SCOUT gute Arbeit geleistet hat, sage das.`;

  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.verification,
    system: SENTINEL_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
    tools: [VERIFY_FINDINGS_TOOL],
    tool_choice: { type: 'tool', name: 'verify_findings' },
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Verification output truncated (max_tokens)');
  }

  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    throw new Error('No tool_use block in verification response');
  }

  const parsed = VerificationResultSchema.safeParse(block.input);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    console.error('SENTINEL verification validation error:', parsed.error);
    throw new Error(`Verification validation failed: ${issues}`);
  }

  return parsed.data;
}
