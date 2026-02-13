# Design: Agent Transparency Page ("Mein Team")

> **Status**: Draft (2026-02-13)
> **Prerequisite**: [REQUIREMENTS-agent-transparency.md](./REQUIREMENTS-agent-transparency.md)
> **Phase**: 07

---

## 1. File Structure

```
src/
├── lib/
│   ├── agents/
│   │   └── agent-profiles.ts              # NEW: Static agent persona config
│   └── db/
│       └── agent-stats.ts                 # NEW: Supabase queries for agent data
├── types/
│   └── agent-profile.ts                   # NEW: Types for profile & stats
├── app/
│   └── dashboard/
│       └── agents/
│           ├── page.tsx                   # NEW: Team overview page
│           └── [agentId]/
│               └── page.tsx               # NEW: Agent detail page
└── components/
    ├── agents/
    │   ├── agent-team-overview.tsx         # NEW: Main overview component
    │   ├── agent-card.tsx                 # NEW: Card for team board
    │   ├── agent-detail-view.tsx          # NEW: Detail page component
    │   ├── agent-capabilities.tsx         # NEW: Capabilities section
    │   ├── agent-stats-bar.tsx            # NEW: Stats cards row
    │   ├── agent-activity-history.tsx     # NEW: Paginated activity table
    │   └── agent-project-summary.tsx      # NEW: Compact summary for client page
    └── agent-badge.tsx                    # EXISTING: Extend with persona names
```

**Total: 2 pages, 7 new components, 1 config, 1 DB module, 1 type file**

---

## 2. Type Definitions

### `src/types/agent-profile.ts`

```typescript
import type { AgentId } from './agent';

// ── Static Profile (from config) ────────────────────────────

export interface AgentProfile {
  id: AgentId;
  name: string;                     // "ORION", "SCOUT", etc.
  role: string;                     // Short role label
  description: string;              // Full description for detail page
  isTeamLead: boolean;
  icon: string;                     // Lucide icon component name
  tools: AgentTool[];
  input: string;                    // What agent needs as input
  output: string;                   // What agent produces
  dependencies: {
    receivesFrom: AgentId[];        // Upstream agents
    sendsTo: AgentId[];             // Downstream agents
  };
  badges: string[];                 // Capability tags
  model: string;                    // "Claude Sonnet 4.5"
  maxTokens: number;
}

export interface AgentTool {
  name: string;                     // "extract_insights"
  description: string;              // Human-readable purpose
}

// ── Runtime Stats (from Supabase) ───────────────────────────

export interface AgentStats {
  agentId: AgentId;
  totalPipelines: number;           // Distinct pipeline runs
  totalCompletions: number;         // Completed tool_result entries
  avgDurationMs: number | null;     // Average execution time
  lastActivity: string | null;      // ISO timestamp
}

export interface AgentActivityEntry {
  id: string;
  timestamp: string;
  agent: AgentId;
  type: string;                     // 'decision' | 'tool_call' | 'tool_result' | 'checkpoint' | 'error'
  content: string;
  durationMs?: number;
  // Joined data:
  clientId?: string;
  clientName?: string;
  beraterName?: string;
  pipelineId?: string;
}

export interface AgentProjectBreakdown {
  clientId: string;
  clientName: string;
  actionCount: number;
  firstActivity: string;
  lastActivity: string;
  avgDurationMs: number | null;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
```

---

## 3. Agent Profiles Config

### `src/lib/agents/agent-profiles.ts`

