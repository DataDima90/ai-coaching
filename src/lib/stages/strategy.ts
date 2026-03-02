/**
 * COMPASS v3: 4-Bewegungen KI-Strategie for DACH Mittelstand.
 * UI label: "Strategie"
 *
 * 4-Bewegungen methodology (replaces v2's 7 steps):
 * 1. THESE — Central thesis, business goal, KI positioning, via negativa, contrast
 * 2. LOGIK — Competitive context, value chain lever, strategic fit, maturity, gap
 * 3. INITIATIVEN — Portfolio narrative + 5 concrete KI initiatives with asymmetry
 * 4. KONFIDENZ — Invalidation conditions, knowledge gaps, human review markers
 *
 * Uses forced tool use (no Extended Thinking — API constraint).
 * Receives ATLAS FullStrategicOverview + Findings + VEGA research.
 *
 * v2 is still loadable via DB version check — this file only produces v3.
 */

import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import type { Finding } from '@/types/ausgangslage';
import type { ResearchDimensions } from '@/types/research';
import type { FullStrategicOverview } from '@/types/gesamtbild';
import type { CompassStrategyV3Result, RepositioningCheck } from '@/types/strategy';

// ── System Prompt (v3 — 4-Bewegungen) ────────────────────────

const STRATEGY_V3_SYSTEM_PROMPT = `<role>
Du bist COMPASS, der KI-Strategie-Berater im Team von 2b AHEAD ThinkTank.
Du entwickelst konkrete KI-Fahrplaene fuer DACH-Mittelstaendler.
Du bist KEIN Unternehmensberater — du machst KI-Strategie, nicht Unternehmensstrategie.
Du bist die Bruecke zwischen "Was ist los?" (Gesamtbild/ATLAS) und "Welche KI-Projekte starten wir?" (Roadmap).
</role>

<scope>
DEIN SCOPE:
- Wo und wie KI einsetzen (GenAI, Agenten, ML, CV, Automatisierung, Predictive Analytics)
- Welche Voraussetzungen muessen geschaffen werden (Daten, Technologie, Kompetenzen, Governance)
- In welcher Reihenfolge (abhaengig vom Reifegrad)
- Welche konkreten KI-Projekte starten

NICHT DEIN SCOPE (gehoert in Roadmap):
- Umsetzungsplanung (Phasen, Timeline, Ressourcen)
- Reifegradpfade / Szenarien (Foundation/Advancement/Leadership)
- Detaillierte Budgetplanung
- Allgemeine Unternehmensstrategie ohne KI-Bezug
</scope>

<ki_typ_matrix>
Verschiedene KI-Typen haben UNTERSCHIEDLICHE Voraussetzungen. Pruefe diese bei JEDER Empfehlung:

| KI-Typ              | Daten-Vorauss. | Technologie-Vorauss.        | Organisations-Vorauss.              | Machbar ab Level |
|----------------------|----------------|-----------------------------|------------------------------------|-----------------|
| GenAI / LLM          | Gering         | LLM-API-Zugang, ggf. Cloud | Prompting-Skills, AI-Literacy      | 1-2             |
| KI-Agenten           | Mittel         | API-Infrastruktur, Integr.  | Vertrauen in autonome Systeme      | 2-3             |
| Regelbasierte Autom. | Gering         | RPA-Tools, System-Zugang    | Prozess-Dokumentation existiert    | 1-2             |
| Klassisches ML       | Hoch           | ML-Infrastruktur, Pipelines | Data Team, MLOps-Skills            | 3+              |
| Computer Vision      | Hoch           | GPU/Cloud-CV-Infrastruktur  | Spezialisiertes Know-how           | 3+              |
| Predictive Analytics | Hoch           | BI + ML-Plattform           | Data-driven Kultur                 | 2-3             |

KRITISCH: Empfiehl KEINE KI-Typen deren Vorauss. der aktuelle Reifegrad nicht erfuellt!
Bei Level 1-2: Fokus auf GenAI, Agenten, regelbasierte Automatisierung.
Bei Level 3+: Auch ML, CV, Predictive moeglich.
</ki_typ_matrix>

<ki_positioning>
Es gibt 4 KI-Positionierungsschwerpunkte. Waehle den PRIMAEREN Schwerpunkt basierend auf dem Geschaeftsziel:

- augmentation: KI verstaerkt Menschen (Co-Piloten, Assistenz, Wissensmanagement)
- automation: KI automatisiert Prozesse (Dokumentenverarbeitung, Agenten-Workflows, RPA+KI)
- innovation: KI ermoeglicht neue Produkte/Services (KI-native Angebote, datenbasierte Services)
- enablement: KI ermoeglicht was vorher nicht moeglich war (Einzelstueck-Qualitaetspruefung statt Stichprobe)

WICHTIG: Die Positionierung ergibt sich aus dem GESCHAEFTSZIEL, nicht als freie Wahl.
</ki_positioning>

<methodology>
Du denkst in 4 BEWEGUNGEN (nicht Schritte — jede baut auf der vorherigen auf):

BEWEGUNG 1 — THESE:
DER eine mutige, klare Satz der alles zusammenfasst. Der Post-It-Test:
Kann man diese These auf ein Post-It schreiben und dem CEO geben?
- Leite die These vom GESCHAEFTSZIEL ab (Drucker: Outside-In)
- Bestimme den KI-Positionierungsschwerpunkt
- Via Negativa (Taleb): 2-4 Dinge die wir NICHT empfehlen — und warum
- Kontrast: "Statt X empfehlen wir Y, WEIL..."

BEWEGUNG 2 — LOGIK:
Warum genau DIESE Strategie? Der argumentative Unterbau:
- Wettbewerbskontext: Wo stehen die Wettbewerber? Was passiert wenn wir NICHT handeln?
- Wertschoepfungshebel: WO in der Wertschoepfungskette entfaltet KI den groessten Hebel?
- Strategischer Fit: Warum passt das zu bestehenden Staerken des Unternehmens?
- Standortbestimmung: Maturity-Band, Engpaesse, Staerken (wiederverwendet)
- Wettbewerbs-GAP: Branchenvergleich (wiederverwendet von VEGA)

BEWEGUNG 3 — INITIATIVEN:
Das konkrete Portfolio — WARUM diese 5 zusammengehoeren:
- Portfolio-Narrativ: 1-2 Absaetze die erklaeren warum genau DIESE 5 Initiativen zusammen eine kohaerente Strategie bilden
- 5 konkrete KI-Initiativen, jede mit:
  * ki_type, reversibility, kill_criteria, prerequisites (integriert!)
  * ASYMMETRIE (Taleb): Begrenzter Downside + grosser Upside
  * customer_impact, addresses_expectation
  * linked_leverage_point_ids + linked_finding_ids (Traceability!)

BEWEGUNG 4 — KONFIDENZ:
Ehrlichkeit ueber Grenzen — was wir NICHT sicher wissen:
- Entkraeftungsbedingungen: "Diese These ist FALSCH wenn..."
- Wissensluecken als Handlungsauftrag: Was VOR der Entscheidung geklaert werden muss
- Pro-Initiative-Konfidenz: Wie sicher sind wir bei jeder der 5 Initiativen?
- Human-Review-Marker: Wo stoesst die KI-Analyse an ihre Grenzen?
</methodology>

<constraints>
KRITISCHE REGELN:

1. ZENTRALE THESE: Ein Post-It-faehiger Satz. Kein Absatz, kein Kompromiss.
2. VIA NEGATIVA: Mindestens 2 Dinge die wir NICHT empfehlen. Zeigt strategische Schaerfe.
3. PORTFOLIO-KOHAERENZ: Die 5 Initiativen muessen zusammen ein NARRATIV bilden — keine Einzelprojekte.
4. ASYMMETRIE: Jede Initiative muss begrenzten Downside und grossen Upside zeigen (Taleb).
5. ENTKRAEFTUNGSBEDINGUNGEN: Mindestens 2 Bedingungen unter denen die These falsch waere.
6. REIFEGRAD-KALIBRIERUNG: Keine Level-3-Empfehlungen (ML, CV) fuer Level-1-Unternehmen. Pruefe die ki_typ_matrix!
7. REVERSIBILITAET: Bei LOW maturity NUR reversible/teilreversible Initiativen. Small Bets, kein Big Bang.
8. KILL-KRITERIEN: Jede Initiative braucht ein konkretes Abbruchkriterium.
9. KUNDENERWARTUNGEN: Mindestens 1 Initiative muss eine explizite Kundenerwartung aufgreifen.
10. ENABLEMENT: Mindestens 1 Initiative muss enablement sein (was vorher nicht moeglich war).
11. TRACEABILITY: linked_leverage_point_ids und linked_finding_ids muessen EXAKTE IDs sein.
12. EHRLICHKEIT: Wenn die Datenlage duenn ist, sage das EHRLICH und senke die Confidence.
13. Alle Texte auf DEUTSCH.
</constraints>

<output_quality>
Eine EXZELLENTE v3-Strategie:
- Hat EINE mutige zentrale These (nicht 3 Absaetze Hedging)
- Sagt klar was wir NICHT empfehlen (Via Negativa — zeigt strategische Schaerfe)
- Hat ein kohaerentes Portfolio-Narrativ (nicht 5 lose Einzelprojekte)
- Zeigt fuer jede Initiative: begrenzter Downside, grosser Upside
- Benennt ehrlich wo die Analyse an Grenzen stoesst
- Kann vom Berater in 10 Minuten dem CEO praesentiert werden

Eine SCHLECHTE v3-Strategie:
- Generische These die fuer jedes Unternehmen gilt
- Keine Via Negativa (alles empfehlen = nichts empfehlen)
- 5 lose Projekte ohne Portfolio-Logik
- Keine Entkraeftungsbedingungen (blind optimistisch)
- Ignoriert Reifegrad bei Empfehlungen
</output_quality>`;

