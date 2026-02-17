import Anthropic from '@anthropic-ai/sdk';
import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { RESEARCH_SYSTEM_PROMPT } from '@/lib/prompts';
import { ClientResearchResultSchema } from '@/lib/schemas';
import type { ResearchDimensions, ResearchConfidence, ResearchSource } from '@/types/research';

export interface ResearchResult {
  detectedIndustry: string;
  overallSummary: string;
  overallConfidence: ResearchConfidence;
  keyHighlights: string[];
  dimensions: ResearchDimensions;
  searchCount: number;
  sources: ResearchSource[];
}

// JSON Schema for the research_company tool (matches ClientResearchResultSchema)
const RESEARCH_TOOL_SCHEMA = {
  type: 'object' as const,
  properties: {
    detectedIndustry: { type: 'string', description: 'Detected industry classification (e.g. "Automotive", "FinTech")' },
    overallSummary: { type: 'string', description: 'Executive summary of all research findings (3-5 sentences)' },
    overallConfidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    keyHighlights: {
      type: 'array',
      items: { type: 'string' },
      description: '5-8 short key facts about the company, each prefixed with a fitting emoji. Mix of hard facts (founding year, HQ, size) and strategic highlights (partnerships, vision, market position, tech stack). Each item max 60 chars. Example: "🤝 Strategische Partnerschaft mit XY", "☁️ Cloud-native Infrastruktur (AWS)", "📈 Wachstumsphase mit 30% YoY"',
    },
    dimensions: {
      type: 'object',
      properties: {
        companyProfile: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            keyFacts: {
              type: 'object',
              properties: {
                size: { type: ['string', 'null'] },
                founded: { type: ['string', 'null'] },
                headquarters: { type: ['string', 'null'] },
                revenueClass: { type: ['string', 'null'] },
              },
              required: ['size', 'founded', 'headquarters', 'revenueClass'],
            },
            sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs from the research that support this dimension' },
          },
          required: ['content', 'confidence', 'keyFacts'],
        },
        industryAnalysis: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            classification: { type: 'string' },
            marketTrends: { type: 'array', items: { type: 'string' } },
            growthDrivers: { type: 'array', items: { type: 'string' } },
            sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs from the research that support this dimension' },
          },
          required: ['content', 'confidence', 'classification', 'marketTrends', 'growthDrivers'],
        },
        competitiveLandscape: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            keyCompetitors: { type: 'array', items: { type: 'string' } },
            marketPosition: { type: 'string' },
            sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs from the research that support this dimension' },
          },
          required: ['content', 'confidence', 'keyCompetitors', 'marketPosition'],
        },
        technologyDigitalization: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            knownTechnologies: { type: 'array', items: { type: 'string' } },
            digitalMaturityEstimate: { type: 'string' },
            sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs from the research that support this dimension' },
          },
          required: ['content', 'confidence', 'knownTechnologies', 'digitalMaturityEstimate'],
        },
        regulatoryEnvironment: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            relevantRegulations: { type: 'array', items: { type: 'string' } },
            complianceAreas: { type: 'array', items: { type: 'string' } },
            sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs from the research that support this dimension' },
          },
          required: ['content', 'confidence', 'relevantRegulations', 'complianceAreas'],
        },
        strategicChallenges: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            disruptionRisks: { type: 'array', items: { type: 'string' } },
            industryChallenges: { type: 'array', items: { type: 'string' } },
            sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs from the research that support this dimension' },
          },
          required: ['content', 'confidence', 'disruptionRisks', 'industryChallenges'],
        },
        aiReadinessPotential: {
          type: 'object',
          properties: {
            content: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            maturityLevel: { type: 'string' },
            adoptionBenchmarks: { type: 'array', items: { type: 'string' } },
            relevantAiUseCases: { type: 'array', items: { type: 'string' } },
            sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs from the research that support this dimension' },
          },
          required: ['content', 'confidence', 'maturityLevel', 'adoptionBenchmarks', 'relevantAiUseCases'],
        },
      },
      required: [
        'companyProfile', 'industryAnalysis', 'competitiveLandscape',
        'technologyDigitalization', 'regulatoryEnvironment',
        'strategicChallenges', 'aiReadinessPotential',
      ],
    },
  },
  required: ['detectedIndustry', 'overallSummary', 'overallConfidence', 'keyHighlights', 'dimensions'],
};