```typescript
import type { AgentId } from '@/types/agent';
import type { AgentProfile } from '@/types/agent-profile';

export const AGENT_PROFILES: Record<AgentId, AgentProfile> = {
  coordinator: {
    id: 'coordinator',
    name: 'ORION',
    role: 'Teamleitung & Orchestrierung',
    description:
      'ORION ist der Teamleiter deines Agent-Teams. Er analysiert jede Anfrage, ' +
      'entscheidet welcher Spezialist als naechstes arbeiten soll, und ueberwacht ' +
      'die Qualitaet der Ergebnisse. Wenn ein Ergebnis nicht den Standards entspricht, ' +
      'fordert ORION eine Ueberarbeitung an.',
    isTeamLead: true,
    icon: 'Network',
    tools: [
      { name: 'extract_insights', description: 'SCOUT mit Transkript-Analyse beauftragen' },
      { name: 'generate_use_cases', description: 'SPARK mit Use-Case-Generierung beauftragen' },
      { name: 'request_rerun', description: 'Qualitaetspruefung: Spezialisten zur Nachbesserung auffordern' },
      { name: 'notify_user', description: 'Proaktive Benachrichtigung an den Berater senden' },
    ],
    input: 'Transkript + optionaler Checkpoint von vorherigem Lauf',
    output: 'Orchestrierungs-Entscheidungen, Qualitaetschecks, Pipeline-Steuerung',
    dependencies: {
      receivesFrom: [],
      sendsTo: ['extractor', 'generator'],
    },
    badges: ['Planung', 'Qualitaetskontrolle', 'Delegation'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  extractor: {
    id: 'extractor',
    name: 'SCOUT',
    role: 'Erkenntnis-Analyse',
    description:
      'SCOUT ist dein Analyst. Er liest Interview-Transkripte und identifiziert ' +
      'Pain Points, bestehende Prozesse und Chancen fuer KI-Einsatz. Seine Analyse ' +
      'bildet die Grundlage fuer alle weiteren Schritte.',
    isTeamLead: false,
    icon: 'ScanSearch',
    tools: [
      { name: 'extract_insights', description: 'Strukturierte Extraktion von Pain Points, Prozessen und Chancen' },
    ],
    input: 'Interview-Transkript (Freitext)',
    output: 'Pain Points, Prozesse, Opportunities, Zusammenfassung',
    dependencies: {
      receivesFrom: ['coordinator'],
      sendsTo: ['generator', 'synthesizer'],
    },
    badges: ['Transkript-Analyse', 'Pain Points', 'Prozesse', 'Chancen'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  generator: {
    id: 'generator',
    name: 'SPARK',
    role: 'Use-Case-Entwicklung',
    description:
      'SPARK ist dein Ideengeber. Basierend auf SCOUTs Erkenntnissen generiert er ' +
      '8-15 konkrete KI-Anwendungsfaelle. Jeder Use Case ist direkt mit einem ' +
      'identifizierten Pain Point verknuepft — keine theoretischen Vorschlaege.',
    isTeamLead: false,
    icon: 'Sparkles',
    tools: [
      { name: 'generate_use_cases', description: '8-15 KI-Anwendungsfaelle aus Erkenntnissen generieren' },
    ],
    input: 'Extrahierte Pain Points, Prozesse, Chancen (von SCOUT)',
    output: '8-15 Use Cases mit Titel, Beschreibung, Quellverweis',
    dependencies: {
      receivesFrom: ['coordinator', 'extractor'],
      sendsTo: ['evaluator'],
    },
    badges: ['Ideengenerierung', 'KI-Anwendungsfaelle', 'Kreativitaet'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  evaluator: {
    id: 'evaluator',
    name: 'PRISM',
    role: 'Bewertung & Scoring',
    description:
      'PRISM bewertet jeden Use Case aus drei Perspektiven: Machbarkeit, ' +
      'Business Impact und technische Komplexitaet. Jede Bewertung ist ' +
      'evidenzbasiert mit Konfidenzlevel und Begruendung.',
    isTeamLead: false,
    icon: 'BarChart3',
    tools: [
      { name: 'evaluate_use_cases', description: 'Machbarkeit, Business Impact und Komplexitaet bewerten' },
    ],
    input: 'Generierte Use Cases (von SPARK)',
    output: 'Bewertete Use Cases mit Scores (1-10) auf 3 Dimensionen',
    dependencies: {
      receivesFrom: ['generator'],
      sendsTo: ['ranker'],
    },
    badges: ['Machbarkeit', 'Business Impact', 'Komplexitaet'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  ranker: {
    id: 'ranker',
    name: 'COMPASS',
    role: 'Priorisierung & Ranking',
    description:
      'COMPASS erstellt das finale Ranking aller Use Cases. Er verwendet eine ' +
      'transparente Methodik mit gewichteten Kriterien, die auf die Prioritaeten ' +
      'des Kunden abgestimmt sind. Ergebnis: Top 5 Empfehlungen.',
    isTeamLead: false,
    icon: 'ArrowUpDown',
    tools: [
      { name: 'rank_use_cases', description: 'Gewichtetes Ranking mit Top-5-Selektion und Methodik' },
    ],
    input: 'Bewertete Use Cases (von PRISM)',
    output: 'Ranking-Methodik, Scoring, Top 5 Use Cases mit Begruendung',
    dependencies: {
      receivesFrom: ['evaluator'],
      sendsTo: [],
    },
    badges: ['Priorisierung', 'Top-5-Selektion', 'Methodik'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  synthesizer: {
    id: 'synthesizer',
    name: 'ATLAS',
    role: 'Strategische Synthese',
    description:
      'ATLAS verdichtet alle Erkenntnisse zu strategischen Themes auf Executive-Level. ' +
      'Er erstellt eine Connection-Matrix zwischen Pain Points, Use Cases und ' +
      'uebergreifenden Mustern — das grosse Bild fuer die Geschaeftsleitung.',
    isTeamLead: false,
    icon: 'Globe',
    tools: [
      { name: 'strategic_synthesis', description: 'Strategische Themes und Executive Summary erstellen' },
    ],
    input: 'Extrahierte Insights (von SCOUT)',
    output: 'Strategische Themes, Connection Matrix, Executive Summary',
    dependencies: {
      receivesFrom: ['extractor'],
      sendsTo: [],
    },
    badges: ['Strategische Themes', 'Executive Summary', 'Gesamtbild'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },
};

// Helper: Get profile by AgentId
export function getAgentProfile(id: AgentId): AgentProfile {
  return AGENT_PROFILES[id];
}

// Helper: Get display name
export function getAgentDisplayName(id: AgentId): string {
  return AGENT_PROFILES[id].name;
}

// All agents in pipeline order
export const AGENT_ORDER: AgentId[] = [
  'coordinator', 'extractor', 'generator', 'evaluator', 'ranker', 'synthesizer',
];
```