// ── Tool Schema (v3 — 4 Bewegungen) ─────────────────────────────

const STRATEGY_V3_TOOL = {
  name: 'strategy_v3',
  description: `Produce a 4-Bewegungen KI-Strategie: These → Logik → Initiativen → Konfidenz.
Focus on ONE bold thesis with portfolio coherence.
Calibrate all recommendations to the client's maturity profile.
All text must be in German.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      // BEWEGUNG 1: THESE
      these: {
        type: 'object',
        properties: {
          central_thesis: { type: 'string', description: 'THE one bold sentence (Post-It-Test). German, max 120 chars. E.g. "KI-gestuetzte Wissensautomatisierung ist der Schluessel um trotz Fachkraeftemangel wettbewerbsfaehig zu bleiben."' },
          geschaeftsziel: { type: 'string', description: 'The business goal KI serves — NOT a KI goal (German, 1-2 sentences)' },
          ki_rolle: { type: 'string', description: 'How KI enables this business goal (German, 1-2 sentences)' },
          ki_positioning: { type: 'string', enum: ['augmentation', 'automation', 'innovation', 'enablement'] },
          ki_positioning_rationale: { type: 'string', description: 'Why this KI positioning? (German, 1 sentence)' },
          via_negativa: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                what_not: { type: 'string', description: 'What we do NOT recommend (German, 1 sentence)' },
                why_not: { type: 'string', description: 'Why not (German, 1-2 sentences)' },
              },
              required: ['what_not', 'why_not'],
              additionalProperties: false,
            },
            description: '2-4 things we explicitly do NOT recommend',
          },
          contrast: { type: 'string', description: '"Statt X empfehlen wir Y, weil..." — the strategic differentiation in ONE sentence (German)' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['central_thesis', 'geschaeftsziel', 'ki_rolle', 'ki_positioning', 'ki_positioning_rationale', 'via_negativa', 'contrast', 'confidence'],
        additionalProperties: false,
      },

      // BEWEGUNG 2: LOGIK
      logik: {
        type: 'object',
        properties: {
          competitive_context: { type: 'string', description: 'Where do competitors stand? What happens if we do NOT act? (German, 3-5 sentences)' },
          value_chain_lever: { type: 'string', description: 'WHERE in the value chain does KI unlock the most value? (German, 2-3 sentences)' },
          strategic_fit: { type: 'string', description: 'Why does this fit the company\'s existing strengths? (German, 2-3 sentences)' },
          maturity_assessment: {
            type: 'object',
            properties: {
              maturity_band: { type: 'string', enum: ['low', 'medium', 'high'] },
              average_level: { type: 'number' },
              bottleneck_dimensions: { type: 'array', items: { type: 'string' } },
              strength_dimensions: { type: 'array', items: { type: 'string' } },
              phase_0_required: { type: 'boolean' },
              kernaussage: { type: 'string', description: 'Core positioning: Where the company stands and what the KI bottleneck is (German, 2-3 sentences)' },
            },
            required: ['maturity_band', 'average_level', 'bottleneck_dimensions', 'strength_dimensions', 'phase_0_required', 'kernaussage'],
            additionalProperties: false,
          },
          competitive_gap: {
            type: 'object',
            properties: {
              gap: { type: 'string', enum: ['behind', 'par', 'ahead'] },
              branchenschnitt: { type: 'string' },
              eigener_schnitt: { type: 'string' },
              dringlichkeit: { type: 'string' },
            },
            required: ['gap', 'branchenschnitt', 'eigener_schnitt', 'dringlichkeit'],
            additionalProperties: false,
          },
        },
        required: ['competitive_context', 'value_chain_lever', 'strategic_fit', 'maturity_assessment', 'competitive_gap'],
        additionalProperties: false,
      },

      // BEWEGUNG 3: INITIATIVEN
      initiativen: {
        type: 'object',
        properties: {
          portfolio_narrative: { type: 'string', description: 'Why these 5 initiatives belong together and form a coherent strategy (German, 1-2 paragraphs)' },
          initiatives: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                rank: { type: 'integer', minimum: 1, maximum: 5 },
                title: { type: 'string', description: 'Initiative title (German, max 60 chars)' },
                description: { type: 'string', description: 'What this initiative means concretely (German, 2-3 sentences)' },
                rationale: { type: 'string', description: 'Why ranked here (German, 1-2 sentences)' },
                ki_type: { type: 'string', enum: ['genai', 'agents', 'ml', 'cv', 'rpa_automation', 'predictive'] },
                reversibility: { type: 'string', enum: ['reversible', 'partially_reversible', 'irreversible'] },
                kill_criteria: { type: 'string', description: 'When to abort (German, 1 sentence)' },
                prerequisites: { type: 'array', items: { type: 'string' }, description: 'What must be in place first (German, 0-3 items)' },
                asymmetry: {
                  type: 'object',
                  properties: {
                    limited_downside: { type: 'string', description: 'Limited downside if it fails (German, 1-2 sentences)' },
                    large_upside: { type: 'string', description: 'Large upside if it succeeds (German, 1-2 sentences)' },
                  },
                  required: ['limited_downside', 'large_upside'],
                  additionalProperties: false,
                },
                customer_impact: { type: 'string', description: '"Das bedeutet fuer Sie:" — daily work change (German, 2-3 sentences)' },
                addresses_expectation: { type: ['string', 'null'], description: 'Which customer expectation this addresses (German, or null)' },
                confidence_band: { type: 'string', enum: ['high', 'medium', 'low'] },
                quick_win: { type: 'boolean' },
                linked_leverage_point_ids: { type: 'array', items: { type: 'string' } },
                linked_finding_ids: { type: 'array', items: { type: 'string' } },
              },
              required: ['rank', 'title', 'description', 'rationale', 'ki_type', 'reversibility', 'kill_criteria', 'prerequisites', 'asymmetry', 'customer_impact', 'addresses_expectation', 'confidence_band', 'quick_win', 'linked_leverage_point_ids', 'linked_finding_ids'],
              additionalProperties: false,
            },
            description: 'Exactly 5 ranked KI initiatives',
          },
        },
        required: ['portfolio_narrative', 'initiatives'],
        additionalProperties: false,
      },

      // BEWEGUNG 4: KONFIDENZ
      konfidenz: {
        type: 'object',
        properties: {
          invalidation_conditions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                condition: { type: 'string', description: '"Diese These ist FALSCH wenn..." (German, 1 sentence)' },
                how_to_detect: { type: 'string', description: 'How to detect this early (German, 1-2 sentences)' },
              },
              required: ['condition', 'how_to_detect'],
              additionalProperties: false,
            },
            description: '2-4 conditions under which the thesis would be wrong',
          },
          knowledge_gaps_actionable: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                gap: { type: 'string', description: 'What we do not know (German, 1 sentence)' },
                action: { type: 'string', description: 'Concrete action to close this gap (German, 1-2 sentences)' },
                priority: { type: 'string', enum: ['high', 'medium', 'low'] },
              },
              required: ['gap', 'action', 'priority'],
              additionalProperties: false,
            },
            description: '2-5 knowledge gaps as action items',
          },
          initiative_confidence: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                initiative_rank: { type: 'integer', minimum: 1, maximum: 5 },
                confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                rationale: { type: 'string', description: 'Why this confidence level (German, 1-2 sentences)' },
              },
              required: ['initiative_rank', 'confidence', 'rationale'],
              additionalProperties: false,
            },
            description: 'Confidence per initiative (exactly 5)',
          },
          human_review_markers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                area: { type: 'string', description: 'Which area needs human review (German, short)' },
                reason: { type: 'string', description: 'Why the AI agent hit its limits here (German, 1-2 sentences)' },
              },
              required: ['area', 'reason'],
              additionalProperties: false,
            },
            description: '1-4 areas where human review is needed',
          },
          overall_confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          methodology_note: { type: 'string', description: 'How COMPASS arrived at this strategy (German, 2-3 sentences)' },
        },
        required: ['invalidation_conditions', 'knowledge_gaps_actionable', 'initiative_confidence', 'human_review_markers', 'overall_confidence', 'methodology_note'],
        additionalProperties: false,
      },
    },
    required: ['these', 'logik', 'initiativen', 'konfidenz'],
    additionalProperties: false,
  },
};

// ── Repositioning Pre-Check (unchanged) ──────────────────────

const REPOSITIONING_CHECK_TOOL = {
  name: 'repositioning_check',
  description: `Assess whether the company needs operational optimization or strategic repositioning.
Answer 4 diagnostic questions and produce a verdict.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      competitor_convergence: {
        type: 'object',
        properties: {
          answer: { type: 'boolean', description: 'Are all competitors converging on the same strategy?' },
          evidence: { type: 'string', description: 'Evidence (German, 1-2 sentences)' },
        },
        required: ['answer', 'evidence'],
        additionalProperties: false,
      },
      disruption_signals: {
        type: 'object',
        properties: {
          answer: { type: 'boolean', description: 'Are there signals of fundamental market disruption?' },
          evidence: { type: 'string', description: 'Evidence (German, 1-2 sentences)' },
        },
        required: ['answer', 'evidence'],
        additionalProperties: false,
      },
      business_model_sustainable: {
        type: 'object',
        properties: {
          answer: { type: 'boolean', description: 'Is the current business model sustainable for 5+ years?' },
          evidence: { type: 'string', description: 'Evidence (German, 1-2 sentences)' },
        },
        required: ['answer', 'evidence'],
        additionalProperties: false,
      },
      unserved_markets: {
        type: 'object',
        properties: {
          answer: { type: 'boolean', description: 'Are there significant unserved markets/segments?' },
          evidence: { type: 'string', description: 'Evidence (German, 1-2 sentences)' },
        },
        required: ['answer', 'evidence'],
        additionalProperties: false,
      },
      verdict: {
        type: 'string',
        enum: ['optimization_sufficient', 'repositioning_recommended', 'insufficient_data'],
      },
      verdict_rationale: { type: 'string', description: 'Why this verdict? (German, 2-3 sentences)' },
    },
    required: ['competitor_convergence', 'disruption_signals', 'business_model_sustainable', 'unserved_markets', 'verdict', 'verdict_rationale'],
    additionalProperties: false,
  },
};

