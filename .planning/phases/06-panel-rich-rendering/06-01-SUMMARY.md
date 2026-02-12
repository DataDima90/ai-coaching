---
phase: 06-panel-rich-rendering
plan: 01
subsystem: ui-layout
tags: [chat-panel-layout, dark-theme, results-panel, split-view]
completed: 2026-02-12
duration_minutes: 5

dependency_graph:
  requires:
    - 05-02 (ChatView with Vercel AI SDK)
    - 04-03 (Dark Atelier theme)
  provides:
    - chat+panel split layout structure
    - dark-theme adapted result components
    - tabbed results panel with scrolling
  affects:
    - 06-02 (will wire real data into ResultsPanel state)
    - 06-03 (will add coordinator tool integration)

tech_stack:
  added:
    - ResultsPanel component with Tabs UI
    - ChatPanelLayout component with split view
  patterns:
    - Independent scroll areas via ScrollArea
    - Conditional header rendering via hideHeader prop
    - Single-column grid for panel context (440px)

key_files:
  created:
    - src/components/results-panel.tsx (79 lines)
    - src/components/chat-panel-layout.tsx (58 lines)
  modified:
    - src/components/use-case-card.tsx (dark theme colors)
    - src/components/insight-display.tsx (dark theme colors, single-column grid)
    - src/components/chat-view.tsx (hideHeader prop)
    - src/app/clients/[id]/page.tsx (ChatPanelLayout integration)

decisions:
  - decision: Single-column grid in InsightDisplay instead of multi-column
    rationale: Panel width is 440px, multi-column grids would be too cramped
    alternatives_considered: Keep responsive grids, use horizontal scrolling
    trade_offs: Less information density, but better readability in narrow panel

  - decision: Empty state prop structure (null vs undefined)
    rationale: Use null explicitly to indicate "no data yet" vs "data loading"
    alternatives_considered: Separate loading boolean, undefined convention
    trade_offs: Clear semantic distinction, requires null checks

  - decision: Panel state lives in ChatPanelLayout (not lifted to page)
    rationale: Plan 03 will populate via coordinator events, needs client component
    alternatives_considered: Server-side state with URL params
    trade_offs: Client state only, but enables real-time updates from chat

metrics:
  tasks_completed: 2
  lines_added: ~195
  lines_modified: ~65
  files_created: 2
  files_modified: 4
  commits: 2
---

# Phase 06 Plan 01: Chat+Panel Layout Summary

**One-liner:** Split-view layout with chat left and tabbed results panel right, using dark Atelier theme colors.

## What Was Built

Created the foundational chat+panel split layout that transforms the v2.0 workspace from pure chat to a dual-pane interface. The panel provides persistent visibility of analysis results while the user continues chatting.

### Components Created

**ResultsPanel** - Tabbed panel with two views:
- Use Cases tab: Maps over RankedUseCase[] and renders UseCaseCard components with rank, top-five highlighting, and composite scores
- Insights tab: Renders InsightDisplay with extraction data
- Both tabs use ScrollArea for independent scrolling
- Shows empty state messages with guidance when no data exists
- Tab labels show counts when data present: "Use Cases (N)" and "Insights (N)"

**ChatPanelLayout** - Main layout orchestrator:
- Shared header with back button (Link to /), client name, and industry badge
- Split view: chat left (flex-1) with border-right, panel right (fixed 440px width)
- Renders ChatView with hideHeader={true} to avoid duplicate headers
- Maintains state for extraction and rankedUseCases (currently null, populated in Plan 03)
- Full-height layout using flex column with h-screen

### Components Modified

**UseCaseCard** - Dark theme adaptation:
- Top-five card: `border-amber-500/40 bg-amber-500/10` (was `border-amber-300 bg-amber-50/30`)
- Rank circles: `bg-amber-500/20 text-amber-400` for top-five, `bg-muted text-muted-foreground` for others
- Problem box: `bg-red-500/10 border-red-500/20`, heading `text-red-400`, text `text-red-300`
- Description: `text-muted-foreground` (was `text-gray-600`)
- AI approach badge: `bg-purple-500/15 text-purple-400 border-purple-500/30`
- Benefit text: `text-green-400` (was `text-green-700`)
- Source badges use `/10` opacity variants for dark theme