### Color Extension for Agent Badge

Extend existing `AGENT_THEME_CLASSES` in `src/components/agent-badge.tsx` to include gradient:

```typescript
// Add to existing AGENT_THEME_CLASSES
coordinator: {
  text: 'text-primary',
  border: 'border-primary/30',
  dot: 'bg-primary',
  bg: 'bg-primary/10',
  gradient: 'from-primary/20 to-primary/5',   // NEW
},
extractor: {
  text: 'text-blue-600 dark:text-blue-400',
  border: 'border-blue-500/30',
  dot: 'bg-blue-600 dark:bg-blue-400',
  bg: 'bg-blue-500/10',
  gradient: 'from-blue-500/20 to-blue-500/5',  // NEW
},
// ... etc for all agents
```

---

## 4. Data Access Layer

### `src/lib/db/agent-stats.ts`

All queries operate on the existing `activity_log` table with JOINs through `pipelines`.

**Challenge**: Supabase JS client doesn't support multi-hop JOINs easily
(`activity_log → pipelines → clients`). Two options:

- **Option A**: Supabase DB View (recommended) — single migration, clean queries
- **Option B**: Two-step queries in JS — more code, no migration needed

**Decision**: Option A — Create a `agent_activity_view` in Supabase.

### Migration: `agent_activity_view`

```sql
-- Migration: create_agent_activity_view

CREATE OR REPLACE VIEW agent_activity_view AS
SELECT
  al.id,
  al.pipeline_id,
  al.timestamp,
  al.agent,
  al.type,
  al.content,
  al.reasoning,
  al.data,
  al.duration_ms,
  p.client_id,
  c.name AS client_name,
  b.name AS berater_name
FROM activity_log al
LEFT JOIN pipelines p ON al.pipeline_id = p.id
LEFT JOIN clients c ON p.client_id = c.id
LEFT JOIN berater b ON p.berater_id = b.id;
```

### Query Functions