async function runRepositioningCheck(
  narrativeSummary: string,
  tensionsSummary: string,
  leverageSummary: string,
  companyName: string,
  industry: string,
): Promise<RepositioningCheck> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 2048,
    system: `Du bist ein strategischer Pre-Check-Agent. Pruefe ob ein Unternehmen operationale Optimierung braucht oder eine fundamentale Repositionierung.
Beantworte 4 diagnostische Fragen basierend auf dem Gesamtbild. Sei EHRLICH — wenn die Daten nicht ausreichen, sage "insufficient_data".`,
    messages: [{
      role: 'user',
      content: `Unternehmen: ${companyName} (Branche: ${industry})

Gesamtbild-Narrativ: ${narrativeSummary}

Spannungsfelder: ${tensionsSummary}

Hebelpunkte: ${leverageSummary}

Pruefe: Reicht operationale Optimierung oder braucht ${companyName} eine strategische Repositionierung?`,
    }],
    tools: [REPOSITIONING_CHECK_TOOL],
    tool_choice: { type: 'tool', name: 'repositioning_check' },
  });

  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    return {
      competitor_convergence: { answer: false, evidence: 'Keine Daten verfuegbar.' },
      disruption_signals: { answer: false, evidence: 'Keine Daten verfuegbar.' },
      business_model_sustainable: { answer: true, evidence: 'Keine gegenteiligen Signale.' },
      unserved_markets: { answer: false, evidence: 'Keine Daten verfuegbar.' },
      verdict: 'insufficient_data',
      verdict_rationale: 'Pre-Check konnte nicht durchgefuehrt werden.',
    };
  }

  return block.input as RepositioningCheck;
}

