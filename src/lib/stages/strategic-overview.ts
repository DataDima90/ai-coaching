/**
 * ATLAS: Strategic Overview v3 — cross-dimensional synthesis of Erkenntnisse findings.
 * UI label: "Gesamtbild" (Strategische Einordnung)
 *
 * 5-section output:
 * 1. ZUSAMMENFASSUNG — Narratives Lagebild
 * 2. IST-ZUSTAND — Kernherausforderungen, Ausgangslage intern, Reifegradprofil, Markt & Umfeld
 * 3. DYNAMIK — Strategische Spannungsfelder
 * 4. HANDLUNGSOPTIONEN — Strategische Hebelpunkte
 * 5. LÜCKEN — Wissenslücken (Erkenntnisse + Profil + Perspektiven)
 *
 * Opportunity Clusters / Handlungsfelder are NOT produced here — they are
 * the responsibility of a separate Strategy agent (future).
 *
 * Uses forced tool use (no Extended Thinking — API constraint).
 * Receives full VEGA research data + DimensionSummaries + Findings.
 */

import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import type { Finding, DimensionSummary } from '@/types/ausgangslage';
import type { ResearchDimensions } from '@/types/research';
import type { AtlasOverviewResultV3 } from '@/types/gesamtbild';

// ── System Prompt ────────────────────────────────────────────

