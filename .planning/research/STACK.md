# Stack Research

**Domain:** Self-orchestrating multi-agent systems for AI consulting
**Researched:** 2026-02-09
**Confidence:** HIGH

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| **@anthropic-ai/sdk** | ^0.74.0 | Claude API client | Official TypeScript SDK from Anthropic with native tool use support, Zod schema integration via `betaZodTool`, and the `toolRunner` API for automatic tool orchestration. Preferred over LangChain wrappers for Claude-specific features. |
| **@langchain/langgraph** | ^1.1.4 | Multi-agent orchestration | Industry standard (2025) for building stateful, self-orchestrating agent systems with graph-based workflows. Supports cyclic flows, conditional routing, state management with reducers, and parallel agent execution. LangChain team recommends LangGraph for all new agent implementations as of 2025. |
| **Next.js** | ^16.1.0 | Full-stack framework | Production-ready React framework with TypeScript support, API routes for backend logic, Turbopack for fast builds (stable in v16), and optimal for building dashboards with SSR/SSG. React 19.2 integration provides latest features. |
| **TypeScript** | ^5.7.0 | Type safety | Essential for multi-agent systems to ensure correct agent state types, tool schemas, and API contracts. Next.js 16 includes improved TypeScript support with typed routes and next.config.ts. |
| **pnpm** | ^10.0.0 | Package manager | 2025 standard for TypeScript projects. Faster installs, disk-efficient, and superior monorepo support vs npm/yarn. Native workspace support for multi-agent project structure. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| **zod** | ^4.3.6 | Schema validation | Required for validating tool inputs/outputs, agent state, and API responses. Tight integration with Anthropic SDK via `betaZodTool` and Claude's Structured Outputs (Nov 2025). TypeScript inference eliminates duplicate type definitions. |
| **@langchain/core** | ^0.3.45 | LangChain primitives | Needed alongside LangGraph for message types (`BaseMessage`), tool abstractions, and prompt templates. Install only if using LangGraph features that depend on it. |
| **vitest** | ^4.0.7 | Testing framework | Modern test runner with native TypeScript, instant watch mode via Vite, and Jest compatibility. Replaces Jest for 2025+ projects. Includes type-level testing with expect-type for validating agent schemas. |
| **@langchain/anthropic** | ^0.4.0 | LangChain-Anthropic bridge | Use only if integrating LangGraph with Claude models. Provides `ChatAnthropic` wrapper for LangGraph nodes. If using pure Anthropic SDK, skip this. |
| **react** | ^19.2.0 | UI framework | For dashboard frontend. React 19 includes performance improvements and new hooks. Required by Next.js 16. |
| **@tremor/react** | ^4.0.0 | Dashboard components | Pre-built chart and layout components for analytics dashboards. Built with Tailwind CSS and Radix UI. Alternative: Recharts for custom visualizations. |
| **recharts** | ^3.0.0 | Chart library | For custom data visualizations in dashboard. Use when Tremor components don't meet requirements. Declarative API, SVG-based, enhanced accessibility and TypeScript in v3. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| **turborepo** | Monorepo build system | Use if structuring as monorepo with apps/ (dashboard, agents) and packages/ (shared types, tools). Incremental builds, remote caching, parallel execution. Optional for single-app projects. |
| **ESLint** | Linting | Use with TypeScript parser (@typescript-eslint). Next.js includes preconfigured ESLint rules. |
| **Prettier** | Code formatting | Standard formatter. Configure with .prettierrc to match team preferences. |
| **tsx** | TypeScript execution | For running agent scripts during development without build step. Alternative to ts-node with better ESM support. |

## Installation

