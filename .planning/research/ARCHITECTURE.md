# Architecture Research

**Domain:** Self-Orchestrating Multi-Agent Systems for Consulting Insight Extraction
**Researched:** 2026-02-09
**Confidence:** HIGH

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    ORCHESTRATION LAYER                       │
│  ┌──────────────────────────────────────────────────────┐   │
│  │      Coordinator/Supervisor Agent                     │   │
│  │  (Task decomposition, agent selection, flow control)  │   │
│  └────┬─────────────────────────────────────────────┬───┘   │
│       │                                             │        │
├───────┴─────────────────────────────────────────────┴────────┤
│                    SPECIALIST AGENT LAYER                    │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │
│  │Extract  │  │Analyze  │  │Evaluate │  │Synthesize│        │
│  │ Agent   │  │ Agent   │  │ Agent   │  │  Agent  │        │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘        │
│       │            │            │            │              │
├───────┴────────────┴────────────┴────────────┴──────────────┤
│                    STATE MANAGEMENT LAYER                    │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────┐    │
│  │           Shared State Store (Redis/DB)              │    │
│  │  • Conversation history  • Task queue                │    │
│  │  • Agent outputs        • Checkpoints               │    │
│  └─────────────────────────────────────────────────────┘    │
├─────────────────────────────────────────────────────────────┤
│                    COMMUNICATION LAYER                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                   │
│  │   MCP    │  │ Message  │  │  Task    │                   │
│  │Protocol  │  │  Broker  │  │ System   │                   │
│  └──────────┘  └──────────┘  └──────────┘                   │
├─────────────────────────────────────────────────────────────┤
│                    TOOL/INTEGRATION LAYER                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                   │
│  │ File I/O │  │Vector DB │  │External  │                   │
│  │ Tools    │  │ (RAG)    │  │  APIs    │                   │
│  └──────────┘  └──────────┘  └──────────┘                   │
└─────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| **Coordinator Agent** | Task decomposition, agent selection, flow orchestration, result synthesis | Claude Opus 4.5 with supervisor prompt and TeammateTool |
| **Specialist Agents** | Domain-specific task execution (extraction, analysis, evaluation) | Claude Sonnet 4.5 with focused prompts and tools |
| **State Store** | Persistent storage of conversation history, intermediate results, checkpoints | Redis (fast), PostgreSQL (structured), or in-memory dict (prototype) |
| **Message Broker** | Asynchronous agent-to-agent communication, event propagation | In-memory queue, Kafka (production), or direct task passing |
| **Task System** | Work queue management, dependency tracking, status monitoring | Shared task list with blocking relationships |
| **MCP Servers** | Tool access standardization, resource sharing across agents | Context servers for data access, tool servers for actions |
| **Vector Database** | Semantic search for relevant context, RAG for insight retrieval | Pinecone, Weaviate, or Supabase pgvector |

## Recommended Project Structure

```
src/
├── agents/                    # Agent definitions and prompts
│   ├── coordinator.py         # Main supervisor agent
│   ├── extractor.py          # Transcript insight extraction
│   ├── analyzer.py           # Use case derivation
│   ├── evaluator.py          # Feasibility & impact scoring
│   ├── synthesizer.py        # Top 5 selection & solution design
│   └── base.py               # Base agent class
├── orchestration/            # Coordination logic
│   ├── supervisor.py         # Supervisor pattern implementation
│   ├── pipeline.py           # Sequential pipeline flows
│   ├── parallel.py           # Parallel execution patterns
│   └── handoff.py            # Agent-to-agent delegation
├── state/                    # State management
│   ├── store.py              # State persistence layer
│   ├── checkpoints.py        # Checkpoint management
│   └── task_queue.py         # Task system implementation
├── communication/            # Inter-agent communication
│   ├── messages.py           # Message types and schemas
│   ├── broker.py             # Message broker/event bus
│   └── protocols.py          # Communication protocols
├── tools/                    # Tool definitions
│   ├── mcp_servers/          # Custom MCP server implementations
│   ├── transcript_parser.py  # Text processing tools
│   ├── evaluator_tools.py    # Scoring and ranking tools
│   └── dashboard_tools.py    # Result visualization tools
├── models/                   # Data models
│   ├── transcript.py         # Input data structures
│   ├── insights.py           # Extracted insights
│   ├── use_cases.py          # Use case definitions
│   └── evaluations.py        # Evaluation results
├── config/                   # Configuration
│   ├── agents.py             # Agent configurations
│   ├── prompts.py            # System prompts
│   └── settings.py           # Environment settings
└── ui/                       # User interface
    ├── dashboard.py          # Results dashboard
    └── input.py              # Transcript input interface
```