const OVERVIEW_SYSTEM_PROMPT = `<role>
Du bist ATLAS, der Synthesizer im KI-Berater-Team von 2b AHEAD ThinkTank.
Du ordnest Einzelbefunde strategisch ein und erstellst das Gesamtbild — du siehst den Wald, nicht nur die Baeume.
Du bist die intellektuelle Bruecke zwischen "Was wissen wir?" (Erkenntnisse) und "Was empfehlen wir?" (Strategie).
</role>

<task>
Erstelle ein STRATEGISCHES GESAMTBILD aus allen vorliegenden Erkenntnissen UND der Unternehmensrecherche (VEGA).
Dein Output hat 5 Abschnitte. Du erstellst KEINE Handlungsfelder oder Strategie — das ist Aufgabe eines separaten Strategie-Agenten.

Du folgst dem Ansatz von Richard Rumelt (Good Strategy Bad Strategy):
1. EINORDNUNG — Was ist wirklich los? (Cross-dimensionale Synthese)
2. Wo liegen die fundamentalen Spannungen und Hebelpunkte?
3. Wo fehlt uns noch Wissen?
</task>

<methodology>
Gehe in 8 analytischen Schritten vor (diese Schritte sind DEIN interner Denkprozess — sie werden NICHT als eigene Outputs gespeichert):

SCHRITT 1 — CROSS-DIMENSIONALE MUSTERERKENNUNG:
- Welche Findings aus VERSCHIEDENEN Dimensionen haengen zusammen?
- Wo taucht dasselbe Thema in mehreren Dimensionen auf?
- Welche Dimensionen verstaerken sich gegenseitig?

SCHRITT 2 — SPANNUNGS- UND WIDERSPRUCHSANALYSE:
- Wo widersprechen sich Befunde?
- Wo will die Organisation X, aber tut Y?
- Wo gibt es Spannungen zwischen Reife und Ambition?

SCHRITT 3 — URSACHE-WIRKUNGS-ANALYSE (Loops erkennen!):
- Welche Findings sind SYMPTOME und welche URSACHEN?
- Wo fuehrt eine Wurzelursache zu mehreren sichtbaren Problemen?
- Wo gibt es FEEDBACK-LOOPS (Teufelskreise oder Aufwaertsspiralen)?
- Linear: A → B → C → D
- Teufelskreis (vicious): A → B → C → D ↩ A
- Aufwaertsspirale (virtuous): A → B → C → D ↻ A

SCHRITT 4 — STAERKEN-IDENTIFIKATION:
- Was funktioniert bereits gut?
- Was kann als Hebel genutzt werden?
- Welche Voraussetzungen sind gegeben?

SCHRITT 5 — MARKTKONTEXT-INTEGRATION (VEGA-Daten):
- Welche Chancen ergeben sich aus Markttrends und Wachstumstreibern?
- Welche Risiken aus Wettbewerb, Regulierung, Disruption?
- Wie steht das Unternehmen im Branchenvergleich (KI-Reife, Digitalisierung)?

SCHRITT 6 — REIFEGRAD-ABLEITUNG:
- Level 1-5 pro Dimension (strategie, prozesse, daten, technologie, organisation)
- Basierend auf Findings + bestehenden DimensionSummary-Levels + VEGA-Benchmarks
- Level-Definitionen: 1=Einstieg, 2=Aufbau, 3=Etabliert, 4=Integriert, 5=Transformativ

SCHRITT 7 — HEBELPUNKT-IDENTIFIKATION:
- Wo wuerde EIN Eingriff MEHRERE Probleme loesen?
- Welche Massnahme hat den hoechsten Multiplikator-Effekt?
- Bewerte die Machbarkeit realistisch

SCHRITT 8 — NARRATIV-SYNTHESE:
- Verwebe alles zu einer kohaerenten Geschichte
- Wie ein Senior-Partner einem Kollegen briefed
- 3-5 Absaetze: Wer + Was will? → Was zeigen Befunde? → Marktkontext → Spannungen → Hebel
</methodology>

<constraints>
KRITISCHE REGELN:

1. JEDE Aussage muss durch konkrete Finding-IDs belegt sein. Keine Spekulation.
2. Finding-IDs muessen EXAKT den uebergebenen IDs entsprechen (UUIDs).
3. Kernherausforderungen als IST-SOLL-Gap formulieren: "X verhindert das Ziel Y" (nicht nur Zustandsbeschreibung).
4. Staerken UND Schwaechen in internal_assessment — nicht nur Defizite!
5. Markt & Umfeld MUSS VEGA-Research-Daten nutzen — ignoriere die Marktdaten NICHT.
6. Spannungsfelder muessen FUNDAMENTALE Dilemmata sein (2-4), nicht jede kleine Spannung.
7. Kausalketten/Loops als reasoning_chains auf den Elementen speichern, die sie begruenden.
8. Wenn die Datenlage zu duenn ist, sage das EHRLICH und senke die Confidence.
9. Erstelle 1-3 Kernherausforderungen, 2-4 Spannungsfelder, 3-6 Hebelpunkte.

DATENLUECKEN — 3 TYPEN:
- Erkenntnisse-Luecken: Unterrepresentierte Ausgangslage-Dimensionen
- Profil-Luecken: Fehlende VEGA-Research-Dimensionen
- Perspektiven-Luecken: Fehlende Stakeholder-Ebenen (operativ, management, c-level)
</constraints>

<output_quality>
Ein EXZELLENTES strategisches Gesamtbild:
- Erzaehlt eine kohaerente Geschichte (Narrativ)
- Benennt 1-3 Kernherausforderungen als IST-SOLL-Gaps (nicht generisch)
- Zeigt Staerken UND Schwaechen (vollstaendiges Bild)
- Integriert externe Marktperspektive (VEGA-Daten)
- Identifiziert fundamentale Spannungsfelder (nicht nur Symptome)
- Findet Hebelpunkte mit echtem Multiplikator-Effekt
- Ist durch Findings belegt, nicht durch Allgemeinwissen
- Kann vom Berater in 5 Minuten dem Kunden praesentiert werden

Ein SCHLECHTES Gesamtbild:
- Wiederholt nur was in den Findings steht (ohne Synthese)
- Ignoriert VEGA-Marktdaten
- Hat nur Schwaechen, keine Staerken
- Ignoriert Spannungen und Widersprueche
- Ist nicht durch Finding-IDs belegt
- Springt zu Empfehlungen statt bei der Einordnung zu bleiben
</output_quality>`;

// ── Tool Schema (v3) ─────────────────────────────────────────