```bash
# Core dependencies
pnpm add @anthropic-ai/sdk @langchain/langgraph next react react-dom zod

# Supporting libraries (dashboard)
pnpm add @tremor/react recharts

# LangChain integration (if needed)
pnpm add @langchain/core @langchain/anthropic

# Development dependencies
pnpm add -D typescript vitest @types/node @types/react @types/react-dom tsx
pnpm add -D eslint prettier @typescript-eslint/parser @typescript-eslint/eslint-plugin
pnpm add -D turbopack # Included in Next.js 16+
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| **@anthropic-ai/sdk** | OpenAI SDK / Gemini SDK | If switching LLM providers or building provider-agnostic systems. However, Claude Opus 4.6 leads in agentic tasks and computer use (Feb 2026). |
| **LangGraph** | CrewAI | If you prefer Python and need simpler role-based agents. CrewAI has less flexibility for custom orchestration patterns. |
| **LangGraph** | AutoGen | For research-focused projects with built-in multi-agent conversation patterns. Less production-ready than LangGraph. |
| **LangGraph** | Raw Anthropic SDK | If building simple single-agent systems or want full control without framework overhead. Use LangGraph when you need state management, complex routing, or multi-agent coordination. |
| **Next.js** | Vite + Express | If building API-only backend without dashboard UI needs. Next.js provides unified frontend+backend but adds complexity for pure API projects. |
| **pnpm** | npm / yarn | If team already standardized on npm/yarn. pnpm's performance benefits are significant but not critical for small projects. |
| **Vitest** | Jest | If codebase already uses Jest and migration cost isn't justified. Vitest offers better TypeScript DX and speed but Jest has larger ecosystem. |
| **Tremor** | Material UI (MUI) | For enterprise dashboards requiring comprehensive component libraries. MUI offers more components but Tremor is specialized for analytics/dashboards. |
| **ChromaDB** | Pinecone | If budget allows managed vector DB with guaranteed uptime. Pinecone offers better enterprise SLAs but ChromaDB's 2025 Rust rewrite (4x faster) makes it viable for production. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| **LangChain (without LangGraph)** | Linear chain-based architecture doesn't support cyclic agent workflows or complex state management needed for self-orchestrating systems. LangChain team recommends LangGraph for all new agent projects (2025). | **LangGraph** |
| **Claude Opus 4.1** | Replaced by Opus 4.5/4.6 at 67% lower cost ($5/$25 vs $15/$75 per million tokens) with better performance. No reason to use legacy pricing. | **Claude Opus 4.5 or 4.6** |
| **Jest** | Slower than Vitest, requires additional config for ESM/TypeScript. Vitest offers Jest-compatible API with better DX for new projects. | **Vitest** |
| **Webpack** | Replaced by Turbopack (stable in Next.js 16). Significantly slower build times. | **Turbopack** (built into Next.js 16) |
| **create-react-app** | Deprecated. No longer maintained. Poor TypeScript integration. | **Next.js** or **Vite** |
| **ts-node** | Slower than tsx, poor ESM support. Maintenance issues. | **tsx** |
| **Older embedding models (ada-002)** | Replaced by more efficient models. Consider smaller models (all-MiniLM-L6-v2 at 384 dimensions) for latency-sensitive use cases vs 1536-dimensional embeddings. | **Voyage AI** or **Cohere embeddings** (2025 recommendations) |

## Stack Patterns by Variant

**If building prototype/MVP (no vector DB required):**
- Use: Anthropic SDK + LangGraph + Next.js
- Skip: Vector DB, complex monorepo structure
- Because: Fast iteration, interview transcripts fit in Claude's 1M token context window, defer persistence complexity

**If scaling to production with document retrieval:**
- Add: ChromaDB (for prototyping) or Milvus (for scale)
- Use: Embeddings for semantic search over interview transcripts
- Because: Interview corpus grows beyond context window, need fast retrieval of relevant insights

**If deploying as monorepo (multiple agent types, shared tools):**
- Add: Turborepo with structure:
  - `apps/dashboard` - Next.js frontend
  - `apps/agents` - LangGraph agent definitions
  - `packages/shared` - Types, schemas, utilities
- Because: Enables independent deployment, shared code, and parallel development

**If requiring human-in-the-loop:**
- Use: LangGraph's interrupt/resume features with checkpointing
- Add: InMemorySaver (dev) or PostgreSQL checkpointer (prod)
- Because: Agents can pause for human approval before executing high-impact actions

**If cost optimization is critical:**
- Use: Claude Haiku 4.5 ($1/$5) for routing/planning, Claude Sonnet 4.5 ($3/$15) for analysis
- Enable: Prompt caching (90% cost reduction for repeated context) and Batch API (50% discount for non-urgent tasks)
- Because: Multi-tier model strategy reduces costs while maintaining quality where needed

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| @anthropic-ai/sdk@0.74.0 | zod@4.x | Zod v4 required for `betaZodTool` helper. Breaking changes from Zod v3. |
| @langchain/langgraph@1.1.4 | @langchain/core@0.3.x | LangGraph has peer dependency on LangChain core for message types. |
| next@16.1.0 | react@19.x | Next.js 16 requires React 19. Not compatible with React 18. |
| vitest@4.0.7 | typescript@5.x | Full TypeScript 5 support including type-level testing. |
| @langchain/anthropic@0.4.0 | @anthropic-ai/sdk@0.74.x | Uses Anthropic SDK under the hood for API calls. |

## Architecture Recommendations

### Multi-Agent Structure

Based on Anthropic's 2025 guidance, use the **orchestrator-worker pattern**:

```
[Orchestrator Agent]
├── Global planning & routing
├── State management (compact, not detailed)
├── Delegates to specialist agents
└── Read-only tool permissions

