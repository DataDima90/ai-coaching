# Design: Finding-Facetten (Erkennungs-Metadaten)

> **Status**: READY FOR REVIEW
> **Prereq**: [REQUIREMENTS-finding-facets.md](REQUIREMENTS-finding-facets.md)
> **Date**: 2026-02-17

---

## Overview

Extend the Ausgangslage knowledge model with 4 "facets" per Finding:
1. **Betroffene Abteilung(en)** — dynamically extracted by SCOUT
2. **Betroffene Prozesse** — dynamically extracted by SCOUT
3. **Stakeholder-Ebene** — categorized by SCOUT
4. **Quellen-Abdeckung** — computed from citations (no LLM needed)

The existing Dimensions-Ansicht stays primary. Facets appear as badges on findings + a filter bar above.

---

## 1. Database Schema Migration

### 1.1 ALTER `findings` table

Add 3 new columns (source_count is computed, not stored):

```sql
-- Migration: add_finding_facets
ALTER TABLE findings
  ADD COLUMN affected_departments text[] DEFAULT '{}'::text[],
  ADD COLUMN affected_processes text[] DEFAULT '{}'::text[],
  ADD COLUMN stakeholder_level text DEFAULT NULL;

-- Constraint for stakeholder_level values
ALTER TABLE findings
  ADD CONSTRAINT findings_stakeholder_level_check
  CHECK (stakeholder_level IS NULL OR stakeholder_level = ANY(
    ARRAY['operativ', 'management', 'c-level', 'querschnitt']
  ));

-- Index for department filtering (GIN for array containment queries)
CREATE INDEX idx_findings_departments ON findings USING GIN (affected_departments);
```

**Why these column types?**
- `text[]` for departments/processes: Supabase/PostgreSQL arrays support `@>` containment queries, perfect for filtering "find all findings where 'IT' is in affected_departments"
- `text` with CHECK for stakeholder_level: Enum-like behavior without a custom PG type
- No column for `source_count`: Computed at query time or in the application layer from citations

### 1.2 Backward Compatibility

Existing findings (39 rows) will have:
- `affected_departments = '{}'` (empty array)
- `affected_processes = '{}'` (empty array)
- `stakeholder_level = NULL`

These display as "no facets" in the UI — no migration of existing data needed.

---

## 2. Type System Changes

### 2.1 `src/types/ausgangslage.ts` — New Types

```typescript
// ── Facet Types ───────────────────────────────────────

export type StakeholderLevel = 'operativ' | 'management' | 'c-level' | 'querschnitt';

// Add to Finding interface:
export interface Finding {
  // ... existing fields ...
  affected_departments: string[];
  affected_processes: string[];
  stakeholder_level: StakeholderLevel | null;
  // Computed (not stored in DB):
  source_count?: number;
}

// Add to ExtractedFinding interface:
export interface ExtractedFinding {
  // ... existing fields ...
  affected_departments: string[];
  affected_processes: string[];
  stakeholder_level: StakeholderLevel;
}

// Add to FindingRow interface:
export interface FindingRow {
  // ... existing fields ...
  affected_departments: string[] | null;
  affected_processes: string[] | null;
  stakeholder_level: string | null;
}
```

### 2.2 `src/lib/schemas.ts` — Zod Extensions

```typescript
const StakeholderLevelSchema = z.enum(['operativ', 'management', 'c-level', 'querschnitt']);

// Extend ExtractedFindingSchema:
export const ExtractedFindingSchema = z.object({
  // ... existing fields ...
  affected_departments: z.array(z.string()).default([]),
  affected_processes: z.array(z.string()).default([]),
  stakeholder_level: StakeholderLevelSchema,
});
```

---

## 3. SCOUT Prompt Extension

### 3.1 New Section in System Prompt

Add after the existing `<dimension_assignment>` section:

```xml
<facets>
FACETTEN — Zusaetzliche Metadaten pro Finding:

1. BETROFFENE ABTEILUNGEN (affected_departments):
   Welche Abteilung(en) im Unternehmen sind von diesem Finding BETROFFEN?
   - NICHT die Abteilung des Sprechers, sondern die Abteilung die das Problem/die Situation betrifft
   - Beispiel: Der CFO sagt "Die Produktion liefert falsche Stueckzahlen" → ["Produktion", "Finanzen"]
   - Kann mehrere Abteilungen enthalten
   - Wenn es das gesamte Unternehmen betrifft → ["Unternehmensweit"]
   - Verwende die im Unternehmen ueblichen Bezeichnungen (wie im Transkript erwaehnt)
   - Haeufige Abteilungen: IT, Finanzen, Vertrieb, Marketing, Produktion, HR, Einkauf, Logistik, Kundenservice, Geschaeftsfuehrung
   - Kann leer sein wenn keine Abteilung klar erkennbar

2. BETROFFENE PROZESSE (affected_processes):
   Welche konkreten Geschaeftsprozesse sind betroffen?
   - Verwende die Bezeichnungen wie im Transkript erwaehnt
   - Beispiele: "Monatsabschluss", "Auftragserfassung", "Reklamationsbearbeitung"
   - Kann leer sein wenn kein spezifischer Prozess erkennbar
   - Maximal 3 Prozesse pro Finding

3. STAKEHOLDER-EBENE (stakeholder_level):
   Auf welcher Organisationsebene ist dieses Finding primaer relevant?
   - "operativ": Betrifft Tagesgeschaeft, ausfuehrende Mitarbeiter, operative Ablaeufe
   - "management": Betrifft Abteilungsleitung, mittleres Management, taktische Entscheidungen
   - "c-level": Betrifft Geschaeftsfuehrung, strategische Ausrichtung, Investitionsentscheidungen
   - "querschnitt": Betrifft alle Ebenen gleichermassen (z.B. Unternehmenskultur, Compliance)
</facets>
```