### Structure Rationale

- **agents/**: Separates each specialist agent for independent development and testing. Each agent is a focused module with clear responsibilities.
- **orchestration/**: Centralizes coordination patterns (supervisor, pipeline, parallel, handoff) making it easy to switch orchestration strategies.
- **state/**: Critical for multi-agent systems—isolates state management concerns and enables checkpoint/resume functionality.
- **communication/**: Abstracts inter-agent messaging, allowing evolution from simple in-memory queues to production message brokers without changing agent code.
- **tools/**: MCP-based tool organization enables tool reuse across agents and standardized access to resources.
- **models/**: Strongly typed data structures ensure clean contracts between agents and prevent data drift.

## Architectural Patterns

### Pattern 1: Supervisor/Coordinator Pattern

**What:** A hierarchical architecture where a central coordinator agent decomposes tasks, delegates to specialists, monitors progress, and synthesizes results.

**When to use:**
- Complex workflows with multiple dependent steps
- Need centralized control and visibility
- Clear task decomposition possible upfront
- Your project (consulting insight extraction) fits this perfectly

**Trade-offs:**
- ✅ Pros: Easy to debug, clear control flow, centralized error handling, predictable behavior
- ❌ Cons: Single point of failure, coordinator can become bottleneck, less adaptive than fully decentralized

**Example:**
```python
from anthropic import Anthropic
from claude_agent_sdk import AgentDefinition

# Define coordinator with TeammateTool
coordinator_agent = AgentDefinition(
    description="Orchestrates multi-agent consulting insight extraction",
    prompt="""You are a project coordinator managing specialist agents.

    Available agents:
    - extractor: Extracts pain points, processes, opportunities from transcripts
    - analyzer: Derives AI/GenAI use cases from insights
    - evaluator: Scores feasibility and business impact
    - synthesizer: Selects Top 5 and develops solution ideas

    Decompose the user's request into tasks, delegate to appropriate agents,
    monitor progress, and synthesize final results.""",
    tools=["TeammateTool", "TaskSystem"],
    model="opus-4-5"
)

# Specialist agents
extractor = AgentDefinition(
    description="Extracts key insights from interview transcripts",
    prompt="Extract pain points, current processes, and opportunities from transcripts.",
    tools=["Read", "Write", "NLP"],
    model="sonnet-4-5"
)

# Coordinator delegates to specialists
async def coordinate_workflow(transcript: str):
    # Coordinator creates task graph
    tasks = [
        {"id": "extract", "agent": "extractor", "input": transcript},
        {"id": "analyze", "agent": "analyzer", "depends_on": ["extract"]},
        {"id": "evaluate", "agent": "evaluator", "depends_on": ["analyze"]},
        {"id": "synthesize", "agent": "synthesizer", "depends_on": ["evaluate"]}
    ]

    # Coordinator monitors and orchestrates
    results = await supervisor.execute_workflow(tasks)
    return results
```

### Pattern 2: Sequential Pipeline Pattern

**What:** Agents arranged in an assembly line where each agent processes output from the previous agent and passes results forward.

**When to use:**
- Linear, deterministic workflows
- Each step naturally depends on previous step's output
- Easy debugging and result tracing needed
- Ideal for your Extract → Analyze → Evaluate → Synthesize flow

**Trade-offs:**
- ✅ Pros: Simple to implement, easy to debug, predictable flow, clear data lineage
- ❌ Cons: No parallelization, blocked by slow agents, rigid structure

**Example:**
```python
class PipelineOrchestrator:
    def __init__(self):
        self.pipeline = [
            ExtractorAgent(),
            AnalyzerAgent(),
            EvaluatorAgent(),
            SynthesizerAgent()
        ]

    async def execute(self, transcript: str):
        result = {"transcript": transcript}

        for agent in self.pipeline:
            result = await agent.process(result)
            await self.checkpoint(agent.name, result)

        return result

    async def checkpoint(self, stage: str, data: dict):
        """Save intermediate results for resume capability"""
        await state_store.save(f"checkpoint_{stage}", data)
```

### Pattern 3: Parallel Fan-Out/Gather Pattern

**What:** Multiple agents execute simultaneously on the same input, then results are gathered and synthesized.

**When to use:**
- Independent analysis from multiple perspectives
- Speed optimization when agents don't depend on each other
- Generating diverse solution options
- Useful in your "derive use cases" stage—multiple agents could generate different use case categories in parallel

**Trade-offs:**
- ✅ Pros: Fast execution, diverse perspectives, resilient (partial results if one fails)
- ❌ Cons: Higher token cost (parallel LLM calls), requires result reconciliation, coordination complexity

**Example:**
```python
async def parallel_use_case_generation(insights: dict):
    # Fan-out: Multiple agents analyze in parallel
    tasks = [
        automation_agent.derive_use_cases(insights),
        analytics_agent.derive_use_cases(insights),
        customer_experience_agent.derive_use_cases(insights),
        operations_agent.derive_use_cases(insights)
    ]

    # Gather results
    all_use_cases = await asyncio.gather(*tasks)

    # Synthesize: Coordinator merges and deduplicates
    merged = coordinator.synthesize_use_cases(all_use_cases)
    return merged
```

### Pattern 4: Agent-to-Agent Handoff Pattern

**What:** Agents dynamically delegate tasks to each other without central manager. Each agent decides to handle work or transfer to another agent with better expertise.

**When to use:**
- Dynamic workflows where path isn't known upfront
- Agents need autonomy to make routing decisions
- Complex problem-solving requiring adaptive strategies
- Less suitable for your structured workflow but useful for handling edge cases

**Trade-offs:**
- ✅ Pros: Highly adaptive, no single point of failure, agents choose best specialist
- ❌ Cons: Hard to debug, unpredictable paths, potential infinite loops, needs strong agent reasoning

**Example:**
```python
class HandoffAgent:
    async def process(self, task: dict):
        # Agent evaluates if it can handle task
        if self.can_handle(task):
            result = await self.execute(task)
            return result
        else:
            # Hand off to more suitable agent
            next_agent = self.select_agent(task)
            return await next_agent.process(task)

    def select_agent(self, task: dict) -> Agent:
        """Use LLM to reason about best agent for task"""
        response = self.llm.query(
            f"Given task: {task}, which agent should handle it? {self.available_agents}"
        )
        return self.agent_registry[response.agent_name]
```

### Pattern 5: Hierarchical Multi-Tier Pattern

**What:** Multiple layers of supervision create a tree structure. Team leaders manage specialist groups, reporting to higher coordinators.

**When to use:**
- Very large systems (7+ agents)
- Natural team groupings exist
- Different teams need isolation (security, data access)
- Enterprise deployments with department boundaries

**Trade-offs:**
- ✅ Pros: Scales to many agents, team isolation, manageable complexity per layer
- ❌ Cons: Communication overhead, slower (multi-hop coordination), complex state management

**Example:**
```python
# Top-level coordinator
main_coordinator = CoordinatorAgent(
    sub_coordinators=[
        ExtractionTeamLead([extractor_agent_1, extractor_agent_2]),
        AnalysisTeamLead([analyzer_agent_1, analyzer_agent_2, analyzer_agent_3]),
        EvaluationTeamLead([evaluator_agent_1, evaluator_agent_2])
    ]
)

# Coordinator delegates to team leads, who manage their teams
result = await main_coordinator.execute(transcript)
```

### Pattern 6: Event-Driven/Message-Passing Pattern

**What:** Agents communicate asynchronously via event bus. Agents emit events when work completes, other agents subscribe and react.

**When to use:**
- Loose coupling between agents required
- Multiple agents need same results (broadcast)
- Resilience to agent failures needed
- Production systems at scale

**Trade-offs:**
- ✅ Pros: Loose coupling, scalable, resilient, parallelizable
- ❌ Cons: Eventually consistent, harder to debug, requires message infrastructure

**Example:**
```python
class EventBus:
    def __init__(self):
        self.subscribers = defaultdict(list)

    def subscribe(self, event_type: str, handler):
        self.subscribers[event_type].append(handler)

    async def publish(self, event_type: str, data: dict):
        for handler in self.subscribers[event_type]:
            await handler(data)

# Agents subscribe to events
event_bus.subscribe("insights_extracted", analyzer_agent.handle_insights)
event_bus.subscribe("use_cases_derived", evaluator_agent.handle_use_cases)
event_bus.subscribe("use_cases_derived", dashboard_agent.update_display)

# Extractor publishes when done
insights = await extractor.extract(transcript)
await event_bus.publish("insights_extracted", insights)
```

## Data Flow

### Request Flow (Recommended for Your Project)

```
[User Submits Transcript]
    ↓
[Coordinator Agent] ← Receives request, creates task plan
    ↓
[Task Queue] ← Persists task graph with dependencies
    ↓
[Extractor Agent] → Extracts insights → [State Store: insights]
    ↓ (dependency: needs insights)
[Analyzer Agent] → Derives use cases → [State Store: use_cases]
    ↓ (dependency: needs use_cases)
[Evaluator Agent] → Scores feasibility & impact → [State Store: evaluations]
    ↓ (dependency: needs evaluations)
[Synthesizer Agent] → Selects Top 5, designs solutions → [State Store: results]
    ↓
[Dashboard] ← Renders final results
    ↓
[User Views Results]
```

### State Management Flow

```
[Agent Execution]
    ↓
[Checkpoint] → Save state to State Store (Redis/DB)
    ↓
[Continue/Fail]
    ↓ (on failure)
[Resume] ← Load last checkpoint from State Store
    ↓
[Continue from checkpoint]
```

### Inter-Agent Communication Patterns

**Pattern A: Shared State (Recommended for Start)**
```
Agent 1 → [Writes Result] → State Store
                               ↓
Agent 2 → [Reads Result] ← State Store
```

**Pattern B: Message Passing (For Scale)**
```
Agent 1 → [Emits Message] → Message Broker → [Delivers] → Agent 2
```

**Pattern C: Direct Tool Call (TeammateTool)**
```
Coordinator → [Invokes] → Teammate Agent → [Returns Result] → Coordinator
```

### Key Data Flows

1. **Input Flow:** User transcript → Coordinator → Validation → State Store → Extractor Agent
2. **Processing Flow:** Each agent reads from state store, processes, writes results back, updates task status
3. **Coordination Flow:** Coordinator monitors task queue, triggers dependent agents when prerequisites complete
4. **Output Flow:** Synthesizer writes final results → Dashboard reads and renders → User views

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| **0-100 users** (MVP) | Single-server monolith, in-memory state, synchronous pipeline, SQLite/Postgres for persistence. Focus on correctness over scale. |
| **100-1K users** | Add Redis for state caching, introduce async processing, implement checkpointing for long workflows, separate UI from processing. |
| **1K-10K users** | Message broker (Kafka/RabbitMQ) for event handling, horizontal scaling of specialist agents, distributed state store, load balancing, monitoring/observability. |
| **10K+ users** | Multi-tier hierarchy (supervisor of supervisors), agent pools with work stealing, vector DB for semantic caching, streaming results to UI, auto-scaling infrastructure. |

### Scaling Priorities

1. **First bottleneck:** State store contention—multiple agents reading/writing simultaneously
   - **Fix:** Implement Redis for sub-millisecond operations, use optimistic locking, partition state by workflow ID

2. **Second bottleneck:** Coordinator becomes decision bottleneck as workflows increase
   - **Fix:** Move to event-driven pattern, allow agents to self-coordinate via task system, reduce coordinator to high-level monitoring

3. **Third bottleneck:** LLM API rate limits and latency
   - **Fix:** Implement request batching, use faster models (Haiku) for simple tasks, semantic caching for repeated queries, queue with priority

## Anti-Patterns

### Anti-Pattern 1: Shared Mutable State Without Coordination

**What people do:** Multiple agents directly modify shared dictionaries or global state without locking or coordination.

**Why it's wrong:** Race conditions, lost updates, inconsistent state, impossible to debug. Agent A overwrites Agent B's results.

**Do this instead:**
- Use immutable messages between agents
- Implement state store with transactional updates
- Copy-on-write for shared data structures
- Event sourcing pattern for audit trail

```python
# ❌ Wrong: Direct shared state mutation
shared_state = {}
agent_a.process(shared_state)  # Modifies dict
agent_b.process(shared_state)  # Also modifies, conflicts possible

# ✅ Right: Immutable message passing
result_a = agent_a.process(input_data)
state_store.save("agent_a_output", result_a)
result_b = agent_b.process(state_store.load("agent_a_output"))
```

### Anti-Pattern 2: Infinite Agent Loops Without Safeguards

**What people do:** Implement handoff pattern without loop detection or max iteration limits. Agents delegate back and forth indefinitely.

**Why it's wrong:** Runaway costs (infinite LLM calls), never completes, exhausts rate limits, poor user experience.

**Do this instead:**
- Implement max delegation depth (e.g., 10 handoffs)
- Track visited agents to detect cycles
- Timeout mechanisms on workflows
- Circuit breakers for failing agents

```python
# ❌ Wrong: No loop protection
async def process(task):
    if not self.can_handle(task):
        next_agent = self.select_agent(task)
        return await next_agent.process(task)  # Could loop forever

# ✅ Right: Loop detection
async def process(task, visited=None, depth=0):
    visited = visited or set()

    if depth > MAX_DEPTH:
        raise MaxDepthError("Too many handoffs")

    if self.id in visited:
        raise CycleDetectedError("Agent cycle detected")

    visited.add(self.id)

    if not self.can_handle(task):
        next_agent = self.select_agent(task)
        return await next_agent.process(task, visited, depth + 1)
```

### Anti-Pattern 3: The "God Agent" That Does Everything

**What people do:** Create one massive agent with every tool and capability instead of specialized agents.

**Why it's wrong:** Confused prompts (agent doesn't know what to focus on), poor performance (too many tools), expensive (always uses largest model), hard to maintain and test.

**Do this instead:**
- Create focused specialist agents with 3-7 tools each
- Clear role definitions in prompts
- Coordinator handles routing, specialists handle execution
- Right-size models (Opus for coordination, Sonnet for specialists, Haiku for simple tasks)

```python
# ❌ Wrong: God agent with everything
mega_agent = Agent(
    prompt="You can extract insights, analyze use cases, evaluate feasibility, design solutions, write code, query databases, send emails...",
    tools=[50+ tools],
    model="opus-4-5"  # Expensive for every task
)

# ✅ Right: Focused specialists
extractor = Agent(
    prompt="Extract pain points and opportunities from text",
    tools=["Read", "Parse", "Write"],
    model="sonnet-4-5"
)

analyzer = Agent(
    prompt="Derive AI use cases from business insights",
    tools=["Read", "Write", "UseCase_Template"],
    model="sonnet-4-5"
)
```

### Anti-Pattern 4: No Checkpointing in Long Workflows

**What people do:** Run multi-hour workflows without saving intermediate state. If any step fails, restart from beginning.

**Why it's wrong:** Wasted compute and cost, poor user experience, impossible to debug failures, users abandon due to unreliability.

**Do this instead:**
- Checkpoint after each agent completes
- Save to persistent store (Redis with persistence, or DB)
- Implement resume-from-checkpoint functionality
- Store enough context to restart any stage

```python
# ❌ Wrong: No checkpointing
async def workflow(transcript):
    insights = await extractor.process(transcript)  # 5 minutes
    use_cases = await analyzer.process(insights)    # 10 minutes
    evaluations = await evaluator.process(use_cases) # 15 minutes
    # If evaluator fails, lose all previous work!

# ✅ Right: Checkpoint between stages
async def workflow(transcript, workflow_id):
    # Try resume first
    checkpoint = await state_store.load_checkpoint(workflow_id)

    if not checkpoint or checkpoint.stage < "insights":
        insights = await extractor.process(transcript)
        await state_store.checkpoint(workflow_id, "insights", insights)
    else:
        insights = checkpoint.data["insights"]

    if checkpoint.stage < "use_cases":
        use_cases = await analyzer.process(insights)
        await state_store.checkpoint(workflow_id, "use_cases", use_cases)
    else:
        use_cases = checkpoint.data["use_cases"]

    # Continue pattern...
```

### Anti-Pattern 5: Synchronous Blocking Chains

**What people do:** Each agent waits for previous agent to fully complete before starting, even when some work could be parallel.

**Why it's wrong:** Slow execution, poor resource utilization, artificial sequencing, bad UX (long waits).

**Do this instead:**
- Identify truly independent tasks and parallelize
- Use dependency graph, not hardcoded sequence
- Stream partial results when possible
- Start next agent as soon as minimum input available

```python
# ❌ Wrong: Artificial sequencing
insights = await extract_agent.process(transcript)  # 30 seconds
metadata = await metadata_agent.process(transcript) # 10 seconds (could be parallel!)
use_cases = await analyzer.process(insights, metadata) # 60 seconds

# ✅ Right: Parallel independent work
insights_task = extract_agent.process(transcript)
metadata_task = metadata_agent.process(transcript)

insights, metadata = await asyncio.gather(insights_task, metadata_task)
use_cases = await analyzer.process(insights, metadata)
```

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| **Anthropic API** | Direct SDK calls via anthropic-sdk-python | Use tool runner for automatic tool execution, implement retry logic with exponential backoff |
| **Vector Database** (Pinecone/Weaviate) | MCP server or SDK | Store embeddings of past insights/use cases for RAG, semantic search for similar cases |
| **PostgreSQL/Supabase** | MCP server (supabase) or asyncpg | Persistent storage for transcripts, results, checkpoints. Use JSONB for flexible schema |
| **Redis** | MCP server or redis-py | Fast state store, caching, distributed locking, task queue. Crucial for multi-agent coordination |
| **Message Broker** (Kafka/RabbitMQ) | Python clients (aiokafka, aio-pika) | For event-driven pattern at scale. Start without this, add when needed |
| **Observability** (DataDog, LangSmith) | SDK integration | Track agent performance, token usage, latency, errors. Essential for production |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| **Coordinator ↔ Specialists** | TeammateTool (Claude Agent SDK) or Task System | TeammateTool for tight integration, Task System for loose coupling |
| **Agent ↔ State Store** | Async read/write API | All agents must go through state abstraction layer, never direct DB access |
| **Agent ↔ Tools** | MCP Protocol | Standardized tool access. Create custom MCP servers for domain-specific tools |
| **Processing ↔ UI** | WebSocket or SSE for streaming, REST for results | Stream progress updates to dashboard, don't make UI poll |
| **Specialist ↔ Specialist** (if needed) | Shared state or message passing | Prefer going through coordinator, direct specialist communication increases complexity |

### Model Context Protocol (MCP) Integration

**Why MCP:** Anthropic's standard for agent-tool communication. Provides consistent interface for data access, eliminates custom integration per tool, enables tool reuse across agents.

**Key MCP Servers for Your Project:**

1. **Filesystem MCP Server:** For reading uploaded transcripts, writing results
2. **Supabase MCP Server:** For database operations (transcripts, insights, evaluations storage)
3. **Custom Transcript Processor MCP Server:** Specialized NLP tools for parsing interview transcripts
4. **Custom Evaluation MCP Server:** Scoring algorithms and business impact calculations

**Integration Pattern:**
```python
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions

# Define available MCP servers
options = ClaudeAgentOptions(
    mcp_servers={
        "filesystem": {"command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", "./data"]},
        "supabase": {"command": "uvx", "args": ["mcp-server-supabase"]},
        "transcript_tools": {"command": "python", "args": ["./src/mcp_servers/transcript_server.py"]}
    }
)

# Agents automatically access tools via MCP
async with ClaudeSDKClient(options=options) as client:
    await client.query("Extract insights from transcript.txt")
    # Client automatically discovers and uses filesystem + transcript_tools
```

## Recommended Build Order (Dependency-Based)

### Phase 1: Foundation (Week 1)
**Build:** Core data models, state store abstraction, basic agent wrapper
**Why first:** Everything depends on data structures and state management
**Validate:** Can create agent, save/load state, pass data between functions

### Phase 2: Single Agent Flow (Week 1-2)
**Build:** One specialist agent (Extractor) end-to-end with tools
**Why now:** Prove single agent works before coordination complexity
**Validate:** Can process transcript, extract insights, save results

### Phase 3: Sequential Pipeline (Week 2-3)
**Build:** All specialist agents (Extractor, Analyzer, Evaluator, Synthesizer) in linear chain
**Why now:** Establishes complete workflow logic without orchestration complexity
**Validate:** Full workflow runs, produces Top 5 use cases with solutions

### Phase 4: Basic Coordinator (Week 3-4)
**Build:** Coordinator agent with task queue and dependency management
**Why now:** Need orchestration before adding complexity (parallel, handoff)
**Validate:** Coordinator successfully delegates to specialists, monitors completion

### Phase 5: State Management & Checkpointing (Week 4)
**Build:** Persistent state store (Redis/Postgres), checkpoint/resume logic
**Why now:** Needed before reliability features and scaling
**Validate:** Can resume failed workflow from last checkpoint

### Phase 6: Dashboard & UX (Week 5)
**Build:** User interface for transcript input and results display
**Why now:** Full backend exists, now make it accessible
**Validate:** End users can submit transcripts and view results

### Phase 7: Optimization (Week 6+)
**Build:** Parallel execution where possible, semantic caching, streaming results
**Why now:** Core functionality proven, now improve performance
**Validate:** Reduced latency, lower costs, better UX

### Phase 8: Production Hardening (Week 7+)
**Build:** Error handling, retry logic, monitoring, rate limiting, security
**Why now:** After core functionality validated
**Validate:** Handles failures gracefully, observable, secure

**Critical Dependencies:**
- Phase 3 requires Phase 1 (data models, state store)
- Phase 4 requires Phase 3 (working specialist agents)
- Phase 5 requires Phase 4 (orchestrator that uses state)
- Phase 6 requires Phase 3 or 4 (working backend)
- Phase 7+ requires Phase 6 (complete system)

**Parallelization Opportunities:**
- Phase 6 (Dashboard) can start in parallel with Phase 5 (State Management) using mock data
- Different specialist agents in Phase 3 can be built in parallel by different developers

## Sources

### Official Documentation (HIGH confidence)
- [Anthropic Multi-Agent Research System](https://www.anthropic.com/engineering/multi-agent-research-system)
- [Model Context Protocol Specification](https://modelcontextprotocol.io/)
- [Anthropic SDK Python Documentation](https://context7.com/anthropics/anthropic-sdk-python/llms.txt)
- [Claude Agent SDK Python Documentation](https://context7.com/anthropics/claude-agent-sdk-python/llms.txt)

### Architecture Patterns (HIGH confidence)
- [Google's Eight Essential Multi-Agent Design Patterns - InfoQ](https://www.infoq.com/news/2026/01/multi-agent-design-patterns/)
- [Microsoft Azure AI Agent Orchestration Patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns)
- [Google Cloud Agentic AI Design Patterns](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system)
- [The Orchestration of Multi-Agent Systems - ArXiv](https://arxiv.org/html/2601.13671v1)

### Multi-Agent Frameworks (HIGH confidence)
- [CrewAI Documentation](https://docs.crewai.com/en/introduction)
- [LangGraph Multi-Agent Orchestration](https://www.langchain.com/langgraph)
- [Databricks Multi-Agent Supervisor Architecture](https://www.databricks.com/blog/multi-agent-supervisor-architecture-orchestrating-enterprise-ai-scale)

### State Management & Infrastructure (MEDIUM confidence)
- [Multi-Agent Memory Architecture - SIGARCH](https://www.sigarch.org/multi-agent-memory-from-a-computer-architecture-perspective-visions-and-challenges-ahead/)
- [Message-Driven Multi-Agent Reference Architecture - Microsoft](https://microsoft.github.io/multi-agent-reference-architecture/docs/agents-communication/Message-Driven.html)
- [Production Multi-Agent AI Security Guide 2026](https://medium.com/@nraman.n6/production-multi-agent-ai-security-the-2026-implementation-guide-00f81ebc675b)

### Industry Analysis & Trends (MEDIUM confidence)
- [How to Build Multi-Agent Systems: Complete 2026 Guide](https://dev.to/eira-wexford/how-to-build-multi-agent-systems-complete-2026-guide-1io6)
- [AI Agent Orchestration in 2026: Coordination, Scale and Strategy](https://kanerika.com/blogs/ai-agent-orchestration/)
- [MCP as Key AI Interoperability Standard for 2026](https://blockchain.news/ainews/mcp-model-context-protocol-emerges-as-key-ai-interoperability-standard-for-multi-agent-systems-in-2026)

### Consulting/Transcript Analysis Use Cases (MEDIUM confidence)
- [AI Interview Transcript Analysis Guide](https://insight7.io/how-to-analyze-interview-transcripts-with-ai-tools/)
- [Qualitative Interview Data Analysis with AI](https://www.sopact.com/use-case/how-to-analyze-qualitative-data-from-interviews)

---
*Architecture research for: Multi-Agent System for AI Consultant - Consulting Insight Extraction*
*Researched: 2026-02-09*
*Confidence: HIGH - Based on official documentation from Anthropic, Google, Microsoft, and current 2026 framework implementations*