```typescript
import { supabase } from './supabase';
import type {
  AgentStats,
  AgentActivityEntry,
  AgentProjectBreakdown,
  PaginatedResult,
} from '@/types/agent-profile';
import type { AgentId } from '@/types/agent';

// ── Global Stats (for overview page) ───────────────────────

export async function getAgentStats(): Promise<AgentStats[]> {
  // Use RPC for aggregation (cleaner than client-side grouping)
  const { data, error } = await supabase.rpc('get_agent_stats');
  if (error) throw new Error(`Failed to load agent stats: ${error.message}`);
  return data as AgentStats[];
}

// Corresponding SQL function:
// CREATE OR REPLACE FUNCTION get_agent_stats()
// RETURNS TABLE (
//   agent_id text,
//   total_pipelines bigint,
//   total_completions bigint,
//   avg_duration_ms numeric,
//   last_activity timestamptz
// ) AS $$
//   SELECT
//     agent AS agent_id,
//     COUNT(DISTINCT pipeline_id) AS total_pipelines,
//     COUNT(*) FILTER (WHERE type = 'tool_result') AS total_completions,
//     ROUND(AVG(duration_ms) FILTER (WHERE type = 'tool_result')) AS avg_duration_ms,
//     MAX(timestamp) AS last_activity
//   FROM activity_log
//   GROUP BY agent
// $$ LANGUAGE sql STABLE;

// ── Single Agent Activity (paginated, for detail page) ─────

export async function getAgentActivity(
  agentId: AgentId,
  options: {
    page?: number;
    pageSize?: number;
    clientId?: string;
    beraterName?: string;
  } = {}
): Promise<PaginatedResult<AgentActivityEntry>> {
  const { page = 1, pageSize = 20, clientId, beraterName } = options;
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from('agent_activity_view')
    .select('*', { count: 'exact' })
    .eq('agent', agentId)
    .in('type', ['decision', 'tool_call', 'tool_result', 'checkpoint', 'error'])
    .order('timestamp', { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (clientId) query = query.eq('client_id', clientId);
  if (beraterName) query = query.eq('berater_name', beraterName);

  const { data, error, count } = await query;
  if (error) throw new Error(`Failed to load agent activity: ${error.message}`);

  const entries: AgentActivityEntry[] = (data ?? []).map(row => ({
    id: row.id,
    timestamp: row.timestamp,
    agent: row.agent,
    type: row.type,
    content: row.content,
    durationMs: row.duration_ms ?? undefined,
    clientId: row.client_id ?? undefined,
    clientName: row.client_name ?? undefined,
    beraterName: row.berater_name ?? undefined,
    pipelineId: row.pipeline_id ?? undefined,
  }));

  return {
    data: entries,
    total: count ?? 0,
    page,
    pageSize,
    hasMore: offset + pageSize < (count ?? 0),
  };
}

// ── Per-Project Breakdown (for detail page) ────────────────

export async function getAgentProjectBreakdown(
  agentId: AgentId
): Promise<AgentProjectBreakdown[]> {
  const { data, error } = await supabase.rpc('get_agent_project_breakdown', {
    p_agent_id: agentId,
  });
  if (error) throw new Error(`Failed to load project breakdown: ${error.message}`);
  return data as AgentProjectBreakdown[];
}

// Corresponding SQL function:
// CREATE OR REPLACE FUNCTION get_agent_project_breakdown(p_agent_id text)
// RETURNS TABLE (
//   client_id uuid,
//   client_name text,
//   action_count bigint,
//   first_activity timestamptz,
//   last_activity timestamptz,
//   avg_duration_ms numeric
// ) AS $$
//   SELECT
//     c.id AS client_id,
//     c.name AS client_name,
//     COUNT(*) AS action_count,
//     MIN(al.timestamp) AS first_activity,
//     MAX(al.timestamp) AS last_activity,
//     ROUND(AVG(al.duration_ms) FILTER (WHERE al.type = 'tool_result')) AS avg_duration_ms
//   FROM activity_log al
//   JOIN pipelines p ON al.pipeline_id = p.id
//   JOIN clients c ON p.client_id = c.id
//   WHERE al.agent = p_agent_id
//   GROUP BY c.id, c.name
//   ORDER BY MAX(al.timestamp) DESC
// $$ LANGUAGE sql STABLE;

// ── Recent Global Activity (for overview feed) ─────────────

export async function getRecentActivity(
  limit: number = 20
): Promise<AgentActivityEntry[]> {
  const { data, error } = await supabase
    .from('agent_activity_view')
    .select('*')
    .in('type', ['tool_call', 'tool_result', 'checkpoint'])
    .order('timestamp', { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to load recent activity: ${error.message}`);

  return (data ?? []).map(row => ({
    id: row.id,
    timestamp: row.timestamp,
    agent: row.agent,
    type: row.type,
    content: row.content,
    durationMs: row.duration_ms ?? undefined,
    clientId: row.client_id ?? undefined,
    clientName: row.client_name ?? undefined,
    beraterName: row.berater_name ?? undefined,
    pipelineId: row.pipeline_id ?? undefined,
  }));
}