### 3.2 Update Tool Schema

Add 3 new properties to the existing `extract_ausgangslage` tool's `findings` items:

```typescript
// Inside EXTRACT_AUSGANGSLAGE_TOOL.input_schema.properties.findings.items.properties:
affected_departments: {
  type: 'array',
  items: { type: 'string' },
  description: 'Departments AFFECTED by this finding (not the speaker department). Use company-internal names. Empty if not department-specific.',
},
affected_processes: {
  type: 'array',
  items: { type: 'string' },
  description: 'Specific business processes affected. Use names as mentioned in the source. Max 3. Empty if no specific process.',
},
stakeholder_level: {
  type: 'string',
  enum: ['operativ', 'management', 'c-level', 'querschnitt'],
  description: 'Primary organizational level where this finding is most relevant.',
},
```

Add all 3 to the `required` array.

### 3.3 Update Few-Shot Example

Extend the existing example findings with facet data:

```
Finding 1 (Schmerzpunkte):
- affected_departments: ["Finanzen"]
- affected_processes: ["Monatsabschluss", "Reporting"]
- stakeholder_level: "operativ"

Finding 2 (Technologie):
- affected_departments: ["IT"]
- affected_processes: []
- stakeholder_level: "management"

Finding 3 (Erwartungen):
- affected_departments: ["Finanzen"]
- affected_processes: ["Monatsabschluss"]
- stakeholder_level: "management"

Finding 4 (Rahmenbedingungen):
- affected_departments: ["IT", "Unternehmensweit"]
- affected_processes: []
- stakeholder_level: "c-level"
```

---

## 4. Data Flow Changes

### 4.1 `saveFindings()` — Persist Facets

In `src/lib/db/ausgangslage.ts`, the INSERT for new findings needs the new columns:

```typescript
// In saveFindings(), the insert block:
const { data: newFinding, error: insertError } = await supabase
  .from('findings')
  .insert({
    client_id: clientId,
    dimension: extracted.dimension,
    title: extracted.title,
    description: extracted.description,
    severity: extracted.severity,
    status: 'confirmed',
    confidence: 'medium',
    tags: extracted.tags,
    created_by: 'agent:scout',
    updated_by: 'agent:scout',
    sort_order: nextOrder,
    // NEW: facets
    affected_departments: extracted.affected_departments,
    affected_processes: extracted.affected_processes,
    stakeholder_level: extracted.stakeholder_level,
  })
  .select('id')
  .single();
```

**Accumulation behavior for facets:**
When SCOUT matches an existing finding (via `match_hint`), the current behavior only appends citations and upgrades confidence. For facets:
- **Do NOT overwrite** existing facets on update — the first extraction's facets stand
- Rationale: A second interview might mention the same finding from a different department's perspective, but the original department assignment from the first extraction is still valid
- Future: Allow Berater to manually merge/edit facets

### 4.2 `loadFindings()` — Return Facets

The existing `toFinding()` mapper needs to include the new fields:

```typescript
function toFinding(row: FindingRow): Omit<Finding, 'citations'> {
  return {
    // ... existing fields ...
    affected_departments: row.affected_departments ?? [],
    affected_processes: row.affected_processes ?? [],
    stakeholder_level: row.stakeholder_level as StakeholderLevel | null,
  };
}
```

### 4.3 Source Count Computation

Compute `source_count` in `loadFindings()` after loading citations:

```typescript
// After grouping citations by finding_id:
const sourceCountByFinding = new Map<string, number>();
for (const [findingId, cits] of citationsByFinding) {
  const uniqueSources = new Set(cits.map(c => c.source_id).filter(Boolean));
  sourceCountByFinding.set(findingId, uniqueSources.size);
}

return (findingRows as FindingRow[]).map((row) => ({
  ...toFinding(row),
  citations: citationsByFinding.get(row.id) ?? [],
  source_count: sourceCountByFinding.get(row.id) ?? 0,
}));
```