**InsightDisplay** - Dark theme + layout:
- Severity badges: `bg-red-500/15 text-red-400 border-red-500/30` pattern for high/medium/low
- Summary card: `bg-blue-500/10 border-blue-500/20`
- Grid layouts: Changed from responsive multi-column to `grid-cols-1` throughout (panel is 440px wide)
- Text colors: `text-muted-foreground` for descriptions, `text-foreground/80` for summary
- Blockquotes: `border-muted-foreground/30`, text `text-muted-foreground/70`
- Inefficiencies: `text-amber-400` heading, `text-amber-300` list items
- Spacing: Reduced from `space-y-8 mt-8` to `space-y-6` (tighter for panel context)

**ChatView** - Layout integration:
- Added `hideHeader?: boolean` to ChatViewProps interface
- Wrapped header block in `{!hideHeader && ( ... )}` conditional
- Backward compatible: undefined/false still shows header as before

**Client Page** - Route wiring:
- Changed from `<ChatView />` to `<ChatPanelLayout />`
- Now passes `clientIndustry` prop (previously not used)
- Error handling (client not found) unchanged

## Deviations from Plan

None - plan executed exactly as written.

## Verification Results

All verification criteria passed:

1. `npm run build` - PASSED (compiled successfully in 5.0s)
2. `npx tsc --noEmit` - PASSED (no type errors)
3. Light-theme color check - PASSED (grep found zero matches for `bg-red-50`, `bg-blue-50`, `bg-amber-100`, `text-gray-` in adapted components)
4. ChatPanelLayout import in page.tsx - PASSED
5. ResultsPanel import in ChatPanelLayout - PASSED
6. hideHeader prop in ChatView - PASSED
7. Tabs with Use Cases and Insights - PASSED (verified in results-panel.tsx)
8. ScrollArea usage - PASSED (verified in both tab contents)

## Key Technical Details

**Panel Width:** Fixed at 440px (not responsive). Decision based on:
- Enough width for readable use case cards
- Leaves sufficient space for chat column on typical screens
- Single-column grid ensures cards aren't cramped

**Empty States:** Both tabs show meaningful guidance:
- Use Cases: "No use cases generated yet. Share an interview transcript in the chat to start analysis."
- Insights: "No insights extracted yet. Share an interview transcript in the chat to start analysis."

**State Management:**
- State lives in ChatPanelLayout (client component), not page (server component)
- Currently initialized as null, will be populated by coordinator events in Plan 03
- Passed down to ResultsPanel via props

**Header Strategy:**
- ChatPanelLayout renders shared header with back button, client name, industry badge
- ChatView header hidden via hideHeader={true} to avoid duplication
- Single source of truth for navigation and client context

## Success Criteria Met

- PANEL-01 (partial): Panel visible on right side of layout ✓
- PANEL-02: Panel has Use Cases and Insights tabs ✓
- PANEL-03 (partial): UseCaseCard dark-theme ready ✓
- PANEL-04 (partial): InsightDisplay dark-theme ready ✓
- PANEL-05: Panel scrolls independently via ScrollArea ✓
- PANEL-06: Header shows back button, client name, and industry badge ✓

## What's Next

Plan 02 (06-02) will wire real data into the panel by:
- Connecting coordinator tool calls to ResultsPanel state
- Implementing coordinator tools for extraction_complete and ranking_complete
- Using setExtraction and setRankedUseCases callbacks passed to ChatView
- Enabling real-time panel updates as analysis completes

Plan 03 (06-03) will enhance coordinator integration with specialist tool calling.

## Self-Check: PASSED

**Files Created:**
- FOUND: src/components/results-panel.tsx
- FOUND: src/components/chat-panel-layout.tsx

**Files Modified:**
- FOUND: src/components/use-case-card.tsx
- FOUND: src/components/insight-display.tsx
- FOUND: src/components/chat-view.tsx
- FOUND: src/app/clients/[id]/page.tsx

**Commits:**
- FOUND: 11eb412 (feat(06-01): adapt UseCaseCard and InsightDisplay for dark theme)
- FOUND: 66fdf7f (feat(06-01): create chat+panel split layout with results tabs)

All files exist. All commits exist. Self-check passed.