// ── Project Agent Summary (compact, for client page) ───────

export async function getProjectAgentSummary(
  clientId: string
): Promise<{ agentId: AgentId; actionCount: number; lastActivity: string }[]> {
  const { data, error } = await supabase
    .from('agent_activity_view')
    .select('agent, timestamp')
    .eq('client_id', clientId)
    .in('type', ['tool_call', 'tool_result']);

  if (error) throw new Error(`Failed to load project agent summary: ${error.message}`);

  // Group by agent in JS (small dataset per project)
  const grouped = new Map<AgentId, { count: number; lastTs: string }>();
  for (const row of data ?? []) {
    const existing = grouped.get(row.agent as AgentId);
    if (!existing) {
      grouped.set(row.agent as AgentId, { count: 1, lastTs: row.timestamp });
    } else {
      existing.count++;
      if (row.timestamp > existing.lastTs) existing.lastTs = row.timestamp;
    }
  }

  return Array.from(grouped.entries())
    .map(([agentId, { count, lastTs }]) => ({
      agentId,
      actionCount: count,
      lastActivity: lastTs,
    }))
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}
```

### Required Supabase Migration

```sql
-- Migration name: create_agent_activity_view_and_functions

-- 1. View for easy querying
CREATE OR REPLACE VIEW agent_activity_view AS
SELECT
  al.id,
  al.pipeline_id,
  al.timestamp,
  al.agent,
  al.type,
  al.content,
  al.reasoning,
  al.data,
  al.duration_ms,
  p.client_id,
  c.name AS client_name,
  b.name AS berater_name
FROM activity_log al
LEFT JOIN pipelines p ON al.pipeline_id = p.id
LEFT JOIN clients c ON p.client_id = c.id
LEFT JOIN berater b ON p.berater_id = b.id;

-- 2. Stats aggregation function
CREATE OR REPLACE FUNCTION get_agent_stats()
RETURNS TABLE (
  agent_id text,
  total_pipelines bigint,
  total_completions bigint,
  avg_duration_ms numeric,
  last_activity timestamptz
) LANGUAGE sql STABLE AS $$
  SELECT
    agent,
    COUNT(DISTINCT pipeline_id),
    COUNT(*) FILTER (WHERE type = 'tool_result'),
    ROUND(AVG(duration_ms) FILTER (WHERE type = 'tool_result')),
    MAX(timestamp)
  FROM activity_log
  GROUP BY agent
$$;

-- 3. Per-project breakdown function
CREATE OR REPLACE FUNCTION get_agent_project_breakdown(p_agent_id text)
RETURNS TABLE (
  client_id uuid,
  client_name text,
  action_count bigint,
  first_activity timestamptz,
  last_activity timestamptz,
  avg_duration_ms numeric
) LANGUAGE sql STABLE AS $$
  SELECT
    c.id,
    c.name,
    COUNT(*),
    MIN(al.timestamp),
    MAX(al.timestamp),
    ROUND(AVG(al.duration_ms) FILTER (WHERE al.type = 'tool_result'))
  FROM activity_log al
  JOIN pipelines p ON al.pipeline_id = p.id
  JOIN clients c ON p.client_id = c.id
  WHERE al.agent = p_agent_id
  GROUP BY c.id, c.name
  ORDER BY MAX(al.timestamp) DESC
$$;
```

---

## 5. Component Architecture

### Component Tree

```
/dashboard/agents
└── <AppShell>
    └── <Suspense fallback={<AgentTeamSkeleton />}>
        └── <AgentTeamOverview>
            ├── Hero Section (title + subtitle)
            ├── <AgentCard profile={ORION} stats={...} isTeamLead />
            ├── <div className="grid grid-cols-3 lg:grid-cols-5">
            │   ├── <AgentCard profile={SCOUT} stats={...} />
            │   ├── <AgentCard profile={SPARK} stats={...} />
            │   ├── <AgentCard profile={PRISM} stats={...} />
            │   ├── <AgentCard profile={COMPASS} stats={...} />
            │   └── <AgentCard profile={ATLAS} stats={...} />
            │
            └── "Letzte Aktivitaeten" Section
                └── <AgentActivityEntry /> × N

