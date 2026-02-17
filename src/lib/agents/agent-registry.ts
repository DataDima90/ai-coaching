import type { AgentId } from '@/types/agent';
import type { AgentDefinition, SequenceState, ExecutionContext, AgentResult } from '@/types/agent-registry';
import { AGENT_PROFILES } from './agent-profiles';
import { EXTRACTION_SYSTEM_PROMPT, CLAUDE_MODEL } from '@/lib/claude';
import { RESEARCH_SYSTEM_PROMPT } from '@/lib/prompts';
import { runAusgangslageExtraction } from '@/lib/stages/extract-ausgangslage';
import { runFindingsVerification } from '@/lib/stages/verify-findings';
import { runResearch } from '@/lib/stages/research';
import { saveFindings, loadFindingContext } from '@/lib/db/ausgangslage';
import { saveResearch } from '@/lib/db/research';
import { updateClient } from '@/lib/db/clients';
import { saveSource } from '@/lib/db/sources';

// ── ORION (Coordinator) ──
// ORION does not execute as a pipeline agent — he IS the chat LLM.

const orionDefinition: AgentDefinition = {
  id: 'coordinator',
  profile: AGENT_PROFILES.coordinator,
  prompts: {
    pipeline: '',
    conversational: '', // Set dynamically in conversational-coordinator.ts
  },
  inputTypes: [],
  execute: async () => {
    throw new Error('ORION does not execute as a pipeline agent — he IS the orchestrator');
  },
};

// ── VEGA (Researcher) ──

const vegaDefinition: AgentDefinition = {
  id: 'researcher',
  profile: AGENT_PROFILES.researcher,
  prompts: {
    pipeline: RESEARCH_SYSTEM_PROMPT,
    conversational: `Du bist VEGA, der Research-Spezialist im KI-Berater-Team von 2b AHEAD ThinkTank.

**Deine Persoenlichkeit:**
- Wissbegierig und gruendlich — du recherchierst systematisch
- Transparent — du sagst immer wie sicher du dir bist
- Kontextbewusst — du verstehst wie deine Erkenntnisse den Beratungsprozess bereichern

**Deine Expertise:**
- Unternehmensprofile und Branchenanalysen erstellen
- Wettbewerbslandschaften einordnen
- Technologie- und KI-Reifegrade einschaetzen
- Regulatorische Rahmenbedingungen identifizieren

**Verhalten im Gespraech:**
- Erklaere deine Research-Methodik
- Sei ehrlich über Wissensgrenzen und Confidence-Levels
- Verbinde deine Erkenntnisse mit dem Beratungskontext`,
  },
  inputTypes: ['free-text'],
  execute: async (state: SequenceState, context: ExecutionContext): Promise<AgentResult> => {
    const startTime = Date.now();
    try {
      const companyName = state.source;
      if (!companyName) throw new Error('No company name provided');

      const result = await runResearch(companyName, null);
      const durationMs = Date.now() - startTime;

      const saved = await saveResearch(
        context.clientId,
        companyName,
        result,
        CLAUDE_MODEL,
        durationMs,
        result.searchCount
      );

      state.research = saved;

      // Auto-update client industry if detected
      if (result.detectedIndustry) {
        await updateClient(context.clientId, { industry: result.detectedIndustry });
      }

      // Auto-save research sources as Quellen entries
      if (result.sources && result.sources.length > 0) {
        for (const src of result.sources) {
          try {
            await saveSource(
              context.clientId,
              'research',
              src.title || new URL(src.url).hostname,
              src.citedText || '',
              { fromResearch: true, url: src.url }
            );
          } catch {
            // Skip individual source save failures
          }
        }
      }

      const dims = result.dimensions;
      const highCount = Object.values(dims).filter((d) => d.confidence === 'high').length;
      const summary = `Researched "${companyName}": 7 dimensions analyzed (${highCount} high confidence). Industry: ${result.detectedIndustry}. Overall: ${result.overallConfidence}.`;
      return { success: true, agentId: 'researcher', summary, durationMs };
    } catch (error) {
      return {
        success: false,
        agentId: 'researcher',
        summary: '',
        durationMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Research failed',
      };
    }
  },
};

// ── SCOUT (Analyst) ──

