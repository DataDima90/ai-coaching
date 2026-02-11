---
status: testing
phase: 03-self-orchestration-coordination
source: 03-SUMMARY.md
started: 2026-02-11T12:00:00Z
updated: 2026-02-11T12:15:00Z
---

## Current Test
<!-- OVERWRITE each test - shows where we are -->

number: 1
name: App starts and form loads
expected: |
  Navigate to http://localhost:3000. The page loads with a textarea, submit button, and a visible stage progress bar (4 stages) when pipeline runs. No errors in browser console.
awaiting: user response

## Tests

### 1. App starts and form loads
expected: Navigate to http://localhost:3000. The page loads with a textarea, submit button, and no errors in the browser console.
result: issue
reported: "400 error: max_tokens must be greater than thinking.budget_tokens. Also evaluation timed out at 655s. Status progress not visible during run."
severity: blocker

### 1b. App starts after fix
expected: Navigate to http://localhost:3000 (dev server should hot-reload). Page loads with textarea, submit button. No 400 error. Now shows a 4-stage progress bar when pipeline runs.
result: [pending]

### 2. Input validation rejects short text
expected: Type fewer than 100 characters into the textarea and click submit. A client-side validation message appears (e.g., "min 100 characters") and no request is sent.
result: [pending]

### 3. SSE pipeline starts on valid submission
expected: Paste a sample interview transcript (100+ characters) and click submit. The button changes to "Processing..." state. Stage progress bar appears showing 4 stages. Activity log area begins showing real-time events.
result: [pending]

### 4. Agent identity badges visible
expected: While the pipeline runs, the activity log shows color-coded badges next to each entry: coordinator (purple), extractor (blue), generator (green), evaluator (amber), ranker (red).
result: [pending]

### 5. Coordinator reasoning visible
expected: Activity log entries include coordinator reasoning. At least some entries show expandable/collapsible reasoning sections with "Show reasoning" toggle.
result: [pending]

### 6. Pipeline completes with results
expected: After all 4 specialists complete, the stage progress bar shows 4/4 green, results tabs appear with Ranking, Use Cases, Evaluations, Insights, and Agent Activity.
result: [pending]

### 7. Agent Activity tab shows decision trace
expected: After pipeline completion, the "Agent Activity" tab shows the full chronological decision trace from coordinator and all specialists.
result: [pending]

## Summary

total: 8
passed: 0
issues: 1
pending: 7
skipped: 0

## Gaps

- truth: "App starts without API errors and shows processing status"
  status: fixed
  reason: "User reported: 400 error max_tokens < thinking.budget_tokens, evaluation timeout 655s, no visible status progress"
  severity: blocker
  test: 1
  root_cause: "COORDINATOR_MAX_TOKENS (4096) < COORDINATOR_THINKING_BUDGET (8192); maxDuration=120 too low for 4 sequential Claude calls; stage badges only shown on error, not during normal processing"
  artifacts:
    - path: "src/lib/claude.ts"
      issue: "max_tokens=4096 < budget_tokens=8192"
    - path: "src/app/api/pipeline/route.ts"
      issue: "maxDuration=120 too low"
    - path: "src/components/pipeline-form.tsx"
      issue: "stage progress only shown when hasPartialResults && !result (error state only)"
  missing:
    - "max_tokens > thinking.budget_tokens constraint"
    - "Route timeout headroom for sequential specialists"
    - "Always-visible stage progress bar"
  debug_session: ""