/dashboard/agents/[agentId]
└── <AppShell>
    └── <Suspense fallback={<AgentDetailSkeleton />}>
        └── <AgentDetailView agentId={agentId}>
            ├── Breadcrumb: Mein Team > SCOUT
            ├── <AgentProfileHeader profile={...} stats={...} />
            ├── <AgentStatsBar stats={...} projectBreakdown={...} />
            ├── <AgentCapabilities profile={...} />
            └── <AgentActivityHistory agentId={...} />
```

### 5.1 Page: `/dashboard/agents/page.tsx`

```typescript
// Thin server component wrapper

import { AppShell } from '@/components/app-shell';
import { AgentTeamOverview } from '@/components/agents/agent-team-overview';
import { Suspense } from 'react';

export default function AgentsPage() {
  return (
    <AppShell>
      <Suspense fallback={<AgentTeamSkeleton />}>
        <AgentTeamOverview />
      </Suspense>
    </AppShell>
  );
}
```

### 5.2 Page: `/dashboard/agents/[agentId]/page.tsx`

```typescript
import { AppShell } from '@/components/app-shell';
import { AgentDetailView } from '@/components/agents/agent-detail-view';
import { AGENT_PROFILES } from '@/lib/agents/agent-profiles';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import type { AgentId } from '@/types/agent';

const VALID_AGENT_IDS = Object.keys(AGENT_PROFILES);

export default async function AgentDetailPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const { agentId } = await params;

  if (!VALID_AGENT_IDS.includes(agentId)) {
    notFound();
  }

  return (
    <AppShell>
      <Suspense fallback={<AgentDetailSkeleton />}>
        <AgentDetailView agentId={agentId as AgentId} />
      </Suspense>
    </AppShell>
  );
}
```

### 5.3 Component: `AgentTeamOverview`

**Props**: None (fetches data internally)

**Responsibilities**:
- Fetch `getAgentStats()` and `getRecentActivity()`
- Render hero section with title "Mein Agent-Team"
- Render ORION card (larger) + 5 specialist cards in grid
- Render recent activity feed below

**Layout**:
```
┌─────────────────────────────────────────────────────────────────┐
│  Mein Agent-Team                                                │
│  Dein KI-Team analysiert Transkripte und generiert Use Cases.   │
│                                                                  │
│  ┌─────────────────────────────────────────────┐                │
│  │  ★ ORION — Team Lead                        │ full-width     │
│  │  Network-Icon · Teamleitung & Orchestrierung │                │
│  │  42 Einsaetze · 12 Projekte · Vor 2h aktiv  │                │
│  └─────────────────────────────────────────────┘                │
│                                                                  │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐  │
│  │ SCOUT   │ │ SPARK   │ │ PRISM   │ │ COMPASS │ │ ATLAS   │  │
│  │ Search  │ │ Spark   │ │ Chart   │ │ Arrow   │ │ Globe   │  │
│  │ 38x     │ │ 35x     │ │ 30x     │ │ 28x     │ │ 25x     │  │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘  │
│                                                                  │
│  ─── Letzte Aktivitaeten ────────────────────────────────────── │
│  🔵 SCOUT analysierte Firma B · Max M. · vor 2h                │
│  🟣 ORION startete Pipeline · Max M. · vor 2h                  │
│  🟢 SPARK generierte 12 Use Cases · vor 1d                     │
└─────────────────────────────────────────────────────────────────┘
```

**Grid**: `grid-cols-2 sm:grid-cols-3 lg:grid-cols-5` for the 5 specialist cards.

### 5.4 Component: `AgentCard`

**Props**:
```typescript
interface AgentCardProps {
  profile: AgentProfile;
  stats: AgentStats | null;        // null if no data yet
  isTeamLead?: boolean;            // Renders larger variant
  onNavigate?: (agentId: AgentId) => void;
}
```

**Styling** (follows existing `ClientCard` pattern):
```typescript
className={cn(
  'group relative rounded-2xl p-5 cursor-pointer transition-all duration-300',
  'glass-card border border-border',
  'hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-1',
  isTeamLead && 'col-span-full p-6',
)}
```

**Structure**:
```
┌──────────────────────────────────────┐
│  [Icon in gradient circle]  Name     │
│                             Role     │
│                                      │
│  Badge Badge Badge                   │
│                                      │
│  42 Einsaetze · Ø 3.2s · Vor 2h     │
└──────────────────────────────────────┘
```

**Team Lead Variant** (isTeamLead = true):
- `col-span-full` — takes entire row
- Slightly larger padding (`p-6`)
- "Team Lead" badge in top-right
- Horizontal layout: icon left, info center, stats right

### 5.5 Component: `AgentDetailView`

**Props**:
```typescript
interface AgentDetailViewProps {
  agentId: AgentId;
}
```

**Responsibilities**:
- Fetch stats, project breakdown, initial activity page
- Render breadcrumb, header, stats, capabilities, history

**Layout**:
```
Mein Team > SCOUT                         (breadcrumb)