### 4.4 API Response — No Changes Needed

The `/api/clients/[id]/ausgangslage` route already returns the full `Finding` objects. The new fields will automatically be included since `loadFindings()` produces them.

---

## 5. UI Component Design

### 5.1 Filter Bar (`FacetFilterBar`)

Position: Above the "Reifegrad-Dimensionen" section in `AusgangslageFindingsView`.

```
┌──────────────────────────────────────────────────────────┐
│ Alle │ IT │ Finanzen │ Marketing │ Produktion │ HR │ ... │
└──────────────────────────────────────────────────────────┘
```

**Behavior:**
- Dynamically populated from all unique `affected_departments` values across all findings
- "Alle" chip always first (active by default)
- Click a chip → filter findings across ALL dimensions (show only findings that contain this department)
- Active chip gets a highlighted style (filled background)
- Single-select for v1 (click another chip = switch, not add)
- Empty dimensions (after filtering) are collapsed/hidden
- Count badge on each chip: number of findings with that department

**Implementation:**
```typescript
interface FacetFilterBarProps {
  findings: Finding[];
  activeDepartment: string | null; // null = "Alle"
  onFilter: (department: string | null) => void;
}
```

### 5.2 Finding Facet Badges

Position: In `FindingCard`, after the existing badges (severity, confidence, status).

Layout within a finding card header:
```
┌────────────────────────────────────────────────────────┐
│ Manueller Monatsabschluss    │ high │ ✓ confirmed │    │
│ [Finanzen] [IT]  [Monatsabschluss]  [👤 operativ]  │    │
│ [3 Quellen]                                           │
│ Der Monatsabschluss erfordert manuellen Datenexport.. │
└────────────────────────────────────────────────────────┘
```

**Badge designs:**

| Badge | Style | Example |
|-------|-------|---------|
| Department | Solid color chip, each department gets a consistent color from a palette | `IT` with blue bg |
| Process | Outlined chip with gear icon | `⚙ Monatsabschluss` |
| Stakeholder | Small text label or icon | `👤 operativ` or `C` for c-level |
| Source count | Only if > 1; outlined with number | `📄 3 Quellen` |

**Department color assignment:**
Use a deterministic hash of the department name to pick from a fixed palette of 8 colors. This ensures the same department always gets the same color across all findings, without needing a predefined mapping.

```typescript
const DEPT_COLORS = [
  'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
  'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
  'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30',
  'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
  'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
];

function getDeptColor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0;
  return DEPT_COLORS[Math.abs(hash) % DEPT_COLORS.length];
}
```

### 5.3 Übersichts-Tab Mini-Statistik

Position: In the `ÜbersichtSection` component, after the existing status line, before the gaps section.

```
┌─────────────────────────────────────────────┐
│ Betroffene Abteilungen                      │
│ ████████████████████  IT (12)               │
│ █████████████         Finanzen (8)          │
│ ████████              Marketing (5)          │
│ ████                  HR (3)                │
│ ██                    Produktion (2)         │
└─────────────────────────────────────────────┘
```

**Data source:** Aggregate `affected_departments` from all findings for the client. This can be done client-side from the existing findings data (no new API endpoint needed).

**Implementation:**
```typescript
function DepartmentStats({ findings }: { findings: Finding[] }) {
  // Count occurrences of each department across all findings
  const counts = new Map<string, number>();
  for (const f of findings) {
    for (const dept of f.affected_departments) {
      counts.set(dept, (counts.get(dept) ?? 0) + 1);
    }
  }
  // Sort by count descending, take top 8
  const sorted = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  // Render horizontal bars
  // ...
}
```

The Übersichts-Tab will need to load findings data. Currently it doesn't — it only has sources and research. Options:
- **Option A**: Pass findings down from the parent (already loaded by AusgangslageFindingsView when that tab was visited)
- **Option B**: Add a lightweight API call for department aggregation
- **Chosen: Option A** — the parent `ResultsPanel` already loads findings for the Ausgangslage tab. We pass them to Übersicht too. If the user hasn't visited Ausgangslage yet, we fetch on demand.

Actually, looking at the current architecture more carefully: `ResultsPanel` doesn't pre-load findings — `AusgangslageFindingsView` fetches its own data internally. To avoid duplicating the fetch:

**Revised approach**: Add a new lightweight endpoint or reuse existing data:
- The `ÜbersichtSection` already receives `sources` and `research` as props
- Add a new prop `findingStats` that the parent fetches once:

```typescript
// New function in src/lib/db/ausgangslage.ts:
export async function loadFacetStats(clientId: string): Promise<{
  departmentCounts: Record<string, number>;
  totalFindings: number;
}> {
  const { data, error } = await supabase
    .from('findings')
    .select('affected_departments')
    .eq('client_id', clientId)
    .neq('status', 'superseded');

  if (error) throw new Error(`Failed to load facet stats: ${error.message}`);

  const counts: Record<string, number> = {};
  let total = 0;
  for (const row of data ?? []) {
    total++;
    for (const dept of (row.affected_departments ?? [])) {
      counts[dept] = (counts[dept] ?? 0) + 1;
    }
  }
  return { departmentCounts: counts, totalFindings: total };
}
```

This is a lightweight query (only fetches one column) and can be called from the Ausgangslage API route alongside existing data.

---

## 6. Affected Files Summary

### Must Change:
| File | Change |
|------|--------|
| `src/types/ausgangslage.ts` | Add `StakeholderLevel` type, extend `Finding`, `ExtractedFinding`, `FindingRow` |
| `src/lib/schemas.ts` | Add `StakeholderLevelSchema`, extend `ExtractedFindingSchema` |
| `src/lib/stages/extract-ausgangslage.ts` | Extend system prompt (facets section), tool schema (3 new properties), few-shot example |
| `src/lib/db/ausgangslage.ts` | Extend `saveFindings()` insert, `toFinding()` mapper, add `loadFacetStats()`, compute `source_count` in `loadFindings()` |
| `src/components/ausgangslage-findings.tsx` | Add `FacetFilterBar`, extend `FindingCard` with facet badges, add filtering logic |
| `src/components/results-panel.tsx` | Add `DepartmentStats` to `ÜbersichtSection`, pass finding stats |
| `src/app/api/clients/[id]/ausgangslage/route.ts` | Add `facetStats` to response (optional, for Übersicht) |

### No Change Needed:
| File | Reason |
|------|--------|
| `src/lib/stages/verify-findings.ts` | SENTINEL verifies quotes/dimensions, not facets |
| `src/lib/agents/conversational-coordinator.ts` | No facet-aware tools needed for v1 |
| `src/lib/tools/query-tools.ts` | No facet filtering in chat queries for v1 |

---

## 7. Implementation Sequence

Incremental, each step is independently testable:

### Step 1: Schema + Types (foundation)
1. Apply DB migration (3 new columns on `findings`)
2. Extend `FindingRow`, `Finding`, `ExtractedFinding` types
3. Extend `ExtractedFindingSchema` in Zod
4. Update `toFinding()` mapper to include new fields

**Test**: Existing findings load correctly with empty facets.

### Step 2: SCOUT Extraction (data in)
1. Add `<facets>` section to SCOUT system prompt
2. Add 3 properties to tool schema
3. Update few-shot example
4. Extend `saveFindings()` to persist facets

**Test**: Upload a new transcript → SCOUT produces findings with department/process/stakeholder data → saved to DB.

### Step 3: Facet Badges (visibility)
1. Add department badges, process badges, stakeholder indicator, source count badge to `FindingCard`
2. Department color hashing utility

**Test**: Open Ausgangslage tab → new findings show colored badges.

### Step 4: Filter Bar (interaction)
1. Build `FacetFilterBar` component
2. Integrate into `AusgangslageFindingsView` with filter state
3. Filter logic: show only findings where `affected_departments` contains selected department

**Test**: Click "IT" chip → only IT-related findings visible across all dimensions.

### Step 5: Übersichts-Statistik (overview)
1. Add `loadFacetStats()` function
2. Add `DepartmentStats` component to `ÜbersichtSection`
3. Wire up data loading

**Test**: Open Übersicht tab → see department bar chart.

---

## 8. Edge Cases & Decisions

| Edge Case | Decision |
|-----------|----------|
| SCOUT returns empty departments array | Valid — not all findings are department-specific. Show no department badges. |
| "Unternehmensweit" as department | Treated as a regular string. Shows as a badge. Filter works normally. |
| 3+ departments on one finding | Show all badges. In filter bar, this finding appears for ALL its departments. |
| Old findings without facets | Show normally, no badges. Not broken. |
| Inconsistent naming ("IT" vs "IT-Abteilung") | Accepted for v1. SCOUT prompt encourages consistent naming but doesn't enforce it. Berater can edit later (future). |
| Accumulation: second interview mentions same finding, different department | Facets NOT updated on accumulation (only citations appended). First extraction's facets stand. |
| Empty filter result (no findings for department X) | Show message: "Keine Erkenntnisse fuer [Department]" in place of dimension accordions. |

---

## 9. Token Budget Impact

The 3 new facet fields add approximately:
- Tool schema: ~200 tokens (property definitions)
- Prompt instructions: ~400 tokens (facets section)
- Per finding output: ~30-50 tokens extra

With a typical extraction of 8-15 findings, total additional output: ~400-750 tokens.
Current `STAGE_MAX_TOKENS.extraction = 16384` — plenty of headroom.

No config changes needed.