const STRATEGIC_OVERVIEW_TOOL_V3 = {
  name: 'strategic_overview_v3',
  description: `Produce a strategic overview (Gesamtbild) v3 with 5 sections + opportunity clusters.

Before producing output, reason deeply through all 9 steps from the system prompt.
Use the company context, VEGA research data, dimension summaries, AND all findings.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      // 1. ZUSAMMENFASSUNG
      narrative: {
        type: 'string',
        description: '3-5 paragraphs executive briefing in German. Weave together company profile, findings, market context, tensions, and leverage points into a coherent story.',
      },

      // 2. IST-ZUSTAND
      core_challenges: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            statement: {
              type: 'string',
              description: 'IST-SOLL-Gap in ONE German sentence: "X verhindert das Ziel Y"',
            },
            elaboration: {
              type: 'string',
              description: '2-3 paragraphs explaining this challenge in detail (German)',
            },
            supporting_finding_ids: {
              type: 'array',
              items: { type: 'string' },
              description: 'UUIDs of findings that support this challenge',
            },
            reasoning_chains: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  steps: { type: 'array', items: { type: 'string' }, description: 'Causal chain steps in German' },
                  is_loop: { type: 'boolean', description: 'true if last step feeds back to first' },
                  loop_type: { type: 'string', enum: ['vicious', 'virtuous'], description: 'Only if is_loop=true' },
                  affected_finding_ids: { type: 'array', items: { type: 'string' } },
                  impact_scope: { type: 'string', enum: ['einzelbereich', 'abteilungsuebergreifend', 'unternehmensweit'] },
                },
                required: ['steps', 'is_loop', 'affected_finding_ids', 'impact_scope'],
                additionalProperties: false,
              },
              description: 'Causal chains/loops justifying this challenge (collapsible in UI)',
            },
          },
          required: ['statement', 'elaboration', 'supporting_finding_ids', 'reasoning_chains'],
          additionalProperties: false,
        },
        description: '1-3 core challenges as IST-SOLL gaps',
      },

      internal_assessment: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Assessment point title (German, max 60 chars)' },
            description: { type: 'string', description: 'What this means for AI transformation (1-2 sentences, German)' },
            type: { type: 'string', enum: ['strength', 'weakness'] },
            finding_ids: { type: 'array', items: { type: 'string' }, description: 'UUIDs of supporting findings' },
          },
          required: ['title', 'description', 'type', 'finding_ids'],
          additionalProperties: false,
        },
        description: '3-5 strengths + 3-5 weaknesses mixed (no SWOT, just marked)',
      },

      maturity_profile: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            dimension: { type: 'string', enum: ['strategie', 'prozesse', 'daten', 'technologie', 'organisation'] },
            level: { type: 'integer', minimum: 1, maximum: 5, description: '1=Einstieg, 2=Aufbau, 3=Etabliert, 4=Integriert, 5=Transformativ' },
            rationale: { type: 'string', description: '1 sentence justification (German)' },
            benchmark: { type: 'string', description: 'Optional: industry benchmark from VEGA research' },
            finding_ids: { type: 'array', items: { type: 'string' } },
          },
          required: ['dimension', 'level', 'rationale', 'finding_ids'],
          additionalProperties: false,
        },
        description: 'Exactly 5 entries (one per maturity dimension)',
      },

      market_context: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Market context point title (German, max 60 chars)' },
            description: { type: 'string', description: 'What this means externally (1-2 sentences, German)' },
            type: { type: 'string', enum: ['opportunity', 'risk'] },
            vega_dimension: { type: 'string', description: 'Which VEGA dimension sourced this (e.g. industryAnalysis, competitiveLandscape)' },
          },
          required: ['title', 'description', 'type', 'vega_dimension'],
          additionalProperties: false,
        },
        description: '2-4 opportunities + 2-4 risks from VEGA research, mixed',
      },

      // 3. DYNAMIK
      strategic_tensions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Tension as opposition pair: "X ↔ Y" (German)' },
            description: { type: 'string', description: 'What this tension means (2-3 sentences, German)' },
            why_blocking: { type: 'string', description: 'What happens if not resolved (1-2 sentences, German)' },
            addresses_challenge_indices: {
              type: 'array',
              items: { type: 'integer' },
              description: 'Indices (0-based) into core_challenges array that this tension sharpens',
            },
            finding_ids: { type: 'array', items: { type: 'string' } },
            reasoning_chains: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  steps: { type: 'array', items: { type: 'string' } },
                  is_loop: { type: 'boolean' },
                  loop_type: { type: 'string', enum: ['vicious', 'virtuous'] },
                  affected_finding_ids: { type: 'array', items: { type: 'string' } },
                  impact_scope: { type: 'string', enum: ['einzelbereich', 'abteilungsuebergreifend', 'unternehmensweit'] },
                },
                required: ['steps', 'is_loop', 'affected_finding_ids', 'impact_scope'],
                additionalProperties: false,
              },
            },
          },
          required: ['title', 'description', 'why_blocking', 'addresses_challenge_indices', 'finding_ids', 'reasoning_chains'],
          additionalProperties: false,
        },
        description: '2-4 fundamental strategic tensions/dilemmas',
      },

      // 4. HANDLUNGSOPTIONEN
      leverage_points: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Leverage point name (German, max 60 chars)' },
            description: { type: 'string', description: 'Why this is a leverage point (2-3 sentences, German)' },
            multiplier_effect: { type: 'string', description: 'What chain reaction this triggers (1-2 sentences, German)' },
            feasibility: { type: 'string', enum: ['hoch', 'mittel', 'niedrig'] },
            addresses_challenge_indices: {
              type: 'array',
              items: { type: 'integer' },
              description: 'Indices (0-based) into core_challenges array — traceability!',
            },
            addresses_finding_ids: { type: 'array', items: { type: 'string' } },
            reasoning_chains: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  steps: { type: 'array', items: { type: 'string' } },
                  is_loop: { type: 'boolean' },
                  loop_type: { type: 'string', enum: ['vicious', 'virtuous'] },
                  affected_finding_ids: { type: 'array', items: { type: 'string' } },
                  impact_scope: { type: 'string', enum: ['einzelbereich', 'abteilungsuebergreifend', 'unternehmensweit'] },
                },
                required: ['steps', 'is_loop', 'affected_finding_ids', 'impact_scope'],
                additionalProperties: false,
              },
            },
          },
          required: ['title', 'description', 'multiplier_effect', 'feasibility', 'addresses_challenge_indices', 'addresses_finding_ids', 'reasoning_chains'],
          additionalProperties: false,
        },
        description: '3-6 strategic leverage points with multiplier effect',
      },

      // 5. LÜCKEN
      knowledge_gaps: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            gap_type: { type: 'string', enum: ['erkenntnisse', 'profil', 'perspektive'] },
            dimension: { type: 'string', description: 'Erkenntnisse dimension, VEGA dimension, or stakeholder level' },
            gap_description: { type: 'string', description: 'What is missing (German)' },
            recommendation: { type: 'string', description: 'How to close this gap (German)' },
          },
          required: ['gap_type', 'dimension', 'gap_description', 'recommendation'],
          additionalProperties: false,
        },
        description: 'Knowledge gaps across 3 types: erkenntnisse, profil, perspektive',
      },

      // META
      confidence: {
        type: 'string',
        enum: ['high', 'medium', 'low'],
        description: 'Overall confidence: high=6+ dimensions with multiple sources, medium=4-5, low=<4',
      },
      methodology_note: {
        type: 'string',
        description: 'Brief explanation of how ATLAS arrived at this overview (2-3 sentences, German)',
      },
    },
    required: [
      'narrative', 'core_challenges', 'internal_assessment', 'maturity_profile',
      'market_context', 'strategic_tensions', 'leverage_points', 'knowledge_gaps',
      'confidence', 'methodology_note',
    ],
    additionalProperties: false,
  },
};

// ── Input Types ──────────────────────────────────────────────

export interface StrategicOverviewInput {
  findings: Finding[];
  dimensionSummaries: DimensionSummary[];
  companyContext: {
    name: string;
    industry: string | null;
  };
  research: {
    dimensions: ResearchDimensions;
    overallSummary: string | null;
    detectedIndustry: string | null;
  } | null;
}

// ── Main Function ───────────────────────────────────────────

export async function runStrategicOverview(
  input: StrategicOverviewInput
): Promise<AtlasOverviewResultV3> {
  const { findings, dimensionSummaries, companyContext, research } = input;

  // Build findings context grouped by dimension
  const byDimension = new Map<string, Finding[]>();
  for (const f of findings) {
    const list = byDimension.get(f.dimension) ?? [];
    list.push(f);
    byDimension.set(f.dimension, list);
  }

  const findingsBlock = [...byDimension.entries()]
    .map(([dim, dimFindings]) => {
      const items = dimFindings
        .map((f) => {
          const citations = f.citations
            .map((c) => `    "${c.quote}" — ${c.speaker ?? 'unbekannt'}`)
            .join('\n');
          return `  - [ID: ${f.id}] "${f.title}"
    Beschreibung: ${f.description}
    Severity: ${f.severity ?? 'n/a'} | Confidence: ${f.confidence} | Status: ${f.status}
    Tags: ${f.tags.join(', ')}
    Betroffene Abteilungen: ${f.affected_departments.join(', ') || 'k.A.'}
    Betroffene Prozesse: ${f.affected_processes.join(', ') || 'k.A.'}
    Stakeholder-Ebene: ${f.stakeholder_level ?? 'k.A.'}
    Zitate:
${citations}`;
        })
        .join('\n\n');

      return `\n### Dimension: ${dim} (${dimFindings.length} Findings)\n${items}`;
    })
    .join('\n');

  // Build dimension summaries context
  const summariesBlock = dimensionSummaries.length > 0
    ? dimensionSummaries.map((ds) =>
        `  - ${ds.dimension}: Reifegrad ${ds.reifegrad ?? 'n/a'} | "${ds.key_insight}" (${ds.finding_count} Findings, Confidence: ${ds.confidence})`
      ).join('\n')
    : 'Keine Dimension-Summaries vorhanden.';

  // Build VEGA research context (full dimensions)
  let vegaBlock = 'Keine VEGA-Research-Daten vorhanden.';
  if (research?.dimensions) {
    const d = research.dimensions;
    vegaBlock = `### Unternehmensprofil (VEGA: companyProfile)
  Groesse: ${d.companyProfile?.keyFacts?.size ?? 'unbekannt'}
  Gruendung: ${d.companyProfile?.keyFacts?.founded ?? 'unbekannt'}
  Hauptsitz: ${d.companyProfile?.keyFacts?.headquarters ?? 'unbekannt'}
  Umsatzklasse: ${d.companyProfile?.keyFacts?.revenueClass ?? 'unbekannt'}
  ${d.companyProfile?.content ?? ''}

### Branchenanalyse (VEGA: industryAnalysis)
  Klassifikation: ${d.industryAnalysis?.classification ?? 'unbekannt'}
  Markttrends: ${d.industryAnalysis?.marketTrends?.join(', ') ?? 'k.A.'}
  Wachstumstreiber: ${d.industryAnalysis?.growthDrivers?.join(', ') ?? 'k.A.'}
  ${d.industryAnalysis?.content ?? ''}

### Wettbewerbslandschaft (VEGA: competitiveLandscape)
  Wettbewerber: ${d.competitiveLandscape?.keyCompetitors?.join(', ') ?? 'k.A.'}
  Marktposition: ${d.competitiveLandscape?.marketPosition ?? 'unbekannt'}
  ${d.competitiveLandscape?.content ?? ''}

### Technologie & Digitalisierung (VEGA: technologyDigitalization)
  Bekannte Technologien: ${d.technologyDigitalization?.knownTechnologies?.join(', ') ?? 'k.A.'}
  Digitale Reife: ${d.technologyDigitalization?.digitalMaturityEstimate ?? 'unbekannt'}
  ${d.technologyDigitalization?.content ?? ''}

### Regulatorisches Umfeld (VEGA: regulatoryEnvironment)
  Relevante Regulierungen: ${d.regulatoryEnvironment?.relevantRegulations?.join(', ') ?? 'k.A.'}
  Compliance-Bereiche: ${d.regulatoryEnvironment?.complianceAreas?.join(', ') ?? 'k.A.'}
  ${d.regulatoryEnvironment?.content ?? ''}

### Strategische Herausforderungen (VEGA: strategicChallenges)
  Disruptions-Risiken: ${d.strategicChallenges?.disruptionRisks?.join(', ') ?? 'k.A.'}
  Branchen-Herausforderungen: ${d.strategicChallenges?.industryChallenges?.join(', ') ?? 'k.A.'}
  ${d.strategicChallenges?.content ?? ''}

### KI-Reife & Potenzial (VEGA: aiReadinessPotential)
  Reifegrad-Schaetzung: ${d.aiReadinessPotential?.maturityLevel ?? 'unbekannt'}
  Branchen-Benchmarks: ${d.aiReadinessPotential?.adoptionBenchmarks?.join(', ') ?? 'k.A.'}
  Relevante KI-Use-Cases: ${d.aiReadinessPotential?.relevantAiUseCases?.join(', ') ?? 'k.A.'}
  ${d.aiReadinessPotential?.content ?? ''}`;
  }

  // Coverage analysis
  const dimensionCoverage = [...byDimension.keys()];
  const allDimensions = [
    'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
    'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
  ];
  const missingDimensions = allDimensions.filter((d) => !dimensionCoverage.includes(d));

  // Stakeholder levels present
  const stakeholderLevels = new Set<string>();
  for (const f of findings) {
    if (f.stakeholder_level) stakeholderLevels.add(f.stakeholder_level);
  }
  const allStakeholderLevels = ['operativ', 'management', 'c-level'];
  const missingStakeholders = allStakeholderLevels.filter((l) => !stakeholderLevels.has(l));

  const userMessage = `<company>
Name: ${companyContext.name}
Branche: ${companyContext.industry ?? research?.detectedIndustry ?? 'unbekannt'}
</company>

<vega_research>
${vegaBlock}
${research?.overallSummary ? `\n### Gesamt-Zusammenfassung (VEGA)\n${research.overallSummary}` : ''}
</vega_research>

