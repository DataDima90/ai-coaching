---
phase: 01-foundation-single-agent-validation
plan: 02
subsystem: extraction-feature
tags: [server-action, claude-api, ui-components, end-to-end]
completed: 2026-02-10
duration_minutes: 15

dependency_graph:
  requires:
    - insight-types
    - zod-schemas
    - claude-client
    - shadcn-ui-components
  provides:
    - extraction-server-action
    - transcript-form
    - insight-display
    - progress-indicator
    - end-to-end-extraction
  affects:
    - phase-02-agent-pipeline

tech_stack:
  added: []
  patterns:
    - server-actions
    - useActionState-hook
    - tool-choice-structured-output
    - client-server-component-boundary

key_files:
  created:
    - src/app/actions/extract.ts: "Server action for Claude API extraction with structured output"
    - src/components/transcript-form.tsx: "Client component with form, validation, and state management"
    - src/components/insight-display.tsx: "Renders ExtractionResult as categorized cards"
    - src/components/progress-indicator.tsx: "Loading spinner during extraction"
  modified:
    - src/app/page.tsx: "Wired up TranscriptForm as main page content"

decisions:
  - choice: "Use tool_choice with full JSON Schema for structured output"
    rationale: "Guarantees Claude returns valid ExtractionResult shape; Zod validates at runtime as safety net"
  - choice: "useActionState for form state management"
    rationale: "React 19 pattern that integrates cleanly with server actions; provides pending state for free"
  - choice: "InsightDisplay without 'use client' directive"
    rationale: "Pure presentational component receiving props; no need for client-side interactivity"

metrics:
  tasks_completed: 3
  commits: 2
  files_created: 4
  files_modified: 1
  lines_added: ~350
---

# Phase 01 Plan 02: Extraction Server Action, UI Components, and End-to-End Wiring

Complete insight extraction feature: server action calling Claude API with structured output, input form with validation, categorized insight display cards, and progress indicator.

## Objective

Build the "single agent extracts insights end-to-end" half of Phase 1. After this plan, a user can paste a transcript and see structured pain points, processes, and opportunities extracted by Claude.

## Execution Summary

Successfully implemented the full extraction pipeline from transcript input to structured insight display. The server action validates input with Zod, calls Claude API using tool_choice for guaranteed structured output, and returns typed ExtractionResult. The UI provides a clean form with validation feedback, progress indicator during extraction, and categorized card-based display of all extracted insights.

### Task 1: Create Extraction Server Action

**Status:** Complete
**Commit:** `72d11bd`

Created `src/app/actions/extract.ts`:
- Marked as `'use server'` for Next.js server action
- Validates transcript input with `TranscriptInputSchema.safeParse()`
- Calls Claude API with `tool_choice: { type: 'tool', name: 'extract_insights' }` for structured output
- Full JSON Schema in tool definition matching ExtractionResult shape with `additionalProperties: false` at all levels
- Extracts `tool_use` block from response and validates against `ExtractionResultSchema`
- Error handling for rate limits (429), auth errors (401), and general failures
- Returns typed `ExtractionState` with success/data or errors

### Task 2: Build UI Components and Wire Up Home Page

**Status:** Complete
**Commit:** `7dd9fcd`

**`src/components/progress-indicator.tsx`** (Client Component):
- Animated SVG spinner with `animate-spin` Tailwind class
- Shows "Extracting insights from transcript..." text when pending
- Returns null when not pending

**`src/components/transcript-form.tsx`** (Client Component):
- Uses `useActionState(extractInsights, null)` for form state management
- Textarea with placeholder, disabled during pending, character counter (current/100,000)
- Validation errors displayed in red destructive Alerts
- Form-level errors displayed separately
- Submit button shows "Extract Insights" / "Extracting..." with disabled state
- Renders ProgressIndicator and InsightDisplay based on state

**`src/components/insight-display.tsx`** (Presentational Component):
- Summary card at top with blue highlight
- Pain Points: responsive grid (1/2/3 cols), severity badges (red/amber/green), blockquote for quotes
- Processes: cards with ordered steps list, bulleted inefficiencies with warning styling
- Opportunities: cards with impact badges, related pain points as secondary badges
- All sections show count badges, empty arrays handled with "No X identified" message

**`src/app/page.tsx`** (Server Component):
- Renders TranscriptForm with title "AI Use Case Generator" and description
- Clean layout with `max-w-4xl` centered container

### Task 3: Human Verification (Checkpoint)

**Status:** Approved
**Verified by:** User (2026-02-10)

All four test scenarios passed:
1. **Validation**: Empty/short input shows clear error messages in red Alerts
2. **Progress indicator**: Spinner and "Extracting..." text appear during processing, button disabled
3. **Extraction results**: Structured cards display with pain points, processes, opportunities, summary
4. **Error handling**: API errors produce user-friendly messages

## Deviations from Plan

None. Plan executed as written with no blocking issues or architectural changes.

## Verification Results

All success criteria met:

1. **TypeScript compiles:** `npx tsc --noEmit` passes with zero errors
2. **Production build:** `npm run build` succeeds
3. **Server action works:** Validates input, calls Claude API, returns structured data
4. **Form UI complete:** Textarea, validation, submit button, character counter
5. **Progress indicator:** Spinner visible during extraction
6. **Insight display:** Three categorized sections with severity/impact badges
7. **Error handling:** Rate limits, auth errors, and general failures handled gracefully
8. **Component boundary correct:** Page is Server Component, form is Client Component
9. **Human verification passed:** End-to-end flow confirmed working

## Requirement Coverage

| Requirement | Description | Status |
|-------------|-------------|--------|
| INP-01 | User can paste interview transcripts | Covered |
| INP-02 | System validates input with clear error messages | Covered |
| INS-01 | Extracts pain points with severity | Covered |
| INS-02 | Extracts processes with steps and inefficiencies | Covered |
| INS-03 | Extracts opportunities with impact | Covered |
| INS-04 | Displays insights in structured format | Covered |
| INF-01 | Shows progress indicator during processing | Covered |

All 7 Phase 1 requirements are now satisfied.

## Dependencies for Next Plans

**Phase 1 is now complete.** All requirements (INP-01, INP-02, INS-01-04, INF-01) are covered.

**Phase 2 can begin:** The extraction pipeline provides the foundation for:
- Use case generation agents that consume ExtractionResult
- Evaluation agents that assess generated use cases
- Ranking agents that produce Top 5 recommendations

**Key exports available for Phase 2:**
- `extractInsights` server action from `@/app/actions/extract`
- `ExtractionResult` type from `@/types/insights` (input to use case generation)
- Component patterns established for building new display components

## Self-Check

**Files created:**
- [x] `src/app/actions/extract.ts` - FOUND
- [x] `src/components/transcript-form.tsx` - FOUND
- [x] `src/components/insight-display.tsx` - FOUND
- [x] `src/components/progress-indicator.tsx` - FOUND

**Files modified:**
- [x] `src/app/page.tsx` - FOUND

**Commits:**
- [x] `72d11bd` - FOUND
- [x] `7dd9fcd` - FOUND

## Self-Check: PASSED