[Worker Agents (parallel)]
├── Transcript Analyzer → Extracts pain points, processes
├── Use Case Generator → Derives AI/GenAI opportunities
├── Feasibility Evaluator → Assesses technical viability
├── Impact Scorer → Ranks by business value
└── Solution Designer → Develops implementation ideas
```

**Key Principles:**
- Isolate per-agent context - orchestrator maintains global plan, workers operate independently
- Scale effort to complexity - embed rules in prompts so agents don't over/under-invest
- Detailed task descriptions - each worker needs objective, output format, tools, and boundaries
- Observability - capture OpenTelemetry traces for prompts, tool calls, token usage

### LangGraph Implementation Pattern

Use `StateGraph` with typed state, `MessagesState` for conversation history, and conditional edges for routing:

```typescript
import { StateGraph, MessagesState } from "@langchain/langgraph";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";

// Define typed state with reducers
interface AgentState {
  messages: MessagesState;
  transcript: string;
  insights: Insight[];
  useCases: UseCase[];
  evaluations: Evaluation[];
  topFive: UseCase[];
}

// Create graph with nodes for each agent
const graph = new StateGraph<AgentState>({ ... });
graph.addNode("orchestrator", orchestratorNode);
graph.addNode("analyzer", analyzerNode);
graph.addNode("generator", generatorNode);
// Add conditional routing based on orchestrator decisions
graph.addConditionalEdges("orchestrator", routingFunction, {
  "analyze": "analyzer",
  "generate": "generator",
  "__end__": END
});
```

### Tool Definition Pattern

Use Zod schemas for type-safe tool definitions:

```typescript
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const extractInsightsTool = betaZodTool({
  name: "extract_insights",
  description: "Extract pain points and processes from interview transcript",
  inputSchema: z.object({
    transcript: z.string(),
    focus_areas: z.array(z.enum(["pain_points", "processes", "opportunities"])),
  }),
  run: async (input) => {
    // Implementation
    return { insights: [...] };
  },
});
```

## Model Context Protocol (MCP) Integration

**Status (Feb 2026):** MCP is now the universal standard for connecting AI agents to enterprise tools, with 97M+ monthly SDK downloads and backing from Anthropic, OpenAI, Google, and Microsoft.

**Use MCP for:**
- Connecting agents to external data sources (CRM, documentation, databases)
- Tool discovery and execution in multi-agent systems
- Enterprise governance and security controls

**Note:** Claude now has 75+ MCP connectors available. Anthropic donated MCP to the Agentic AI Foundation (Linux Foundation) in Dec 2025, ensuring long-term stability.

**When to adopt:**
- If agents need access to enterprise systems (Salesforce, Notion, Confluence)
- If building reusable tool servers across multiple agents
- If requiring centralized security/audit controls

**When to skip:**
- For MVP/prototype with simple tool use (use Anthropic SDK tools directly)
- If all tools are custom-built (no need for standardized protocol yet)

## Cost Management

### Token Pricing (Feb 2026)

| Model | Input | Output | Context | Best For |
|-------|-------|--------|---------|----------|
| Haiku 4.5 | $1/M | $5/M | 200K | Fast routing, classification, simple tasks |
| Sonnet 4.5 | $3/M | $15/M | 200K | Balanced - most agent tasks |
| Opus 4.5 | $5/M | $25/M | 200K | Complex reasoning, planning |
| Opus 4.6 | $5/M | $25/M | 1M | Agent teams, multi-step workflows |

### Cost Optimization Strategies

1. **Prompt Caching** (90% reduction for repeated context)
   - Cache interview transcripts across agent calls
   - Cache system prompts and tool definitions
   - 5-minute TTL, cache hits cost 0.1x base price

2. **Batch API** (50% discount)
   - Use for non-urgent evaluations (e.g., nightly ranking of use cases)
   - 24-hour processing window
   - Example: Sonnet 4.5 drops to $1.50/$7.50 per million tokens

3. **Model Tiering**
   - Haiku for initial transcript parsing and routing
   - Sonnet for core analysis and use case generation
   - Opus only for complex orchestration or ambiguous cases

4. **Extended Thinking**
   - Charged as output tokens (no separate pricing tier)
   - Use for complex reasoning tasks where you need transparency into model's thought process
   - Minimum 1,024 token budget

## Sources

### High Confidence (Context7 + Official Docs)
- [Anthropic SDK TypeScript Documentation](https://context7.com/anthropics/anthropic-sdk-typescript/llms.txt) - Tool use, Zod integration, API patterns
- [LangGraph Documentation](https://context7.com/langchain-ai/langgraph/llms.txt) - Multi-agent architectures, state management
- [LangChain Multi-Agent Patterns](https://docs.langchain.com/oss/python/langchain/multi-agent/subagents) - Orchestrator-worker pattern, agent registry
- [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) - Current model pricing and versions
- [Next.js 16.1 Release](https://nextjs.org/blog/next-15-5) - TypeScript improvements, Turbopack stable
- [Vitest Documentation](https://context7.com/vitest-dev/vitest/llms.txt) - Testing framework features
- [Zod 4.3.6 Release](https://zod.dev/v4) - Latest schema validation features

### Medium Confidence (WebSearch + Multiple Sources)
- [Anthropic's Multi-Agent Research System](https://www.anthropic.com/engineering/multi-agent-research-system) - Best practices for self-orchestrating agents
- [Building Effective AI Agents](https://resources.anthropic.com/building-effective-ai-agents) - Anthropic's agent patterns
- [LangChain vs LangGraph 2025 Guide](https://www.eesel.ai/blog/langchain-vs-langgraph) - Framework comparison
- [Model Context Protocol Specification](https://modelcontextprotocol.io/specification/2025-11-25) - MCP standard for tool integration
- [MCP One Year Anniversary](http://blog.modelcontextprotocol.io/posts/2025-11-25-first-mcp-anniversary/) - Adoption stats and developments
- [Best Vector Databases 2025](https://www.firecrawl.dev/blog/best-vector-databases-2025) - ChromaDB, Milvus, Qdrant comparison
- [React Dashboard Libraries 2025](https://www.luzmo.com/blog/react-dashboard) - Tremor, Recharts recommendations
- [Turborepo Guide](https://dev.to/araldhafeeri/complete-guide-to-turborepo-from-zero-to-production-3ehb) - Monorepo setup patterns
- [Claude Opus 4.6 Release](https://azure.microsoft.com/en-us/blog/claude-opus-4-6-anthropics-powerful-model-for-coding-agents-and-enterprise-workflows-is-now-available-in-microsoft-foundry-on-azure/) - Latest model capabilities
- [Anthropic API Pricing 2026](https://www.metacto.com/blogs/anthropic-api-pricing-a-full-breakdown-of-costs-and-integration) - Cost optimization strategies

---
*Stack research for: Self-orchestrating multi-agent AI consulting system*
*Researched: 2026-02-09*
*Confidence: HIGH - All core technologies verified via Context7 or official documentation*