┌─────────────────────────────────────────────────────┐
│  [Large Icon]                                        │
│  SCOUT — Erkenntnis-Analyse                         │
│                                                      │
│  "SCOUT ist dein Analyst. Er liest Interview-..."   │
│                                                      │
│  [Transkript-Analyse] [Pain Points] [Prozesse]      │
└─────────────────────────────────────────────────────┘

┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
│ Einsaetze│ │ Ø Dauer  │ │ Projekte │ │ Letzte   │
│    38    │ │   3.2s   │ │    8     │ │  vor 2h  │
└──────────┘ └──────────┘ └──────────┘ └──────────┘

── Faehigkeiten ──────────────────────────────────────
  Tools: extract_insights — Strukturierte Extraktion...
  Input: Interview-Transkript (Freitext)
  Output: Pain Points, Prozesse, Opportunities
  Bekommt Input von: ORION
  Liefert an: SPARK, ATLAS
  Modell: Claude Sonnet 4.5 · 16.384 Tokens

── Aktivitaets-Historie ──────────────────────────────
  [Filter: Alle Projekte ▾] [Alle Berater ▾]

  Datum       | Projekt     | Aktion              | Dauer | Berater
  13.02 14:32 | Firma B     | Extraktion gestartet| 3.1s  | Max M.
  12.02 09:15 | Firma A     | Extraktion gestartet| 4.2s  | Lisa K.
  ...

  [1] [2] [3] ... [Weiter →]
```

### 5.6 Component: `AgentCapabilities`

**Props**:
```typescript
interface AgentCapabilitiesProps {
  profile: AgentProfile;
}
```

**Renders**:
- Tools list with descriptions
- Input → Output flow
- Dependency chain (with links to other agents)
- Model info badge

**Dependency visualization** (simple text, not a diagram):
```
Bekommt Input von:  [ORION]  ← clickable badge, links to /dashboard/agents/coordinator
Liefert Output an:  [SPARK] [ATLAS]  ← clickable badges
```

### 5.7 Component: `AgentStatsBar`

**Props**:
```typescript
interface AgentStatsBarProps {
  stats: AgentStats | null;
  projectBreakdown: AgentProjectBreakdown[];
}
```

**Renders**: 4 stat cards in a row (follows dashboard stats pattern):
1. Einsaetze gesamt (number)
2. Ø Dauer (formatted: "3.2s" or "1.5min")
3. Projekte (number of distinct projects)
4. Letzte Aktivitaet (relative time: "vor 2h")

**Styling**: Same `glass-card rounded-2xl p-5` pattern as dashboard stats.

### 5.8 Component: `AgentActivityHistory`

**Props**:
```typescript
interface AgentActivityHistoryProps {
  agentId: AgentId;
}
```

**State**: Manages pagination, filters internally.

**Features**:
- Table with columns: Datum, Projekt, Aktion, Dauer, Berater
- Dropdown filters: Projekt (all clients), Berater (all berater)
- Pagination: 20 per page, page numbers + prev/next
- Empty state: "Noch keine Aktivitaeten fuer diesen Agent."

**Filtering**: Uses `getAgentActivity(agentId, { page, clientId, beraterName })`.

**Table styling**: Uses existing `<Table>` component with `hover:bg-muted/30` rows.

### 5.9 Component: `AgentProjectSummary` (compact, for client page)

**Props**:
```typescript
interface AgentProjectSummaryProps {
  clientId: string;
}
```

**Renders**: Compact list of agents active in this project.

```
── Beteiligte Agents ─────────────────────
  🟣 ORION    · 5 Aktionen · Vor 2h  [→]
  🔵 SCOUT    · 3 Aktionen · Vor 2h  [→]
  🟢 SPARK    · 2 Aktionen · Vor 3h  [→]
  🟡 PRISM    · 2 Aktionen · Vor 3h  [→]
  🔴 COMPASS  · 1 Aktion   · Vor 3h  [→]