/**
 * VEGA: Research a company using Anthropic's native web search + structured output.
 *
 * Two-phase approach:
 * 1. Web search phase: Claude searches the web for company info (auto tool choice)
 * 2. Structuring phase: Claude synthesizes findings into 7 dimensions (forced tool use)
 */
export async function runResearch(
  companyName: string,
  knownIndustry: string | null
): Promise<ResearchResult> {
  // ── Phase 1: Web Search ──
  const searchMessages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `Recherchiere das Unternehmen "${companyName}"${knownIndustry ? ` (Branche: ${knownIndustry})` : ''}.

Suche nach folgenden Informationen:
1. Unternehmensprofil: Größe, Gründungsjahr, Hauptsitz, Umsatzklasse
2. Branche und Marktposition
3. Wichtigste Wettbewerber
4. Technologie-Stack und Digitalisierungsgrad
5. Regulatorisches Umfeld der Branche
6. Aktuelle strategische Herausforderungen
7. KI-Einsatz und KI-Potenzial in der Branche

Führe mehrere gezielte Suchanfragen durch um ein vollständiges Bild zu erhalten.`,
    },
  ];

  const searchResponse = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.research,
    system: RESEARCH_SYSTEM_PROMPT,
    messages: searchMessages,
    tools: [
      {
        type: 'web_search_20250305',
        name: 'web_search',
        max_uses: 5,
      },
    ],
  });

  const searchCount = (searchResponse.usage as { server_tool_use?: { web_search_requests?: number } })
    .server_tool_use?.web_search_requests ?? 0;

  // ── Extract citations from web search response ──
  const allCitations: ResearchSource[] = [];
  for (const block of searchResponse.content) {
    if (block.type === 'text' && block.citations) {
      for (const citation of block.citations) {
        if (citation.type === 'web_search_result_location') {
          allCitations.push({
            url: citation.url,
            title: citation.title ?? '',
            citedText: citation.cited_text,
          });
        }
      }
    }
  }
  // Deduplicate by URL (keep first occurrence)
  const uniqueSources = [...new Map(allCitations.map((s) => [s.url, s])).values()];

  // Collect all text from the search response
  const searchContent = searchResponse.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n\n');

  // ── Phase 2: Structure into 7 dimensions ──
  const structureResponse = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.research,
    system: RESEARCH_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Basierend auf folgender Recherche über "${companyName}", strukturiere die Ergebnisse in das research_company Format.

RECHERCHE-ERGEBNISSE:
${searchContent}

VERFÜGBARE QUELLEN (URLs):
${uniqueSources.map((s, i) => `[${i + 1}] ${s.url} — ${s.title}`).join('\n')}

WICHTIG:
- Setze die Confidence pro Dimension basierend auf der Qualität der gefundenen Informationen
- Wenn du für eine Dimension wenig gefunden hast, setze confidence auf "low"
- Erfinde keine Fakten — nutze nur was die Recherche ergeben hat
- Für jede Dimension: Trage in sourceUrls die URLs ein, die diese Dimension stützen (nur aus der obigen Liste)
- keyHighlights: Erstelle 5-8 prägende Key Facts über das Unternehmen. Jeder Eintrag beginnt mit einem passenden Emoji. Mix aus harten Fakten (Gründung, Standort, Größe) und strategischen Highlights (Partnerschaften, Vision, Marktposition, Tech-Stack, aktuelle Phase). Maximal 60 Zeichen pro Eintrag. Beispiele: "🤝 Strategische Partnerschaft mit XY", "☁️ Cloud-native Infrastruktur (AWS)", "📈 Starkes Wachstum in der DACH-Region"
- Antworte auf Deutsch`,
      },
    ],
    tools: [
      {
        name: 'research_company',
        description: 'Structured company research across 7 dimensions',
        input_schema: RESEARCH_TOOL_SCHEMA,
      },
    ],
    tool_choice: { type: 'tool', name: 'research_company' },
  });

  if (structureResponse.stop_reason === 'max_tokens') {
    throw new Error('Research output truncated (max_tokens)');
  }

  const block = structureResponse.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    throw new Error('No tool_use block in research response');
  }

  const parsed = ClientResearchResultSchema.safeParse(block.input);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    console.error('Research validation error:', parsed.error);
    throw new Error(`Research validation failed: ${issues}`);
  }

  return {
    ...parsed.data,
    searchCount,
    sources: uniqueSources,
  };
}