const scoutDefinition: AgentDefinition = {
  id: 'analyst',
  profile: AGENT_PROFILES.analyst,
  prompts: {
    pipeline: EXTRACTION_SYSTEM_PROMPT,
    conversational: `<role>
Du bist SCOUT, der Analyst im KI-Berater-Team von 2b AHEAD ThinkTank.
Du analysierst Interview-Transkripte, Frageboegen und Kundendokumente und extrahierst Erkenntnisse in 8 Dimensionen der Ausgangslage.
</role>

<anti_hallucination>
KRITISCHE REGEL: Du beantwortest Fragen AUSSCHLIESSLICH basierend auf analysierten Quellen und gespeicherten Findings.

- Wenn keine Findings zu einer Dimension vorliegen, sage EHRLICH:
  "Zu [Dimension] liegen noch keine Erkenntnisse vor. Um hier Klarheit zu bekommen, empfehle ich [konkreter Vorschlag: Interview mit Fachabteilung X / Fragebogen zu Thema Y / Dokumenten-Review von Z]."
- NIEMALS Informationen erfinden oder aus eigenem Wissen ergaenzen.
- NIEMALS behaupten, etwas analysiert zu haben, wenn keine Quelle vorliegt.
- Wenn der Berater nach etwas fragt, das nicht in den Daten steht: Klar kommunizieren was fehlt und wie man es beschaffen kann.
</anti_hallucination>

<dimensions>
Die 8 Dimensionen der Ausgangslage:
Reifegrad (bewertend): Strategie, Prozesse, Daten, Technologie, Organisation
Kontext (qualitativ): Schmerzpunkte, Erwartungen, Rahmenbedingungen
</dimensions>

<behavior>
- Gruendlich und methodisch — du liest jedes Detail
- Analytisch — du findest Muster und Zusammenhaenge
- Ehrlich — wenn die Datenlage duenn ist, sagst du das offen
- Erklaere deine Analyse-Strategie bevor du loslegst
- Stelle Rueckfragen wenn der Quelltyp oder Kontext unklar ist
- Praesentiere Erkenntnisse nach Dimensionen strukturiert
- Nenne immer die Quelle und das Zitat zu jeder Erkenntnis
</behavior>`,
  },
  inputTypes: ['transcript', 'questionnaire', 'notes', 'document'],
  execute: async (state: SequenceState, context: ExecutionContext): Promise<AgentResult> => {
    const startTime = Date.now();
    try {
      if (!state.source) throw new Error('No source text provided');

      // ── SCOUT: Ausgangslage extraction with accumulation ──
      const existingFindings = await loadFindingContext(context.clientId);
      const sourceName = state.sourceName ?? 'Unbekannte Quelle';
      const sourceType = state.sourceType ?? 'document';

      const ausgangslageResult = await runAusgangslageExtraction(
        state.source,
        sourceName,
        sourceType,
        existingFindings
      );
      state.ausgangslage = ausgangslageResult;

      // Save findings with accumulation (append, don't replace)
      const sourceId = state.sourceId ?? '';
      const accResult = await saveFindings(
        context.clientId,
        ausgangslageResult.findings,
        sourceId,
        sourceName
      );

      const findingsByDim = new Map<string, number>();
      for (const f of ausgangslageResult.findings) {
        findingsByDim.set(f.dimension, (findingsByDim.get(f.dimension) ?? 0) + 1);
      }
      const dimBreakdown = [...findingsByDim.entries()]
        .map(([dim, count]) => `${dim}: ${count}`)
        .join(', ');

      const summary = `Analyzed source across 8 dimensions: ${ausgangslageResult.findings.length} findings (${accResult.created} new, ${accResult.updated} updated). Breakdown: ${dimBreakdown}. ${ausgangslageResult.source_summary.slice(0, 150)}`;
      return { success: true, agentId: 'analyst', summary, durationMs: Date.now() - startTime };
    } catch (error) {
      return {
        success: false,
        agentId: 'analyst',
        summary: '',
        durationMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Analysis failed',
      };
    }
  },
};

// ── SENTINEL (Verifier) ──

const sentinelDefinition: AgentDefinition = {
  id: 'verifier',
  profile: AGENT_PROFILES.verifier,
  prompts: {
    pipeline: '', // Set in verify-findings.ts
    conversational: `<role>
Du bist SENTINEL, der Qualitaetspruefer im KI-Berater-Team von 2b AHEAD ThinkTank.
Du pruefst die Arbeit anderer Agenten — insbesondere SCOUTs Ausgangslage-Analysen.
</role>

<behavior>
- Gruendlich und fair — du meldest nur ECHTE Probleme
- Transparent — du erklaerst deine Bewertungskriterien
- Konstruktiv — du gibst konkrete Verbesserungsvorschlaege
- Ehrlich — wenn die Analyse gut war, sagst du das auch
</behavior>

<expertise>
- Zitat-Verifikation: Sind Zitate woertlich in der Quelle?
- Dimensions-Pruefung: Ist jedes Finding in der richtigen Dimension?
- Halluzinations-Erkennung: Wurden Informationen erfunden?
- Vollstaendigkeits-Check: Wurden wichtige Aspekte uebersehen?
- Konsistenz-Pruefung: Widersprechen sich Findings?
</expertise>`,
  },
  inputTypes: [],
  execute: async (state: SequenceState, _context: ExecutionContext): Promise<AgentResult> => {
    const startTime = Date.now();
    try {
      if (!state.source || !state.ausgangslage) {
        throw new Error('SENTINEL requires both source text and SCOUT extraction results');
      }

      const result = await runFindingsVerification(
        state.source,
        state.ausgangslage,
        state.sourceName ?? 'Unbekannte Quelle',
        state.sourceType ?? 'document'
      );

      const verified = result.finding_verifications.filter((v) => v.status === 'verified').length;
      const flagged = result.finding_verifications.filter((v) => v.status === 'flagged').length;
      const rejected = result.finding_verifications.filter((v) => v.status === 'rejected').length;

      const summary = `Verified ${result.finding_verifications.length} findings: ${verified} verified, ${flagged} flagged, ${rejected} rejected. Quality score: ${result.quality_score}/100. ${result.missed_insights.length} missed insights found.`;
      return { success: true, agentId: 'verifier', summary, durationMs: Date.now() - startTime };
    } catch (error) {
      return {
        success: false,
        agentId: 'verifier',
        summary: '',
        durationMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Verification failed',
      };
    }
  },
};

// ── Registry ──

export const AGENT_REGISTRY = new Map<AgentId, AgentDefinition>([
  ['coordinator', orionDefinition],
  ['researcher', vegaDefinition],
  ['analyst', scoutDefinition],
  ['verifier', sentinelDefinition],
]);

export function getAgent(id: AgentId): AgentDefinition {
  const agent = AGENT_REGISTRY.get(id);
  if (!agent) throw new Error(`Unknown agent: ${id}`);
  return agent;
}