```

Each row links to `/dashboard/agents/[agentId]`.

---

## 6. Navigation Integration

### AppShell Sidebar Addition

Add "Mein Team" navigation item to the AppShell sidebar, between existing items:

```typescript
// In app-shell.tsx navigation items array:
{
  href: '/dashboard/agents',
  label: 'Mein Team',
  icon: Users,          // from lucide-react
  isActive: pathname?.startsWith('/dashboard/agents'),
}
```

**Position**: After "Projekte", before any settings/admin items.

---

## 7. Implementation Order

Build bottom-up to enable testing at each step:

```
Step 1: Types + Config (no UI)
  → src/types/agent-profile.ts
  → src/lib/agents/agent-profiles.ts

Step 2: Supabase Migration
  → agent_activity_view + RPC functions
  → Verify pipelines.berater_id FK exists

Step 3: Data Access Layer
  → src/lib/db/agent-stats.ts
  → Test queries against real data

Step 4: Overview Page (skeleton)
  → src/app/dashboard/agents/page.tsx
  → src/components/agents/agent-team-overview.tsx
  → src/components/agents/agent-card.tsx
  → Add nav item to AppShell

Step 5: Detail Page
  → src/app/dashboard/agents/[agentId]/page.tsx
  → src/components/agents/agent-detail-view.tsx
  → src/components/agents/agent-capabilities.tsx
  → src/components/agents/agent-stats-bar.tsx

Step 6: Activity History (paginated)
  → src/components/agents/agent-activity-history.tsx
  → Filters + pagination

Step 7: Project Summary (compact)
  → src/components/agents/agent-project-summary.tsx
  → Embed in client detail page

Step 8: Polish
  → Animations (fade-up + stagger)
  → Empty states
  → Loading skeletons
  → Responsive breakpoints
```

---

## 8. Styling Rules (project-specific)

All components must follow these established patterns:

| Pattern | Rule |
|---------|------|
| Cards | `glass-card rounded-2xl border border-border` |
| Hover | `hover:border-primary/30 hover:shadow-lg hover:-translate-y-1` |
| Animation | `opacity-0 animate-fade-up stagger-{n}` |
| Dual theme | Always pair: `text-blue-600 dark:text-blue-400` |
| Backgrounds | `bg-secondary/50 dark:bg-card/50` (never single) |
| Scrolling | `overflow-y-auto no-scrollbar` or `elegant-scrollbar` |
| Spacing | `p-5` for cards, `gap-4` for grids |
| Rounded | `rounded-2xl` for cards, `rounded-xl` for icons |
| Agent colors | Use existing `AGENT_THEME_CLASSES` from agent-badge.tsx |

---

## 9. Empty States

| Scenario | Message |
|----------|---------|
| No stats yet (agent never ran) | "Noch keine Einsaetze. Starte eine Analyse, um {NAME} in Aktion zu sehen." |
| No activity for filters | "Keine Aktivitaeten fuer die gewaehlten Filter." |
| No agents active in project | "In diesem Projekt wurden noch keine Agents eingesetzt." |
| No recent activity globally | "Noch keine Aktivitaeten. Starte dein erstes Projekt!" |

---

## 10. Open Migration Question

**Verify before implementation**: Does `pipelines.berater_id` exist as FK to `berater.id`?

If not, a migration is needed:
```sql
ALTER TABLE pipelines
  ADD COLUMN IF NOT EXISTS berater_id uuid REFERENCES berater(id);
```

---

*Erstellt: 2026-02-13*
*Naechster Schritt: Implementation in der oben definierten Reihenfolge (Step 1-8)*