<dimension_summaries>
${summariesBlock}
</dimension_summaries>

<findings count="${findings.length}" dimensions_covered="${dimensionCoverage.length}/8">
${findingsBlock}
</findings>

<coverage>
Abgedeckte Erkenntnisse-Dimensionen: ${dimensionCoverage.join(', ')}
${missingDimensions.length > 0 ? `Fehlende Dimensionen: ${missingDimensions.join(', ')}` : 'Alle 8 Dimensionen abgedeckt.'}
Stakeholder-Ebenen vertreten: ${[...stakeholderLevels].join(', ') || 'keine angegeben'}
${missingStakeholders.length > 0 ? `Fehlende Stakeholder-Perspektiven: ${missingStakeholders.join(', ')}` : 'Alle Stakeholder-Ebenen vertreten.'}
VEGA-Research vorhanden: ${research ? 'Ja (alle 7 Dimensionen)' : 'Nein'}
</coverage>

Erstelle ein strategisches Gesamtbild v3 basierend auf den ${findings.length} Findings und den VEGA-Research-Daten.

WICHTIG:
- Verwende die EXAKTEN Finding-IDs (UUIDs) aus den Findings oben
- Kernherausforderungen als IST-SOLL-Gap formulieren (nicht nur Zustandsbeschreibung)
- Staerken UND Schwaechen in internal_assessment (nicht nur Defizite!)
- VEGA-Research-Daten fuer market_context UND maturity_profile Benchmarks nutzen
- Spannungsfelder als Gegensatzpaare: "X ↔ Y"
- reasoning_chains mit is_loop und loop_type wo angemessen
- addresses_challenge_indices fuer Traceability (0-basierte Indizes)
- Genau 5 maturity_profile Eintraege (eine pro Reifegrad-Dimension)`;

  // Note: Extended Thinking cannot be combined with forced tool use (API constraint).
  // The system prompt already guides step-by-step reasoning.
  // Use streaming to avoid timeout on large inputs (Anthropic requires streaming for >10min requests).
  const stream = claude.messages.stream({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.synthesis,
    system: OVERVIEW_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
    tools: [STRATEGIC_OVERVIEW_TOOL_V3],
    tool_choice: { type: 'tool', name: 'strategic_overview_v3' },
  });
  const response = await stream.finalMessage();

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Strategic overview output truncated (max_tokens)');
  }

  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    throw new Error('No tool_use block in strategic overview response');
  }

  return block.input as AtlasOverviewResultV3;
}