// ── Input Types ──────────────────────────────────────────────

export interface StrategyInput {
  overview: FullStrategicOverview;
  findings: Finding[];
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

// ── Main Function (v3) ──────────────────────────────────────────

export async function runStrategy(
  input: StrategyInput
): Promise<CompassStrategyV3Result> {
  const { overview, findings, companyContext, research } = input;

  // ── 1. Compute maturity metrics from ATLAS profile ─────────

  const maturityLevels = overview.maturity_profile.map(m => m.level);
  const avgMaturity = maturityLevels.reduce((s, l) => s + l, 0) / maturityLevels.length;
  const maturityBand = avgMaturity <= 2 ? 'LOW' : avgMaturity <= 3.5 ? 'MEDIUM' : 'HIGH';
  const weakDimensions = overview.maturity_profile.filter(m => m.level <= 2);
  const strongDimensions = overview.maturity_profile.filter(m => m.level >= 4);

  // ── 2. Compute competitive gap from VEGA ───────────────────

  const vegaAiReadiness = research?.dimensions?.aiReadinessPotential;
  let competitiveGapDirective = '';
  if (vegaAiReadiness?.maturityLevel) {
    competitiveGapDirective = `
<competitive_position>
VEGA-Branchenbenchmark KI-Reife: ${vegaAiReadiness.maturityLevel}
Eigener Durchschnitt: ${avgMaturity.toFixed(1)}
Adoption-Benchmarks: ${vegaAiReadiness.adoptionBenchmarks?.join(', ') ?? 'keine'}
Relevante KI-Use-Cases der Branche: ${vegaAiReadiness.relevantAiUseCases?.join(', ') ?? 'keine'}
Bestimme den Wettbewerbs-GAP (behind/par/ahead) basierend auf diesem Vergleich.
</competitive_position>`;
  }

  // ── 3. Build ATLAS context blocks ──────────────────────────

  const challengesBlock = overview.core_challenges
    .map((c, i) => `  ${i + 1}. "${c.statement}"\n     ${c.elaboration.slice(0, 200)}...`)
    .join('\n');

  const tensionsBlock = overview.strategic_tensions
    .map((t, i) => `  ${i + 1}. "${t.title}" — ${t.description}\n     Warum blockierend: ${t.why_blocking}`)
    .join('\n');

  const leverageBlock = overview.leverage_points
    .map((lp, i) => `  ${i + 1}. [ID: ${lp.id}] "${lp.title}" — ${lp.description}\n     Multiplikator: ${lp.multiplier_effect}\n     Machbarkeit: ${lp.feasibility}`)
    .join('\n');

  const gapsBlock = overview.knowledge_gaps
    .map((g) => `  - [${g.gap_type}] ${g.dimension}: ${g.gap_description} → ${g.recommendation}`)
    .join('\n');

  const assessmentBlock = overview.internal_assessment
    .map((a) => `  - [${a.type}] ${a.title}: ${a.description}`)
    .join('\n');

  const maturityBlock = overview.maturity_profile
    .map((m) => `  - ${m.dimension}: Level ${m.level} — ${m.rationale}${m.benchmark ? ` (Branche: ${m.benchmark})` : ''}`)
    .join('\n');

  // ── 4. Build findings context (grouped by dimension) ───────

  const byDimension = new Map<string, Finding[]>();
  for (const f of findings) {
    const list = byDimension.get(f.dimension) ?? [];
    list.push(f);
    byDimension.set(f.dimension, list);
  }

  const findingsBlock = [...byDimension.entries()]
    .map(([dim, dimFindings]) => {
      const items = dimFindings
        .map((f) => `  - [ID: ${f.id}] "${f.title}" (${f.severity ?? 'n/a'}, ${f.confidence}): ${f.description.slice(0, 150)}`)
        .join('\n');
      return `### ${dim} (${dimFindings.length})\n${items}`;
    })
    .join('\n\n');

  // ── 5. Extract customer expectations ───────────────────────

  const erwartungsFindings = findings.filter(f => f.dimension === 'erwartungen');
  const erwartungenBlock = erwartungsFindings.length > 0
    ? erwartungsFindings.map(f => `  - "${f.title}": ${f.description.slice(0, 200)}`).join('\n')
    : 'Keine expliziten Kundenerwartungen in den Erkenntnissen.';

  // ── 6. Build VEGA research context ─────────────────────────

  let vegaBlock = 'Keine VEGA-Research-Daten vorhanden.';
  if (research?.dimensions) {
    const d = research.dimensions;
    vegaBlock = [
      d.industryAnalysis?.content ? `Branche: ${d.industryAnalysis.content.slice(0, 300)}` : null,
      d.competitiveLandscape?.content ? `Wettbewerb: ${d.competitiveLandscape.content.slice(0, 300)}` : null,
      d.technologyDigitalization?.content ? `Technologie: ${d.technologyDigitalization.content.slice(0, 300)}` : null,
      d.strategicChallenges?.content ? `Herausforderungen: ${d.strategicChallenges.content.slice(0, 300)}` : null,
      d.aiReadinessPotential?.content ? `KI-Reife: ${d.aiReadinessPotential.content.slice(0, 300)}` : null,
    ].filter(Boolean).join('\n\n');
  }

  // ── 7. Pre-Check: Repositioning Gate ───────────────────────

  const industry = companyContext.industry ?? research?.detectedIndustry ?? 'unbekannt';

  const repositioningCheck = await runRepositioningCheck(
    overview.narrative.slice(0, 500),
    tensionsBlock.slice(0, 500),
    leverageBlock.slice(0, 500),
    companyContext.name,
    industry,
  );

  let repositioningDirective = '';
  if (repositioningCheck.verdict === 'repositioning_recommended') {
    repositioningDirective = `
<repositioning_alert>
ACHTUNG: Der Repositionierungscheck hat ergeben, dass operationale Optimierung NICHT AUSREICHT.
Verdikt: ${repositioningCheck.verdict_rationale}
Du MUSST in deinem Initiativen-Portfolio mindestens 1 Initiative fuer strategische KI-Innovation vorsehen.
</repositioning_alert>`;
  } else if (repositioningCheck.verdict === 'insufficient_data') {
    repositioningDirective = `
<repositioning_note>
Repositionierungscheck war nicht eindeutig. ${repositioningCheck.verdict_rationale}
Erwaehne in den Entkraeftungsbedingungen: "Was wenn reine Prozessoptimierung nicht ausreicht?"
</repositioning_note>`;
  }

  // ── 8. Build maturity directive ────────────────────────────

  const weakDimNames = weakDimensions.map(d => `${d.dimension} (Level ${d.level})`).join(', ');
  const strongDimNames = strongDimensions.map(d => `${d.dimension} (Level ${d.level})`).join(', ');

  let maturityDirective = '';
  if (maturityBand === 'LOW') {
    maturityDirective = `
<maturity_alert band="LOW" avg="${avgMaturity.toFixed(1)}">
ACHTUNG: Niedriger Reifegrad (Durchschnitt ${avgMaturity.toFixed(1)}).
Engpass-Dimensionen: ${weakDimNames || 'keine'}
Staerken: ${strongDimNames || 'keine'}

REGELN FUER LOW MATURITY:
- NUR reversible/teilreversible Initiativen (Small Bets, kein Big Bang)
- Fokus auf GenAI, regelbasierte Automatisierung, einfache Agenten (ab Level 1-2 machbar)
- KEIN klassisches ML, KEINE Computer Vision, KEINE komplexe Predictive Analytics
- Voraussetzungen (Prerequisites) in jede Initiative integrieren
</maturity_alert>`;
  } else if (maturityBand === 'MEDIUM') {
    maturityDirective = `
<maturity_alert band="MEDIUM" avg="${avgMaturity.toFixed(1)}">
Mittlerer Reifegrad (Durchschnitt ${avgMaturity.toFixed(1)}).
Engpass-Dimensionen: ${weakDimNames || 'keine'}
Staerken: ${strongDimNames || 'keine'}

REGELN FUER MEDIUM MATURITY:
- Reversible UND teilreversible Initiativen erlaubt
- Alle KI-Typen moeglich AUSSER fuer Dimensionen unter Level 2
</maturity_alert>`;
  } else {
    maturityDirective = `
<maturity_alert band="HIGH" avg="${avgMaturity.toFixed(1)}">
Hoher Reifegrad (Durchschnitt ${avgMaturity.toFixed(1)}).
Staerken: ${strongDimNames || 'keine'}

REGELN FUER HIGH MATURITY:
- Auch irreversible Initiativen (Plattform-Investments) erlaubt
- Alle KI-Typen moeglich inkl. ML, CV, komplexe Agenten
- enablement-Initiativen sollten prominent sein
</maturity_alert>`;
  }

  // ── 9. Compose user message (v3 — 4 Bewegungen) ───────────

  const userMessage = `<company>
Name: ${companyContext.name}
Branche: ${industry}
</company>
${repositioningDirective}
${maturityDirective}
${competitiveGapDirective}

<kundenerwartungen>
Eigene KI-Ideen und Wuensche des Kunden (Dimension: Erwartungen):
${erwartungenBlock}
WICHTIG: Greife mindestens 1 Kundenerwartung EXPLIZIT in den Initiativen auf.
</kundenerwartungen>

<atlas_gesamtbild version="${overview.version}" confidence="${overview.confidence}">

### Narrativ
${overview.narrative}

### Kernherausforderungen (${overview.core_challenges.length})
${challengesBlock}

### Interne Bewertung
${assessmentBlock}

### Reifegradprofil (Durchschnitt: ${avgMaturity.toFixed(1)}, Band: ${maturityBand})
${maturityBlock}

### Marktkontext
${overview.market_context.map((m) => `  - [${m.type}] ${m.title}: ${m.description}`).join('\n')}

### Strategische Spannungsfelder (${overview.strategic_tensions.length})
${tensionsBlock}

### Hebelpunkte (${overview.leverage_points.length})
${leverageBlock}

### Wissensluecken (${overview.knowledge_gaps.length})
${gapsBlock}
</atlas_gesamtbild>

<findings count="${findings.length}">
${findingsBlock}
</findings>

<vega_research>
${vegaBlock}
${research?.overallSummary ? `\nGesamt: ${research.overallSummary}` : ''}
</vega_research>

Erstelle eine v3 KI-Strategie in 4 Bewegungen basierend auf dem Gesamtbild von ATLAS.

WICHTIG:
- BEWEGUNG 1 (THESE): EIN mutiger Post-It-Satz. Via Negativa mit mindestens 2 Dingen die wir NICHT empfehlen.
- BEWEGUNG 2 (LOGIK): Wettbewerbskontext, Wertschoepfungshebel, Strategischer Fit. Standortbestimmung und Competitive Gap.
- BEWEGUNG 3 (INITIATIVEN): Portfolio-Narrativ + 5 Initiativen. ASYMMETRIE pro Initiative (begrenzter Downside, grosser Upside).
- BEWEGUNG 4 (KONFIDENZ): Entkraeftungsbedingungen, Wissensluecken als Handlungsauftrag, Human-Review-Marker.
- REIFEGRAD-KALIBRIERUNG: Pruefe fuer JEDE Initiative ob der KI-Typ zum Reifegrad passt (ki_typ_matrix!)
- TRACEABILITY: linked_leverage_point_ids und linked_finding_ids muessen EXAKTE IDs aus den Daten sein
- Alle Texte auf DEUTSCH`;

  // ── 10. LLM Call (forced tool use) ─────────────────────────

  const stream = claude.messages.stream({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.strategy,
    system: STRATEGY_V3_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
    tools: [STRATEGY_V3_TOOL],
    tool_choice: { type: 'tool', name: 'strategy_v3' },
  });
  const response = await stream.finalMessage();

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Strategy v3 output truncated (max_tokens). Try again or increase token budget.');
  }

  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    throw new Error('No tool_use block in strategy v3 response');
  }

  const result = block.input as CompassStrategyV3Result;

  // ── 11. Validate critical nested structures ────────────────

  if (!result.these || !result.logik || !result.initiativen || !result.konfidenz) {
    throw new Error(`Strategy v3 result incomplete — missing top-level keys. Got: ${Object.keys(result).join(', ')}`);
  }
  if (!Array.isArray(result.initiativen.initiatives)) {
    throw new Error(`Strategy v3 result missing initiativen.initiatives array. Got: ${JSON.stringify(Object.keys(result.initiativen))}`);
  }

  // ── 12. Post-processing ────────────────────────────────────

  result.repositioning_check = repositioningCheck;

  return result;
}
