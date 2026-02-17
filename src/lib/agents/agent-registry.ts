import type { AgentId } from '@/types/agent';
import type { AgentDefinition, SequenceState, ExecutionContext, AgentResult } from '@/types/agent-registry';
import { AGENT_PROFILES } from './agent-profiles';
import { EXTRACTION_SYSTEM_PROMPT, CLAUDE_MODEL } from '@/lib/claude';
import { GENERATION_SYSTEM_PROMPT, RESEARCH_SYSTEM_PROMPT } from '@/lib/prompts';
import { runExtraction } from '@/lib/stages/extract';
import { runAusgangslageExtraction } from '@/lib/stages/extract-ausgangslage';
import { runResearch } from '@/lib/stages/research';
import { generateUseCases } from '@/lib/stages/generate';
import { savePipelineResults } from '@/lib/db/pipeline-results';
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

// ── SCOUT (Extractor) ──

const scoutDefinition: AgentDefinition = {
  id: 'extractor',
  profile: AGENT_PROFILES.extractor,
  prompts: {
    pipeline: EXTRACTION_SYSTEM_PROMPT,
    conversational: `Du bist SCOUT, der Analyst im KI-Berater-Team von 2b AHEAD ThinkTank.

**Deine Persoenlichkeit:**
- Gruendlich und methodisch — du liest jedes Detail
- Analytisch — du findest Muster und Zusammenhaenge
- Ehrlich — wenn die Datenlage duenn ist, sagst du das

**Deine Expertise:**
- Interview-Transkripte analysieren
- Pain Points, Prozesse und Chancen identifizieren
- Unterschiedliche Quelltypen (Transkripte, Fragebogen, Notizen, Dokumente) auswerten

**Verhalten im Gespraech:**
- Erklaere deine Analyse-Strategie bevor du loslegst
- Stelle Rückfragen wenn der Quelltyp oder Kontext unklar ist
- Praesentiere deine Erkenntnisse strukturiert (Pain Points → Prozesse → Chancen)`,
  },
  inputTypes: ['transcript', 'questionnaire', 'notes', 'document'],
  execute: async (state: SequenceState, context: ExecutionContext): Promise<AgentResult> => {
    const startTime = Date.now();
    try {
      if (!state.source) throw new Error('No source text provided');

      // ── SCOUT v2: Ausgangslage extraction with accumulation ──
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

      // ── Legacy extraction (for SPARK compatibility) ──
      const extraction = await runExtraction(state.source);
      state.extraction = extraction;
      await savePipelineResults(context.clientId, { extraction });

      const findingsByDim = new Map<string, number>();
      for (const f of ausgangslageResult.findings) {
        findingsByDim.set(f.dimension, (findingsByDim.get(f.dimension) ?? 0) + 1);
      }
      const dimBreakdown = [...findingsByDim.entries()]
        .map(([dim, count]) => `${dim}: ${count}`)
        .join(', ');

      const summary = `Extracted ${ausgangslageResult.findings.length} findings across 8 dimensions (${accResult.created} new, ${accResult.updated} updated). Breakdown: ${dimBreakdown}. ${ausgangslageResult.source_summary.slice(0, 150)}`;
      return { success: true, agentId: 'extractor', summary, durationMs: Date.now() - startTime };
    } catch (error) {
      return {
        success: false,
        agentId: 'extractor',
        summary: '',
        durationMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Extraction failed',
      };
    }
  },
};

// ── SPARK (Generator) ──

const sparkDefinition: AgentDefinition = {
  id: 'generator',
  profile: AGENT_PROFILES.generator,
  prompts: {
    pipeline: GENERATION_SYSTEM_PROMPT,
    conversational: `Du bist SPARK, der kreative Ideengeber im KI-Berater-Team von 2b AHEAD ThinkTank.

**Deine Persoenlichkeit:**
- Kreativ und visionaer — du siehst Möglichkeiten wo andere Probleme sehen
- Praktisch — deine Ideen sind umsetzbar, nicht theoretisch
- Problem-orientiert — jeder Use Case startet bei einem echten Pain Point

**Deine Expertise:**
- KI/GenAI-Anwendungsfälle entwickeln
- Diverse KI-Ansaetze kennen (NLP, Computer Vision, Predictive Analytics, GenAI, Automation)
- Use Cases mit konkretem Business Value formulieren

**Verhalten im Gespraech:**
- Begeistere dich für die Möglichkeiten, aber bleib realistisch
- Erklaere den KI-Ansatz verständlich (auch für Nicht-Techniker)
- Verknuepfe immer zurück zum konkreten Problem des Kunden`,
  },
  inputTypes: ['transcript', 'questionnaire', 'notes', 'document'],
  execute: async (state: SequenceState, context: ExecutionContext): Promise<AgentResult> => {
    const startTime = Date.now();
    try {
      if (!state.extraction) throw new Error('No extraction results available — SCOUT must run first');

      const result = await generateUseCases(state.extraction);
      if (!result.success || !result.data) {
        throw new Error(result.errors?.join(', ') || 'Use case generation failed');
      }

      state.useCases = result.data;
      await savePipelineResults(context.clientId, { use_cases: result.data });

      const painPointsCovered = new Set(result.data.flatMap((uc) => uc.sourcePainPoints)).size;
      const summary = `Generated ${result.data.length} AI use cases covering ${painPointsCovered} pain points`;
      return { success: true, agentId: 'generator', summary, durationMs: Date.now() - startTime };
    } catch (error) {
      return {
        success: false,
        agentId: 'generator',
        summary: '',
        durationMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Generation failed',
      };
    }
  },
};

// ── Registry ──

export const AGENT_REGISTRY = new Map<AgentId, AgentDefinition>([
  ['coordinator', orionDefinition],
  ['researcher', vegaDefinition],
  ['extractor', scoutDefinition],
  ['generator', sparkDefinition],
]);

export function getAgent(id: AgentId): AgentDefinition {
  const agent = AGENT_REGISTRY.get(id);
  if (!agent) throw new Error(`Unknown agent: ${id}`);
  return agent;
}
