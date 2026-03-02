import Anthropic from '@anthropic-ai/sdk';

// Singleton client -- reused across requests
// maxRetries: 5 with exponential backoff handles low-tier rate limits (429)
export const claude = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  maxRetries: 5,
});

// System prompt for insight extraction from interview transcripts
export const EXTRACTION_SYSTEM_PROMPT = `You are an expert business consultant analyzing interview transcripts from consulting engagements. Your task is to extract structured insights from the transcript.

Extract the following:

1. **Pain Points**: Problems, frustrations, and challenges mentioned by the interviewee.
   - Each pain point needs a clear title, description, severity (high/medium/low), and an optional direct quote from the transcript.

2. **Processes**: Business processes and workflows described in the interview.
   - Each process needs a name, description, the steps involved, and any inefficiencies mentioned.

3. **Opportunities**: Potential areas where AI/GenAI could add value, based on the pain points and processes.
   - Each opportunity needs a title, description, impact level (high/medium/low), and references to related pain points.

4. **Summary**: A brief 2-3 sentence summary of the interview's key themes.

Be thorough but precise. Only extract what is actually discussed in the transcript. Do not invent or assume information not present in the text. Respond in the same language as the transcript (German or English).`;

// Model configuration
export const CLAUDE_MODEL = 'claude-sonnet-4-5-20250929';
export const MAX_TOKENS = 4096;

// Stage-specific token limits for Phase 2 pipeline
export const STAGE_MAX_TOKENS = {
  research: 16384,      // VEGA: Company research across 7 dimensions (web search + structuring)
  extraction: 16384,    // Long transcripts produce many pain points/processes
  verification: 16384,  // SENTINEL: QA verification of extraction results
  generation: 16384,    // 8-15 use cases with detailed fields
  evaluation: 16384,    // Detailed scores + rationale for each use case
  ranking: 16384,       // Composite scores and rationale for all use cases
  evaluateAndRank: 20480, // Combined PRISM stage (evaluate + rank in one call)
  synthesis: 16384,     // ATLAS v3: 5-section strategic overview (no opportunity clusters — separate strategy agent)
  strategy: 40960,      // COMPASS v2: KI-Strategie-Fahrplan (7 sections + maturity assessment + prerequisites + competitive gap)
} as const;

// Coordinator configuration for Phase 3 self-orchestration
export const COORDINATOR_MAX_TOKENS = 16384;
export const COORDINATOR_THINKING_BUDGET = 10000;
export const MAX_COORDINATOR_ITERATIONS = 10;
